import contextlib
import io
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import report  # noqa: E402

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")


def fixture(name):
    return os.path.join(FIXTURES, name + ".log")


def parse_with_exit(name, code):
    with tempfile.TemporaryDirectory() as directory:
        log = shutil.copy(fixture(name), directory)
        with open(os.path.join(directory, name + ".exit"), "w") as status:
            status.write("{}\n".format(code))
        return report.parse(log)


class NxTest(unittest.TestCase):
    def test_bootstrap_error_reaches_nx_and_the_report_even_without_a_phpunit_log(self):
        runner = Path(__file__).resolve().parents[2] / "nx-integration-tests-setup" / "run-integration-tests.sh"
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            workdir = root / "dev/tests/integration"
            workdir.mkdir(parents=True)
            phpunit = root / "vendor/bin/phpunit"
            phpunit.parent.mkdir(parents=True)
            phpunit.write_text("#!/bin/sh\nexit 2\n")
            phpunit.chmod(0o755)

            run = subprocess.run(["bash", runner, "Demo"], cwd=workdir)

            self.assertEqual(2, run.returncode)
            suite = report.parse(root / "phpunit-output/teamcity/Demo.log")
            self.assertEqual(2, suite["exit_code"])
            self.assertTrue(report.broken(suite))


class ParseTest(unittest.TestCase):
    def test_passing_suite(self):
        suite = report.parse(fixture("Passing"))

        self.assertEqual("Passing", suite["name"])
        self.assertEqual(2, suite["planned"])
        self.assertEqual(0, suite["failed_tests"])
        self.assertEqual(0, suite["skipped"])
        self.assertFalse(suite["ended_early"])

    def test_failing_suite(self):
        suite = report.parse(fixture("Failing"))

        self.assertEqual(5, suite["planned"])
        self.assertEqual(1, suite["skipped"])
        self.assertEqual(3, suite["failed_tests"])
        self.assertFalse(suite["ended_early"])
        self.assertEqual(
            [
                {
                    "test": "Magento\\Demo\\Model\\OrderTest::testTotals",
                    "message": "Failed asserting that 3 matches expected 2.",
                    "location": ("dev/tests/integration/testsuite/Magento/Demo/Model/OrderTest.php", 42),
                },
                {
                    "test": "Magento\\Demo\\Model\\OrderTest::testWithBrokenFixture",
                    "message": "Unable to apply fixture: Magento/Demo/_files/store.php",
                    "location": ("dev/tests/integration/testsuite/Magento/Demo/_files/store.php", 17),
                },
                {
                    "test": 'Magento\\Demo\\Model\\OrderTest::testGrid with data set "invoice"',
                    "message": "Value |a| has a pipe, 'quotes' and [brackets]",
                    "location": None,
                },
            ],
            suite["failures"],
        )

    def test_suite_that_ended_early(self):
        suite = report.parse(fixture("Aborted"))

        self.assertEqual(3, suite["planned"])
        self.assertEqual(0, suite["failed_tests"])
        self.assertTrue(suite["ended_early"])

    def test_empty_log(self):
        suite = report.parse(fixture("Empty"))

        self.assertIsNone(suite["planned"])
        self.assertEqual(0, suite["failed_tests"])
        self.assertFalse(suite["ended_early"])
        self.assertTrue(report.no_results(suite))


class MarkdownTest(unittest.TestCase):
    def test_class_skips_are_separate_from_individual_test_skips(self):
        skipped = report.parse(fixture("SkippedClass"))

        summary = report.markdown([skipped], "Tests", "logs")

        self.assertIn("1 suite passed: 2 tests, 1 class skipped.", summary)
        self.assertIn("| SkippedClass | 2 | 0 | 1 class |", summary)

        mixed = dict(skipped, name="Mixed", planned=3, skipped=1)
        summary = report.markdown([skipped, mixed], "Tests", "logs")

        self.assertIn("2 suites passed: 5 tests, 1 test and 2 classes skipped.", summary)
        self.assertIn("| Mixed | 3 | 0 | 1 test and 1 class |", summary)

    def test_nonzero_exit_with_a_clean_or_empty_log_fails_the_suite(self):
        suites = [parse_with_exit("Passing", 2), parse_with_exit("Empty", 2)]

        summary = report.markdown(suites, "Tests", "logs")

        self.assertIn(":x: 2 of 2 suites failed: 2 suites with a PHPUnit error.", summary)
        self.assertIn("| Passing | 2 | 0 | 0 | :x: PHPUnit exited with code 2, see the job log |", summary)
        self.assertIn("| Empty | ? | 0 | 0 | :x: PHPUnit exited with code 2, see the job log |", summary)
        self.assertNotIn("0 failed tests", summary)
        self.assertEqual([], report.annotations(suites))

    def test_zero_exit_and_reported_failures_keep_the_teamcity_result(self):
        suites = [parse_with_exit("Passing", 0), parse_with_exit("Failing", 1), parse_with_exit("Aborted", 4)]

        summary = report.markdown(suites, "Tests", "logs")

        self.assertIn(":x: 2 of 3 suites failed: 3 failed tests, 1 suite ended early.", summary)
        self.assertIn("| Passing | 2 | 0 | 0 | :white_check_mark: passed |", summary)
        self.assertNotIn("PHPUnit exited", summary)

    def test_summary_lists_failures_before_the_suites(self):
        suites = [report.parse(fixture(name)) for name in ("Aborted", "Failing", "Passing")]

        summary = report.markdown(suites, "Integration tests", "logs")

        self.assertTrue(summary.startswith("## Integration tests\n\n"))
        self.assertIn(":x: 2 of 3 suites failed: 3 failed tests, 1 suite ended early.", summary)
        self.assertIn("<details open><summary><b>Aborted</b>: ended early</summary>", summary)
        self.assertIn("<details open><summary><b>Failing</b>: 3 failed tests</summary>", summary)
        self.assertIn("| Value \\|a\\| has a pipe, 'quotes' and [brackets] |", summary)
        self.assertNotIn("<b>Passing</b>", summary)
        self.assertLess(summary.index("<b>Failing</b>"), summary.index("| Suite |"))
        self.assertIn("| Aborted | 3 | 0 | 0 | :warning: ended early", summary)
        self.assertIn("| Failing | 5 | 3 | 1 | :x: failed |", summary)
        self.assertIn("| Passing | 2 | 0 | 0 | :white_check_mark: passed |", summary)

    def test_passing_run(self):
        no_tests = dict(report.parse(fixture("Passing")), name="NoTests", planned=0)

        summary = report.markdown([report.parse(fixture("Passing")), no_tests], "Tests", "logs")

        self.assertIn(":white_check_mark: 2 suites passed: 2 tests, 0 skipped.", summary)
        self.assertIn("| NoTests | 0 | 0 | 0 | :heavy_minus_sign: no tests |", summary)
        self.assertNotIn("<details", summary)

    def test_empty_log_is_not_reported_as_passed(self):
        suites = [report.parse(fixture(name)) for name in ("Empty", "Passing")]

        summary = report.markdown(suites, "Tests", "logs")

        self.assertIn(":grey_question: 1 of 2 suites passed: 2 tests, 0 skipped, 1 suite without results.", summary)
        self.assertIn(
            "| Empty | ? | 0 | 0 | :grey_question: no results (no test ran, or PHPUnit stopped before the first one),"
            " see the job log |",
            summary,
        )
        self.assertNotIn("<details", summary)

    def test_suites_without_results_are_counted_next_to_failures(self):
        suites = [report.parse(fixture(name)) for name in ("Aborted", "Empty", "Failing")]

        summary = report.markdown(suites, "Tests", "logs")

        self.assertIn(
            ":x: 2 of 3 suites failed: 3 failed tests, 1 suite ended early, 1 suite without results.", summary
        )
        self.assertNotIn("<b>Empty</b>", summary)

    def test_many_suites_are_collapsed(self):
        failing = report.parse(fixture("Failing"))
        passing = report.parse(fixture("Passing"))
        suites = [dict(failing, name="Failing{}".format(number)) for number in range(4)]
        suites += [dict(passing, name="Passing{}".format(number)) for number in range(7)]

        summary = report.markdown(suites, "Tests", "logs")

        self.assertIn("<details><summary><b>Failing0</b>: 3 failed tests</summary>", summary)
        self.assertNotIn("<details open>", summary)
        self.assertIn("<details><summary>All 11 suites</summary>", summary)

    def test_long_failure_lists_are_cut(self):
        suite = report.parse(fixture("Failing"))
        suite["failures"] = [
            {"test": "T::test{}".format(number), "message": "x" * 500, "location": None} for number in range(105)
        ]
        suite["failed_tests"] = 105

        summary = report.markdown([suite], "Tests", "logs")

        self.assertIn("`T::test99`", summary)
        self.assertNotIn("`T::test100`", summary)
        self.assertIn("| … | and 5 more |", summary)
        self.assertIn("x" * (report.MAX_MESSAGE_LENGTH - 1) + "…", summary)
        self.assertIn("Not all failures are listed. The TeamCity logs have all of them.", summary)

    def test_summary_stays_below_the_size_limit_of_github(self):
        # 30 suites with 100 failures of about 430 bytes each: 1.3 MB in full, over GitHub's limit of 1 MiB
        failures = [
            {"test": "Magento\\Demo\\Model\\{}Test::test{}".format("Long" * 20, number), "message": "y" * 400,
             "location": None}
            for number in range(100)
        ]
        failing = report.parse(fixture("Failing"))
        suites = [
            dict(failing, name="Suite{}".format(number), failures=failures, failed_tests=100) for number in range(30)
        ]

        summary = report.markdown(suites, "Tests", "logs", "https://example.com/reports")

        self.assertLess(len(summary.encode("utf-8")), 1024 * 1024)
        self.assertIn("| … | and ", summary)
        self.assertIn("<details><summary><b>Suite29</b>: 100 failed tests</summary>", summary)
        self.assertIn("100 failures not listed: the summary reached its size limit.", summary)
        self.assertIn(
            "Not all failures are listed. The [test reports](https://example.com/reports) have all of them.", summary
        )
        self.assertIn("| Suite29 | 5 | 100 | 1 | :x: failed |", summary)

    def test_no_logs(self):
        summary = report.markdown([], "Tests", "phpunit-output/teamcity")

        self.assertIn("No PHPUnit TeamCity logs found in `phpunit-output/teamcity`, see the job log.", summary)


class AnnotationsTest(unittest.TestCase):
    def test_annotations_point_at_the_test_or_fixture(self):
        commands = report.annotations([report.parse(fixture("Failing"))])

        self.assertEqual(
            "::error file=dev/tests/integration/testsuite/Magento/Demo/Model/OrderTest.php,line=42,"
            "title=Failing%3A Magento\\Demo\\Model\\OrderTest%3A%3AtestTotals"
            "::Failed asserting that 3 matches expected 2.",
            commands[0],
        )
        self.assertTrue(commands[1].startswith("::error file=dev/tests/integration/testsuite/Magento/Demo/_files/"))
        self.assertTrue(commands[2].startswith("::error title=Failing%3A "))

    def test_annotations_are_limited(self):
        suite = report.parse(fixture("Failing"))
        suite["failures"] = suite["failures"] * 5

        self.assertEqual(report.MAX_ANNOTATIONS, len(report.annotations([suite])))


class MainTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.directory)
        for name in ("Failing", "Passing"):
            shutil.copy(fixture(name), self.directory)

    def test_writes_the_step_summary_and_annotations(self):
        summary_file = os.path.join(self.directory, "summary.md")
        output = io.StringIO()

        with mock.patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": summary_file}), contextlib.redirect_stdout(output):
            exit_code = report.main(["report.py", self.directory, "Integration tests"])

        self.assertEqual(0, exit_code)
        with open(summary_file, encoding="utf-8") as handle:
            self.assertIn("## Integration tests", handle.read())
        self.assertEqual(3, output.getvalue().count("::error "))

    def test_prints_the_summary_outside_github_actions(self):
        output = io.StringIO()
        environment = {key: value for key, value in os.environ.items() if key != "GITHUB_STEP_SUMMARY"}

        with mock.patch.dict(os.environ, environment, clear=True), contextlib.redirect_stdout(output):
            exit_code = report.main(["report.py", self.directory])

        self.assertEqual(0, exit_code)
        self.assertIn("## PHPUnit results", output.getvalue())
        self.assertNotIn("::error", output.getvalue())

    def test_links_the_reports_for_the_failures_it_leaves_out(self):
        output = io.StringIO()
        environment = {key: value for key, value in os.environ.items() if key != "GITHUB_STEP_SUMMARY"}

        with mock.patch.dict(os.environ, environment, clear=True), mock.patch.object(
            report, "MAX_ROWS_PER_SUITE", 1
        ), contextlib.redirect_stdout(output):
            report.main(["report.py", self.directory, "Tests", "https://example.com/reports"])

        self.assertIn("| … | and 2 more |", output.getvalue())
        self.assertIn("The [test reports](https://example.com/reports) have all of them.", output.getvalue())

    def test_requires_a_directory(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(2, report.main(["report.py"]))


if __name__ == "__main__":
    unittest.main()
