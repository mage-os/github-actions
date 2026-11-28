import contextlib
import io
import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import report  # noqa: E402

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")


def fixture(name):
    return os.path.join(FIXTURES, name + ".log")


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


class MarkdownTest(unittest.TestCase):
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
        empty = dict(report.parse(fixture("Passing")), name="Empty", planned=0)

        summary = report.markdown([report.parse(fixture("Passing")), empty], "Tests", "logs")

        self.assertIn(":white_check_mark: 2 suites passed: 2 tests, 0 skipped.", summary)
        self.assertIn("| Empty | 0 | 0 | 0 | :heavy_minus_sign: no tests |", summary)
        self.assertNotIn("<details", summary)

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

    def test_no_logs(self):
        summary = report.markdown([], "Tests", "phpunit-output/teamcity")

        self.assertIn("No PHPUnit TeamCity logs in `phpunit-output/teamcity`", summary)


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

    def test_requires_a_directory(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(2, report.main(["report.py"]))


if __name__ == "__main__":
    unittest.main()
