#!/usr/bin/env python3
"""Summarize PHPUnit TeamCity logs for a GitHub Actions job.

Usage: report.py <directory with *.log files> [title]

Each *.log file is the TeamCity log (phpunit --log-teamcity) of one suite, named after it. PHPUnit writes that log
while the tests run, so it also lists the failures of a run that PHPUnit aborted, which the JUnit log, written at
the end, does not.

The Markdown summary goes to $GITHUB_STEP_SUMMARY, or to stdout when that is not set. Error annotations for the
first failures go to stdout as workflow commands. Exits 0: reporting never fails the job, the test step does.
"""

import glob
import os
import re
import sys

MAX_ROWS_PER_SUITE = 100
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


def parse(path):
    """Read one suite's TeamCity log.

    PHPUnit sends no testStarted for a test that fails before it starts (a fixture or setUp error), so tests are
    named from the events themselves, and a run that ended early is recognized by suites that never finished.
    """
    suite = {
        "name": os.path.splitext(os.path.basename(path))[0],
        "planned": None,
        "skipped": 0,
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


def plural(count, word):
    return "{} {}{}".format(count, word, "" if count == 1 else "s")


def broken(suite):
    return suite["ended_early"] or suite["failed_tests"] > 0


def result(suite):
    if suite["ended_early"]:
        return ":warning: ended early (PHPUnit aborted or the job stopped), see the job log"
    if suite["failed_tests"]:
        return ":x: failed"
    if suite["planned"] == 0:
        return ":heavy_minus_sign: no tests"
    return ":white_check_mark: passed"


def headline(suites):
    failing = [suite for suite in suites if broken(suite)]
    if not failing:
        return ":white_check_mark: {} passed: {}, {} skipped.".format(
            plural(len(suites), "suite"),
            plural(sum(suite["planned"] or 0 for suite in suites), "test"),
            sum(suite["skipped"] for suite in suites),
        )
    line = ":x: {} of {} failed: {}".format(
        len(failing),
        plural(len(suites), "suite"),
        plural(sum(suite["failed_tests"] for suite in failing), "failed test"),
    )
    ended_early = sum(1 for suite in failing if suite["ended_early"])
    if ended_early:
        line += ", {} ended early".format(plural(ended_early, "suite"))
    return line + "."


def failure_details(suite, expanded):
    problems = [plural(suite["failed_tests"], "failed test")] if suite["failed_tests"] else []
    if suite["ended_early"]:
        problems.append("ended early")
    summary = "<b>{}</b>: {}".format(suite["name"], ", ".join(problems))
    lines = ["", "<details{}><summary>{}</summary>".format(" open" if expanded else "", summary), ""]
    if suite["ended_early"]:
        lines += ["PHPUnit stopped before the suite finished. The job log shows why.", ""]
    if suite["failures"]:
        lines += ["| Test | Message |", "|---|---|"]
        for failure in suite["failures"][:MAX_ROWS_PER_SUITE]:
            lines.append("| `{}` | {} |".format(cell(failure["test"]).replace("`", "'"), cell(failure["message"])))
        hidden = len(suite["failures"]) - MAX_ROWS_PER_SUITE
        if hidden > 0:
            lines.append("| … | and {} more |".format(hidden))
        lines.append("")
    return lines + ["</details>"]


def markdown(suites, title, directory):
    lines = ["## " + title, ""]
    if not suites:
        lines.append("No PHPUnit TeamCity logs in `{}`: no suite ran.".format(directory))
        return "\n".join(lines) + "\n"

    lines.append(headline(suites))
    failing = [suite for suite in suites if broken(suite)]
    for suite in failing:
        lines += failure_details(suite, len(failing) <= MAX_EXPANDED_SUITES)

    table = ["| Suite | Tests | Failed | Skipped | Result |", "|---|---:|---:|---:|---|"]
    for suite in suites:
        planned = "?" if suite["planned"] is None else str(suite["planned"])
        table.append(
            "| {} | {} | {} | {} | {} |".format(
                suite["name"], planned, suite["failed_tests"], suite["skipped"], result(suite)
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
        print("Usage: report.py <directory with *.log files> [title]", file=sys.stderr)
        return 2
    directory = argv[1]
    title = argv[2] if len(argv) > 2 and argv[2] else "PHPUnit results"
    suites = [parse(path) for path in sorted(glob.glob(os.path.join(directory, "*.log")))]

    summary = markdown(suites, title, directory)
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
