#!/usr/bin/env python3
"""Summarize PHPUnit TeamCity logs for a GitHub Actions job.

Usage: report.py <directory with *.log files> [title] [reports url]

Each *.log file is the TeamCity log (phpunit --log-teamcity) of one suite, named after it. PHPUnit writes that log
while the tests run, so it also lists the failures of a run that PHPUnit aborted, which the JUnit log, written at
the end, does not. Nx also saves the PHPUnit exit code in <suite>.exit for errors missing from TeamCity.

The Markdown summary goes to $GITHUB_STEP_SUMMARY, or to stdout when that is not set. Error annotations for the
first failures go to stdout as workflow commands. Exits 0: reporting never fails the job, the test step does.
The reports url, if given, is where the summary sends readers for the failures it leaves out.
"""

import glob
import os
import re
import sys

MAX_ROWS_PER_SUITE = 100
# GitHub drops a step summary larger than 1 MiB. The failure rows get at most half of that, the rest of the summary
# takes a few hundred bytes per suite.
MAX_FAILURE_BYTES = 512 * 1024
MAX_EXPANDED_SUITES = 3
MAX_TABLE_ROWS = 10
MAX_ANNOTATIONS = 10
MAX_MESSAGE_LENGTH = 300

EVENT = re.compile(r"^##teamcity\[(\w+)(.*)\]\s*$")
ATTRIBUTE = re.compile(r"(\w+)='((?:[^'|]|\|.)*)'")
ESCAPES = {"n": "\n", "r": "\r", "'": "'", "|": "|", "[": "[", "]": "]"}
SOURCE_LOCATION = re.compile(r"/((?:dev/tests|app/code|lib/internal|setup/src)/[^\s:]+\.php):(\d+)")


def unescape(value):
    return re.sub(r"\|(.)", lambda match: ESCAPES.get(match.group(1), match.group(1)), value)


def suite_class(attributes):
    """The test class of a suite: its location hint is file::\\Class, or file::\\Class::method for a data provider."""
    parts = attributes.get("locationHint", "").split("::")
    if len(parts) >= 2 and parts[1]:
        return parts[1].lstrip("\\")
    return attributes.get("name", "")


def qualify(name, suites):
    """Class::name, taking the class from the innermost open suite."""
    if not suites:
        return name
    return suites[-1] + "::" + name


def source_location(details):
    """The first test or fixture file and line in a failure's stack trace, relative to the project root."""
    for match in SOURCE_LOCATION.finditer(details):
        if "/testsuite/" in match.group(1) or "/Test/" in match.group(1) or "/_files/" in match.group(1):
            return match.group(1), int(match.group(2))
    return None


def exit_code(path):
    """Read the optional exit code saved next to a TeamCity log by the Nx workflow."""
    try:
        with open(os.path.splitext(path)[0] + ".exit", encoding="ascii") as status:
            return int(status.read())
    except (OSError, ValueError):
        return None


def parse(path):
    """Read one suite's TeamCity log.

    PHPUnit sends no testStarted for a test that fails before it starts (a fixture or setUp error), so tests are
    named from the events themselves, and a run that ended early is recognized by suites that never finished.
    """
    suite = {
        "name": os.path.splitext(os.path.basename(path))[0],
        "exit_code": exit_code(path),
        "planned": None,
        "skipped": 0,
        "skipped_classes": 0,
        "failures": [],
    }
    open_suites = []
    seen = set()
    with open(path, encoding="utf-8", errors="replace") as log:
        for line in log:
            match = EVENT.match(line.strip())
            if not match:
                continue
            event = match.group(1)
            attributes = {key: unescape(value) for key, value in ATTRIBUTE.findall(match.group(2))}
            if event == "testCount" and suite["planned"] is None:
                suite["planned"] = int(attributes.get("count", "0") or 0)
            elif event == "testSuiteStarted":
                open_suites.append(suite_class(attributes))
            elif event == "testSuiteFinished" and open_suites:
                open_suites.pop()
            elif event == "testIgnored":
                # A skip in setUpBeforeClass() names the class and gives no count of its tests.
                if open_suites and attributes.get("name") == open_suites[-1]:
                    suite["skipped_classes"] += 1
                else:
                    suite["skipped"] += 1
            elif event == "testFailed":
                test = qualify(attributes.get("name", "?"), open_suites)
                message = attributes.get("message", "").strip()
                message = message.splitlines()[0] if message else ""
                if (test, message) in seen:
                    continue
                seen.add((test, message))
                suite["failures"].append(
                    {"test": test, "message": message, "location": source_location(attributes.get("details", ""))}
                )
    suite["failed_tests"] = len({failure["test"] for failure in suite["failures"]})
    suite["ended_early"] = bool(open_suites)
    return suite


def cell(text):
    text = " ".join(text.split())
    if len(text) > MAX_MESSAGE_LENGTH:
        text = text[: MAX_MESSAGE_LENGTH - 1] + "…"
    return text.replace("|", "\\|")


def plural(count, word, suffix="s"):
    return "{} {}{}".format(count, word, "" if count == 1 else suffix)


def skip_count(suites):
    tests = sum(suite["skipped"] for suite in suites)
    classes = sum(suite["skipped_classes"] for suite in suites)
    if not classes:
        return str(tests)
    return (plural(tests, "test") + " and " if tests else "") + plural(classes, "class", "es")


def broken(suite):
    return suite["ended_early"] or suite["failed_tests"] > 0 or bool(suite["exit_code"])


def runner_error(suite):
    """PHPUnit can exit with an error after writing a complete log with no failed tests."""
    return bool(suite["exit_code"]) and not suite["ended_early"] and not suite["failed_tests"]


def no_results(suite):
    """An empty log: either no test matched, or PHPUnit stopped while loading the tests, say on a syntax error.

    PHPUnit only writes to the log once the first suite starts, so the log alone can't tell the two apart.
    """
    return suite["planned"] is None and not broken(suite)


def result(suite):
    if suite["ended_early"]:
        return ":warning: ended early (PHPUnit aborted or the job stopped), see the job log"
    if suite["failed_tests"]:
        return ":x: failed"
    if suite["exit_code"]:
        return ":x: PHPUnit exited with code {}, see the job log".format(suite["exit_code"])
    if no_results(suite):
        return ":grey_question: no results (no test ran, or PHPUnit stopped before the first one), see the job log"
    if suite["planned"] == 0:
        return ":heavy_minus_sign: no tests"
    return ":white_check_mark: passed"


def headline(suites):
    failing = [suite for suite in suites if broken(suite)]
    without_results = sum(1 for suite in suites if no_results(suite))
    if failing:
        problems = []
        failed_tests = sum(suite["failed_tests"] for suite in failing)
        if failed_tests:
            problems.append(plural(failed_tests, "failed test"))
        ended_early = sum(1 for suite in failing if suite["ended_early"])
        if ended_early:
            problems.append("{} ended early".format(plural(ended_early, "suite")))
        errors = sum(1 for suite in failing if runner_error(suite))
        if errors:
            problems.append("{} with a PHPUnit error".format(plural(errors, "suite")))
        line = ":x: {} of {} failed: {}".format(len(failing), plural(len(suites), "suite"), ", ".join(problems))
    else:
        tests = plural(sum(suite["planned"] or 0 for suite in suites), "test")
        skipped = skip_count(suites)
        if without_results:
            line = ":grey_question: {} of {} passed: {}, {} skipped".format(
                len(suites) - without_results, plural(len(suites), "suite"), tests, skipped
            )
        else:
            line = ":white_check_mark: {} passed: {}, {} skipped".format(plural(len(suites), "suite"), tests, skipped)
    if without_results:
        line += ", {} without results".format(plural(without_results, "suite"))
    return line + "."


def failure_rows(failing):
    """The table rows of each failing suite, in order, as many as fit in MAX_FAILURE_BYTES."""
    left = MAX_FAILURE_BYTES
    tables = []
    for suite in failing:
        rows = []
        for failure in suite["failures"][:MAX_ROWS_PER_SUITE]:
            row = "| `{}` | {} |".format(cell(failure["test"]).replace("`", "'"), cell(failure["message"]))
            left -= len(row.encode("utf-8")) + 1
            if left < 0:
                break
            rows.append(row)
        tables.append(rows)
    return tables


def failure_details(suite, rows, expanded):
    if runner_error(suite):
        return ["", "**{}** {}".format(suite["name"], result(suite))]
    problems = [plural(suite["failed_tests"], "failed test")] if suite["failed_tests"] else []
    if suite["ended_early"]:
        problems.append("ended early")
    summary = "<b>{}</b>: {}".format(suite["name"], ", ".join(problems))
    lines = ["", "<details{}><summary>{}</summary>".format(" open" if expanded else "", summary), ""]
    if suite["ended_early"]:
        lines += ["PHPUnit stopped before the suite finished. The job log shows why.", ""]
    left_out = len(suite["failures"]) - len(rows)
    if rows:
        lines += ["| Test | Message |", "|---|---|"] + rows
        if left_out:
            lines.append("| … | and {} more |".format(left_out))
        lines.append("")
    elif left_out:
        lines += ["{} not listed: the summary reached its size limit.".format(plural(left_out, "failure")), ""]
    return lines + ["</details>"]


def markdown(suites, title, directory, reports_url=""):
    lines = ["## " + title, ""]
    if not suites:
        # PHPUnit writes no log when it stops in its bootstrap
        lines.append(":grey_question: No PHPUnit TeamCity logs found in `{}`, see the job log.".format(directory))
        return "\n".join(lines) + "\n"

    lines.append(headline(suites))
    failing = [suite for suite in suites if broken(suite)]
    tables = failure_rows(failing)
    for suite, rows in zip(failing, tables):
        lines += failure_details(suite, rows, len(failing) <= MAX_EXPANDED_SUITES)
    if sum(len(rows) for rows in tables) < sum(len(suite["failures"]) for suite in failing):
        reports = "[test reports]({})".format(reports_url) if reports_url else "TeamCity logs"
        lines += ["", "Not all failures are listed. The {} have all of them.".format(reports)]

    table = ["| Suite | Tests | Failed | Skipped | Result |", "|---|---:|---:|---:|---|"]
    for suite in suites:
        planned = "?" if suite["planned"] is None else str(suite["planned"])
        table.append(
            "| {} | {} | {} | {} | {} |".format(
                suite["name"], planned, suite["failed_tests"], skip_count([suite]), result(suite)
            )
        )
    if len(suites) > MAX_TABLE_ROWS:
        lines += ["", "<details><summary>All {}</summary>".format(plural(len(suites), "suite")), ""]
        lines += table + ["", "</details>"]
    else:
        lines += [""] + table
    return "\n".join(lines) + "\n"


def escape_data(text):
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def escape_property(text):
    return escape_data(text).replace(":", "%3A").replace(",", "%2C")


def annotations(suites):
    commands = []
    for suite in suites:
        for failure in suite["failures"]:
            if len(commands) == MAX_ANNOTATIONS:
                return commands
            properties = "title=" + escape_property("{}: {}".format(suite["name"], failure["test"]))
            if failure["location"]:
                properties = "file={},line={},".format(*failure["location"]) + properties
            commands.append("::error {}::{}".format(properties, escape_data(failure["message"] or "Test failed")))
    return commands


def main(argv):
    if len(argv) < 2:
        print("Usage: report.py <directory with *.log files> [title] [reports url]", file=sys.stderr)
        return 2
    directory = argv[1]
    title = argv[2] if len(argv) > 2 and argv[2] else "PHPUnit results"
    reports_url = argv[3] if len(argv) > 3 else ""
    suites = [parse(path) for path in sorted(glob.glob(os.path.join(directory, "*.log")))]

    summary = markdown(suites, title, directory, reports_url)
    summary_file = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_file:
        with open(summary_file, "a", encoding="utf-8") as handle:
            handle.write(summary)
        for command in annotations(suites):
            print(command)
    else:
        sys.stdout.write(summary)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
