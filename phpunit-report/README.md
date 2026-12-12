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
  run: vendor/bin/phpunit --log-teamcity phpunit-output/teamcity/Unit.log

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

A suite with an empty log is shown as without results, not as passed. PHPUnit leaves the log empty when no test matched, and when it stopped while loading the tests, for example on a syntax error. When its bootstrap fails, PHPUnit writes no log at all, so that suite is missing from the summary. The job log shows what happened in both cases.

## Development

The script needs only Python 3, which GitHub-hosted runners provide. Run its tests with:

```sh
python3 -m unittest discover -s phpunit-report/test
```
