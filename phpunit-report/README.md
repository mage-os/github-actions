# PHPUnit Report

A GitHub Action that turns PHPUnit TeamCity logs into a job summary. It lists the failing tests of each suite with their message, and adds error annotations for the first failures.

It reads the TeamCity log (`phpunit --log-teamcity`) instead of JUnit. PHPUnit writes the TeamCity log while the tests run, and the JUnit log only at the end, so only the TeamCity log keeps the failures of a run that PHPUnit aborted. Such a suite is marked as ended early.

The action only reports; it never fails the job. Run it with `if: always()` after the step that runs the tests.

## Inputs

See the [action.yml](./action.yml)

| Input       | Description                                                                                                                      | Required | Default           |
|-------------|----------------------------------------------------------------------------------------------------------------------------------|----------|-------------------|
| path        | Directory with one TeamCity log per suite, named `<suite>.log`. The file name is the suite's name.                               | true     |                   |
| title       | Heading of the summary                                                                                                           | false    | 'PHPUnit results' |
| reports-url | Link to the full test reports, such as the `artifact-url` output of `actions/upload-artifact`. Shown when failures are left out. | false    | ''                |

## Usage

```yml
- name: Run tests
  run: |
    mkdir -p phpunit-output/teamcity
    report=phpunit-output/teamcity/Unit
    : > "$report.log"
    status=0
    vendor/bin/phpunit --log-teamcity "$report.log" || status=$?
    printf '%s\n' "$status" > "$report.exit"
    exit "$status"

- name: Upload test reports
  id: reports
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: test-reports
    path: phpunit-output/

- name: Summarize test results
  if: always()
  uses: mage-os/github-actions/phpunit-report@main
  with:
    path: phpunit-output/teamcity
    title: Unit tests
    reports-url: ${{ steps.reports.outputs.artifact-url }}
```

The summary starts with a headline, then lists the failed tests of each failing suite, then a table of all suites (collapsed when there are more than 10):

> :x: 2 of 3 suites failed: 103 failed tests, 1 suite ended early.
>
> <details><summary><b>Catalog</b>: 98 failed tests, ended early</summary>
>
> PHPUnit stopped before the suite finished. The job log shows why.
>
> | Test | Message |
> |---|---|
> | `Magento\Catalog\Controller\Category\CategoryUrlRewriteTest::testCategoryUrlOnStoreView` | Unable to apply fixture: Magento/Store/_files/store.php |
>
> </details>
>
> <details><summary><b>Sales</b>: 5 failed tests</summary>
>
> | Test | Message |
> |---|---|
> | `Magento\Sales\Cron\CleanExpiredQuotesTest::testExecute` | Failed asserting that 3 matches expected 2. |
>
> </details>
>
> | Suite | Tests | Failed | Skipped | Result |
> |---|---:|---:|---:|---|
> | Catalog | 2195 | 98 | 107 | :warning: ended early (PHPUnit aborted or the job stopped), see the job log |
> | Customer | 512 | 0 | 12 | :white_check_mark: passed |
> | Sales | 681 | 5 | 39 | :x: failed |

The first failures also get error annotations, which point at the test or fixture file when the stack trace names one.

A suite lists at most 100 failures, and the summary stops listing them at 512 KiB: GitHub drops a step summary larger than 1 MiB. The summary then points to the `reports-url`.

The Nx workflow and the example above save the PHPUnit exit code in `<suite>.exit` next to `<suite>.log`. A nonzero exit marks the suite as failed even when TeamCity omits the error, as can happen with a broken data provider or an exception in `tearDownAfterClass()`. Creating the log before starting PHPUnit also keeps bootstrap errors visible.

The exit code file is optional. With only a TeamCity log, the action can report only what PHPUnit wrote there. An empty log without a recorded error shows as *no results*. This can happen when no test matched the filter.

When `setUpBeforeClass()` skips an entire class, TeamCity gives no count of the tests in it. The summary counts skipped classes separately from individual tests, for example *1 test and 2 classes skipped*.

## Development

The report uses only the Python 3 standard library. The test suite also uses Bash to check the Nx runner. Run the tests from the repository root.

```sh
python3 -m unittest discover -s phpunit-report/test
```
