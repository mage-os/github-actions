# Check Report

Aggregate step outcomes across matrix jobs into one Markdown table in the run summary.
Each matrix job records a row; a final job downloads the rows, writes the table, and
fails on failed, blocked, or cancelled checks by default. No existing check action
needs to change.

This complements the phpunit-report action proposed in #401: that proposal summarises
PHPUnit results within a job; `check-report` aggregates step outcomes across jobs.
They can sit next to each other if the proposal is merged.

## Inputs

| Input | Default | Description |
|---|---|---|
| `mode` | required | `record` or `render` |
| `label` | empty | Required in record mode; unique row label across the workflow run |
| `steps` | `{}` | In record mode, pass `${{ toJSON(steps) }}` or a smaller JSON object containing selected steps |
| `checks` | all step ids | Optional comma-separated ids, in execution order |
| `job_status` | `${{ job.status }}` | Caller job status at recording time; may also be passed explicitly |
| `fail_on` | `failure,blocked,cancelled` | In render mode, comma-separated outcomes/statuses that fail the report |
| `expected` | empty | Optional expected row count; fewer uploaded rows always fail render mode |

## Outputs

| Output | Description |
|---|---|
| `result` | `passed` or `failed` in render mode; exceptions return `failed` |
| `rows` | Number of received matrix rows; exceptions return `0` |

`success` becomes **passed**, `failure` becomes **failed**, and `cancelled` stays
**cancelled**. A recorded skipped step becomes **blocked** after an earlier recorded
failure; otherwise it stays **skipped**. A nonempty
`steps.<id>.outputs.check_result` overrides the outcome, including an explicit
`skipped`. Supported overrides are `passed`, `failed`, `warning`, `skipped`,
`blocked`, `cancelled`, and the aliases `success` and `failure`. Unknown overrides
emit a `::warning::` annotation and fall back to the step outcome. Ordinary outputs named `result`
are ignored. The recorded `outcome` is used even when a caller uses
`continue-on-error` on a check.

If `job_status` is `failure` and no recorded check is failed, a synthetic `(job)`
check is failed. This catches setup failures and failures excluded by `checks`,
including a failed job whose only failed check was overridden to warning.
If `job_status` is `cancelled` and no recorded check is failed or cancelled,
the synthetic check is cancelled. Its internal id `(job)` cannot collide with
a step id, including a real step named `job`. It displays as “job” in the table;
rows without this synthetic check have an empty cell in that column.

Specify `checks` in execution order for predictable blocked-step classification.
Without it, order follows the supplied steps JSON. Failures outside the recorded
set do not cause blocked cells. Column order merges the execution positions of
checks across rows, preserving consistent relative order. Conflicting orders use
position and first appearance to break ties. An absent check is shown as skipped;
rendering never infers blocked status for a check that a row did not record.
Labels sort numerically, so PHP 8.9 appears before PHP 8.10.

`fail_on` accepts the same names as overrides: `failure` maps to `failed`, and
`success` maps to `passed`. The default `failure,blocked,cancelled` fails on
**failed**, **blocked**, or **cancelled** cells. An empty `fail_on` disables
status-based failures. No uploaded results always fails and reports “No results
were found”. Fewer than `expected` rows reports the missing count and fails,
even with an empty `fail_on`. `expected` must be a non-negative integer; extra
rows are allowed. A failed artifact download reports a distinct download error.
Invalid JSON, invalid stored statuses, and invalid render inputs fail and expose
`result=failed` and `rows=0`.

Labels are sanitised to safe artifact names with a hash suffix to distinguish
labels that sanitise to the same text. Use unique labels for every matrix cell
and every matrix job: artifacts are named `check-report-<sanitised label>` and
contain one JSON file with a unique filename for merged downloads. Uploads use
`overwrite: true` to support re-runs of the same matrix cell. All `check-report-*`
artifacts in the current workflow run are aggregated. Set `expected` to detect
missing uploads; the count does not identify which labels are absent.

## Usage

```yaml
jobs:
  checks:
    strategy:
      fail-fast: false
      matrix:
        php: ['8.3', '8.4']
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
      - uses: shivammathur/setup-php@eb7c497e18156a6bbabfef1d3a82760b9eda3962 # 2.40.0
        with:
          php-version: ${{ matrix.php }}
          tools: composer
      - id: install
        run: composer install --no-interaction --prefer-dist
      - id: validate
        run: composer validate
      - id: unit
        run: vendor/bin/phpunit
      - id: advisory
        run: echo 'check_result=warning' >> "$GITHUB_OUTPUT"
      - uses: mage-os/github-actions/check-report@main
        if: always()
        with:
          mode: record
          label: PHP ${{ matrix.php }}
          steps: ${{ toJSON(steps) }}
          checks: install,validate,unit,advisory
          job_status: ${{ job.status }}

  report:
    needs: checks
    if: always()
    runs-on: ubuntu-24.04
    steps:
      - uses: mage-os/github-actions/check-report@main
        with:
          mode: render
          expected: '2'
```

The `advisory` step demonstrates a passing step reporting a warning. A failed job
still fails the report through its failed check or the synthetic `(job)` check.
If a step sets `check_result=warning` and exits non-zero, use step-level
`continue-on-error: true` to keep that failure advisory. Otherwise the job fails
and the row gets a failed job column when no recorded check is failed:

```yaml
- id: advisory
  continue-on-error: true
  run: |
    echo 'check_result=warning' >> "$GITHUB_OUTPUT"
    exit 1
```

## Large steps contexts

Linux runners limit a single environment variable to 128 KiB. Large
`${{ toJSON(steps) }}` values, often from unrelated step outputs, can exceed that
limit before Node starts. Use `checks` to select the checks you want and pass only
those steps in the JSON input:

```yaml
with:
  mode: record
  label: PHP ${{ matrix.php }}
  checks: install,unit
  steps: >-
    ${{ format('{{"install":{0},"unit":{1}}}', toJSON(steps.install), toJSON(steps.unit)) }}
  job_status: ${{ job.status }}
```

Setting `checks` alone does not shrink the JSON transported through the environment.
If a selected step also has large outputs, construct its JSON with only `outcome`
and `outputs.check_result`.

The action sets up Node.js 24 with `actions/setup-node` (no npm install or dependencies needed); later steps in the same job also see Node.js 24.
For local tests: `node --test check-report/test` (Node.js 24).
