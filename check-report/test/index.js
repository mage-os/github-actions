'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { recordResults, sanitiseLabel } = require('../results');
const { buildReport, renderMarkdown, loadResults } = require('../render');

const step = (outcome, result) => ({ outcome, conclusion: 'success', outputs: result === undefined ? {} : { check_result: result } });

test('all passed: table aggregates both matrix rows and check columns', () => {
  const report = buildReport(['PHP 8.3', 'PHP 8.4'].map((label) => recordResults(label, { validate: step('success'), unit: step('success') })));
  assert.equal(report.status, 'passed');
  assert.deepEqual(report.columns, ['validate', 'unit']);
  assert.equal(report.rows.length, 2);
  assert.match(renderMarkdown(report), /all 2 combinations passed/);
  assert.match(renderMarkdown(report), /\| PHP 8.4 \| ✅ passed \| ✅ passed \|/);
});

test('one failure fails the report despite a successful conclusion', () => {
  const report = buildReport([recordResults('PHP 8.4', { unit: step('failure') })]);
  assert.equal(report.status, 'failed');
  assert.equal(report.failedCount, 1);
  assert.match(renderMarkdown(report), /❌ failed/);
});

test('skipped before failure stays skipped; skipped after failure is blocked', () => {
  const result = recordResults('PHP 8.4', { optional: step('skipped'), install: step('failure'), compile: step('skipped') });
  assert.deepEqual(result.checks.map((check) => check.status), ['skipped', 'failed', 'blocked']);
  assert.match(renderMarkdown(buildReport([result])), /⛔ blocked/);
});

test('warning overrides failure and does not block a later skipped step', () => {
  const result = recordResults('PHP 8.4', { unit: step('failure', 'warning'), optional: step('skipped') });
  assert.deepEqual(result.checks.map((check) => check.status), ['warning', 'skipped']);
  assert.equal(buildReport([result]).status, 'passed');
  assert.match(renderMarkdown(buildReport([result])), /⚠️ warning/);
  assert.equal(buildReport([result], 'failure,warning').status, 'failed');
});

test('explicit skipped overrides blocked inference; empty output falls back to outcome', () => {
  const result = recordResults('PHP', { install: step('failure', ''), unit: step('skipped', 'skipped') });
  assert.deepEqual(result.checks.map((check) => check.status), ['failed', 'skipped']);
});

test('checks selects and orders steps; unrecorded failures do not block', () => {
  const steps = { later: step('skipped'), unrelated: step('failure'), earlier: step('failure') };
  assert.deepEqual(recordResults('PHP', steps, ' earlier, later,earlier ').checks.map((check) => check.status), ['failed', 'blocked']);
  assert.deepEqual(recordResults('PHP', steps, 'later').checks.map((check) => check.status), ['skipped']);
  assert.throws(() => recordResults('PHP', steps, 'typo'), /Unknown step id/);
});

test('cancelled and custom fail_on aliases', () => {
  const results = [recordResults('PHP', { unit: step('cancelled') })];
  assert.equal(buildReport(results).status, 'failed');
  assert.equal(buildReport(results, 'cancelled').status, 'failed');
  assert.match(renderMarkdown(buildReport(results)), /🚫 cancelled/);
  assert.equal(buildReport([recordResults('PHP', { unit: step('failure') })], '').status, 'passed');
  assert.throws(() => buildReport(results, 'typo'), /Unknown check result/);
});

test('label sanitising is safe, bounded, deterministic and collision resistant', () => {
  const label = 'Magento 2.4.8-p3 / PHP 8.4\\:*?"<>|\n';
  assert.match(sanitiseLabel(label), /^[a-zA-Z0-9._-]+$/);
  assert.equal(sanitiseLabel(label), sanitiseLabel(label));
  assert.notEqual(sanitiseLabel('a/b'), sanitiseLabel('a b'));
  assert.ok(sanitiseLabel('a'.repeat(1000)).length <= 113);
  assert.match(sanitiseLabel('///'), /^result-/);
});

test('labels and check ids cannot inject HTML or break the table', () => {
  const markdown = renderMarkdown(buildReport([recordResults('<script> | x\ny', { '<b>|`id`': step('success') })]));
  assert.doesNotMatch(markdown, /<script>|<b>/);
  assert.match(markdown, /&lt;script&gt; \\\| x y/);
  assert.match(markdown, /&lt;b&gt;\\\|&#96;id&#96;/);
});

test('different check sets produce skipped missing checks, never inferred blocked cells', () => {
  const report = buildReport([
    recordResults('PHP 8.3', { install: step('success'), unit: step('success') }),
    recordResults('PHP 8.4', { install: step('failure') }),
  ]);
  assert.deepEqual(report.rows[1].outcomes, ['failed', 'skipped']);
});

function temporary(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'check-report-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function cli(script, directory, env = {}) {
  return spawnSync(process.execPath, [path.join(__dirname, '..', script)], {
    env: { ...process.env, RESULTS_DIRECTORY: directory, GITHUB_OUTPUT: path.join(directory, 'output'),
      GITHUB_STEP_SUMMARY: path.join(directory, 'summary.md'), ...env }, encoding: 'utf8',
  });
}

test('empty artifact set reports no results and renderer exits 1', (t) => {
  const directory = temporary(t);
  assert.equal(buildReport([]).status, 'failed');
  assert.equal(cli('render.js', directory).status, 1);
  assert.match(fs.readFileSync(path.join(directory, 'summary.md'), 'utf8'), /No results were found/);
  assert.match(fs.readFileSync(path.join(directory, 'output'), 'utf8'), /result=failed\nrows=0/);
});

test('record/upload-layout/render round trip keeps both rows and appends summary', (t) => {
  const directory = temporary(t);
  for (const [label, outcome] of [['PHP 8.3', 'success'], ['PHP 8.4', 'failure']]) {
    const result = cli('record.js', directory, { REPORT_LABEL: label, REPORT_STEPS: JSON.stringify({ unit: step(outcome), compile: step(outcome === 'failure' ? 'skipped' : 'success') }) });
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(loadResults(directory).length, 2);
  fs.writeFileSync(path.join(directory, 'summary.md'), 'Existing summary\n');
  const result = cli('render.js', directory);
  assert.equal(result.status, 1, result.stderr);
  const markdown = fs.readFileSync(path.join(directory, 'summary.md'), 'utf8');
  assert.match(markdown, /^Existing summary\n/);
  assert.match(markdown, /\| PHP 8.3 \| ✅ passed \| ✅ passed \|/);
  assert.match(markdown, /\| PHP 8.4 \| ❌ failed \| ⛔ blocked \|/);
  assert.match(fs.readFileSync(path.join(directory, 'output'), 'utf8'), /result=failed\nrows=2\n/);
});

test('malformed artifacts and invalid record input fail clearly', (t) => {
  const directory = temporary(t);
  fs.writeFileSync(path.join(directory, 'check-report-broken.json'), '{');
  assert.equal(cli('render.js', directory).status, 1);
  assert.equal(cli('record.js', directory, { REPORT_LABEL: '', REPORT_STEPS: '{}' }).status, 1);
  assert.throws(() => recordResults('PHP', [], ''), /JSON object/);
});

test('only check_result overrides outcome; unrelated result outputs are ignored', () => {
  const result = recordResults('PHP', {
    semver: { ...step('success'), outputs: { result: '-1' } },
    script: { ...step('failure'), outputs: { result: 'warning' } },
    unit: step('success', 'warning'),
  });
  assert.deepEqual(result.checks.map((check) => check.status), ['passed', 'failed', 'warning']);
});

test('unknown override values warn and fall back to the outcome, including blocked classification', () => {
  const warnings = [];
  const result = recordResults('PHP', {
    install: step('failure', 'typo'),
    unit: step('skipped', 'unknown'),
    compile: step('success', { toString: 1 }),
  }, '', 'success', (message) => warnings.push(message));
  assert.deepEqual(result.checks.map((check) => check.status), ['failed', 'blocked', 'passed']);
  assert.equal(warnings.length, 3);
  assert.ok(warnings.every((message) => message.includes('Unknown check_result')));
});

test('record CLI emits a warning annotation for unknown check_result and stores the native outcome', (t) => {
  const directory = temporary(t);
  const result = cli('record.js', directory, { REPORT_LABEL: 'PHP',
    REPORT_STEPS: JSON.stringify({ unit: step('success', 'not-a-status') }) });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^::warning::Unknown check_result for step unit; using its outcome\n$/);
  assert.equal(result.stderr, '');
  assert.equal(loadResults(directory)[0].checks[0].status, 'passed');
});

test('failed job adds a failed job column when selected checks do not expose its failure', () => {
  const result = recordResults('PHP', { setup: step('failure'), unit: step('skipped') }, 'unit', 'failure');
  assert.deepEqual(result.checks, [{ check: 'unit', status: 'skipped' }, { check: '(job)', status: 'failed' }]);
  assert.equal(buildReport([result]).status, 'failed');
  assert.deepEqual(recordResults('PHP', { unit: step('failure') }, '', 'failure').checks,
    [{ check: 'unit', status: 'failed' }]);
  assert.deepEqual(recordResults('PHP', { job: step('success') }, '', 'failure').checks,
    [{ check: 'job', status: 'passed' }, { check: '(job)', status: 'failed' }]);
});

test('failed job still fails when a recorded failure is overridden to warning', (t) => {
  const directory = temporary(t);
  const result = cli('record.js', directory, { REPORT_LABEL: 'PHP', REPORT_JOB_STATUS: 'failure',
    REPORT_STEPS: JSON.stringify({ unit: step('failure', 'warning') }) });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(loadResults(directory)[0].checks.map((check) => check.status), ['warning', 'failed']);
});

test('default fail_on includes failed, blocked and cancelled; aliases map to display statuses', () => {
  for (const result of ['failed', 'blocked', 'cancelled']) {
    assert.equal(buildReport([recordResults('PHP', { unit: step('success', result) })]).status, 'failed');
  }
  const passed = [recordResults('PHP', { unit: step('success') })];
  assert.equal(buildReport(passed, 'success').status, 'failed');
  const failed = [recordResults('PHP', { unit: step('failure') })];
  assert.equal(buildReport(failed, 'failure').status, 'failed');
  assert.equal(buildReport(failed, 'warning').status, 'passed');
});

test('fewer than expected rows fail and report the missing count, even with no fail_on statuses', (t) => {
  const results = [recordResults('PHP', { unit: step('success') })];
  const report = buildReport(results, '', '2');
  assert.equal(report.status, 'failed');
  assert.equal(report.missingCount, 1);
  assert.match(renderMarkdown(report), /Missing results: 1 of 2 expected rows/);
  assert.equal(buildReport(results, '', '1').status, 'passed');
  assert.equal(buildReport(results, '', '0').status, 'passed');
  const directory = temporary(t);
  assert.equal(cli('render.js', directory, { REPORT_EXPECTED: '2' }).status, 1);
  assert.match(fs.readFileSync(path.join(directory, 'summary.md'), 'utf8'), /Missing results: 2 of 2 expected rows/);
  assert.throws(() => buildReport(results, '', '-1'), /expected must be/);
  assert.throws(() => buildReport(results, '', '1.5'), /expected must be/);
});

test('columns merge execution positions across rows with partial check sets', () => {
  const report = buildReport([
    recordResults('PHP 8.3', { install: step('success'), unit: step('success') }),
    recordResults('PHP 8.4', { validate: step('success'), install: step('success'), compile: step('success'), unit: step('success') }),
  ]);
  assert.deepEqual(report.columns, ['validate', 'install', 'compile', 'unit']);
  assert.deepEqual(report.rows[0].outcomes, ['skipped', 'passed', 'skipped', 'passed']);
});

test('Markdown punctuation in labels and check ids is escaped', () => {
  const label = '[link](url)! *_~ <b> | `code` \\';
  const markdown = renderMarkdown(buildReport([recordResults(label, { [label]: step('success') })]));
  assert.ok(markdown.includes('\\[link\\]\\(url\\)\\! \\*\\_\\~ &lt;b&gt; \\| &#96;code&#96; \\\\'));
  assert.equal(markdown.includes('[link](url)'), false);
});

test('download failure has a distinct summary and failed/zero outputs even with existing results', (t) => {
  const directory = temporary(t);
  fs.writeFileSync(path.join(directory, 'check-report-row.json'), JSON.stringify(recordResults('PHP', { unit: step('success') })));
  const result = cli('render.js', directory, { REPORT_DOWNLOAD_OUTCOME: 'failure' });
  assert.equal(result.status, 1);
  const summary = fs.readFileSync(path.join(directory, 'summary.md'), 'utf8');
  assert.match(summary, /Artifact download failed/);
  assert.doesNotMatch(summary, /No results were found/);
  assert.equal(fs.readFileSync(path.join(directory, 'output'), 'utf8'), 'result=failed\nrows=0\n');
});

test('render exceptions always expose failed/zero outputs', (t) => {
  for (const kind of ['json', 'schema', 'status', 'fail_on', 'expected', 'summary']) {
    const directory = temporary(t);
    let data = recordResults('PHP', { unit: step('success') });
    if (kind === 'schema') data = {};
    if (kind === 'status') data.checks[0].status = 'typo';
    fs.writeFileSync(path.join(directory, 'check-report-row.json'), kind === 'json' ? '{' : JSON.stringify(data));
    const env = {};
    if (kind === 'fail_on') env.REPORT_FAIL_ON = 'typo';
    if (kind === 'expected') env.REPORT_EXPECTED = 'no';
    if (kind === 'summary') env.GITHUB_STEP_SUMMARY = directory;
    assert.equal(cli('render.js', directory, env).status, 1, kind);
    assert.equal(fs.readFileSync(path.join(directory, 'output'), 'utf8'), 'result=failed\nrows=0\n', kind);
  }
});

test('artifact slug trims trailing dashes after truncation and labels sort numerically', () => {
  assert.match(sanitiseLabel(`${'a'.repeat(99)} / trailing`), new RegExp(`^${'a'.repeat(99)}-[a-f0-9]{12}$`));
  const report = buildReport(['PHP 8.10', 'PHP 8.2', 'PHP 8.9'].map((label) => recordResults(label, { unit: step('success') })));
  assert.deepEqual(report.rows.map((row) => row.label), ['PHP 8.2', 'PHP 8.9', 'PHP 8.10']);
});

test('cancelled job adds a cancelled synthetic check unless failure or cancellation is already recorded', () => {
  const result = recordResults('PHP', { unit: step('success') }, '', 'cancelled');
  assert.deepEqual(result.checks, [{ check: 'unit', status: 'passed' }, { check: '(job)', status: 'cancelled' }]);
  assert.equal(buildReport([result]).status, 'failed');
  assert.match(renderMarkdown(buildReport([result])), /🚫 cancelled/);
  for (const outcome of ['failure', 'cancelled']) {
    assert.deepEqual(recordResults('PHP', { unit: step(outcome) }, '', 'cancelled').checks,
      [{ check: 'unit', status: outcome === 'failure' ? 'failed' : 'cancelled' }]);
  }
  assert.deepEqual(recordResults('PHP', { unit: step('skipped') }, '', 'cancelled').checks,
    [{ check: 'unit', status: 'skipped' }, { check: '(job)', status: 'cancelled' }]);
});

test('synthetic job id preserves a real job step and displays the fallback as job status', () => {
  const result = recordResults('PHP', { job: step('success') }, '', 'failure');
  assert.deepEqual(result.checks, [{ check: 'job', status: 'passed' }, { check: '(job)', status: 'failed' }]);
  const report = buildReport([result]);
  assert.deepEqual(report.columns, ['job', '(job)']);
  const markdown = renderMarkdown(report);
  assert.match(markdown, /\| Matrix cell \| job \| job status \|/);
  assert.match(markdown, /\| PHP \| ✅ passed \| ❌ failed \|/);
  assert.doesNotMatch(markdown, /\(job\)/);
});

test('absent synthetic job cells are empty while absent real job steps remain skipped', () => {
  const report = buildReport([
    recordResults('PHP 8.3', { unit: step('success') }, '', 'failure'),
    recordResults('PHP 8.4', { unit: step('success') }),
  ]);
  assert.deepEqual(report.rows[1].outcomes, ['passed', '']);
  assert.equal(report.rows[1].failed, false);
  assert.match(renderMarkdown(report), /\| PHP 8\.4 \| ✅ passed \|  \|/);
  const realJob = buildReport([
    recordResults('PHP 8.3', { unit: step('success'), job: step('success') }),
    recordResults('PHP 8.4', { unit: step('success') }),
  ]);
  assert.deepEqual(realJob.rows[1].outcomes, ['passed', 'skipped']);
});

test('record warning annotations escape percent and newline command data', (t) => {
  const directory = temporary(t);
  const result = cli('record.js', directory, { REPORT_LABEL: 'PHP',
    REPORT_STEPS: JSON.stringify({ 'unit%\r\n::error::oops': step('success', 'unknown') }) });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, '::warning::Unknown check_result for step unit%25%0D%0A::error::oops; using its outcome\n');
});

test('result processing with an unknown override has no implicit console side effects', (t) => {
  t.mock.method(console, 'warn', () => assert.fail('results.js must not log warnings itself'));
  t.mock.method(console, 'log', () => assert.fail('results.js must not log annotations itself'));
  const result = recordResults('PHP', { unit: step('success', 'unknown') });
  assert.deepEqual(result.checks, [{ check: 'unit', status: 'passed' }]);
});

test('workflow fixture exposes excluded failure and reports a third expected row as missing', (t) => {
  const directory = temporary(t);
  for (const [php, steps] of [
    ['8.3', { validate: step('success'), unit: step('success'), compile: step('success'), outside: step('failure') }],
    ['8.4', { validate: step('success'), unit: step('failure'), compile: step('skipped') }],
  ]) {
    const result = cli('record.js', directory, { REPORT_LABEL: `Magento 2.4.8-p3 / PHP ${php}`,
      REPORT_STEPS: JSON.stringify(steps), REPORT_CHECKS: 'validate,unit,compile', REPORT_JOB_STATUS: 'failure' });
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(cli('render.js', directory, { REPORT_EXPECTED: '2' }).status, 1);
  const summary = fs.readFileSync(path.join(directory, 'summary.md'), 'utf8');
  assert.ok(summary.includes('| Matrix cell | validate | unit | compile | job status |'));
  assert.ok(summary.includes('| Magento 2.4.8-p3 / PHP 8.3 | ✅ passed | ✅ passed | ✅ passed | ❌ failed |'));
  assert.ok(summary.includes('| Magento 2.4.8-p3 / PHP 8.4 | ✅ passed | ❌ failed | ⛔ blocked |  |'));
  const result = cli('render.js', directory, { REPORT_EXPECTED: '3', REPORT_FAIL_ON: '',
    GITHUB_STEP_SUMMARY: path.join(directory, 'missing.md'), GITHUB_OUTPUT: path.join(directory, 'missing.output') });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(fs.readFileSync(path.join(directory, 'missing.output'), 'utf8'), 'result=failed\nrows=2\n');
  assert.match(fs.readFileSync(path.join(directory, 'missing.md'), 'utf8'), /Missing results: 1 of 3 expected rows were not uploaded\./);
});
