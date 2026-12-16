'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { status } = require('./results');

const ICONS = { passed: '✅', failed: '❌', skipped: '➖', blocked: '⛔', warning: '⚠️', cancelled: '🚫' };

function inline(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/`/g, '&#96;').replace(/[\\[\]()!*_~|]/g, '\\$&')
    .replace(/\s+/g, ' ').trim();
}

function mergeColumns(results) {
  const positions = new Map();
  const predecessors = new Map();
  for (const result of results) {
    result.checks.forEach(({ check }, position) => {
      positions.set(check, Math.min(positions.get(check) ?? Infinity, position));
      if (!predecessors.has(check)) predecessors.set(check, new Set());
      if (position > 0) predecessors.get(check).add(result.checks[position - 1].check);
    });
  }
  const remaining = [...positions.keys()].sort((a, b) => positions.get(a) - positions.get(b));
  const columns = [];
  while (remaining.length) {
    const next = remaining.findIndex((check) => predecessors.get(check).size === 0);
    // Conflicting orders across jobs have no single execution order; keep position order for ties.
    const [check] = remaining.splice(next < 0 ? 0 : next, 1);
    columns.push(check);
    for (const before of predecessors.values()) before.delete(check);
  }
  return columns;
}

function buildReport(results, failOn = 'failure,blocked,cancelled', expected = '') {
  if (expected !== '' && (!/^\d+$/.test(String(expected)) || !Number.isSafeInteger(Number(expected)))) {
    throw new Error('expected must be a non-negative integer');
  }
  const failing = new Set(failOn.split(',').map((value) => value.trim()).filter(Boolean).map(status));
  const columns = mergeColumns(results);
  const rows = [...results].sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true })).map((result) => {
    const outcomes = columns.map((id) => {
      const check = result.checks.find((candidate) => candidate.check === id);
      return check ? status(check.status) : (id === '(job)' ? '' : 'skipped');
    });
    return { label: result.label, outcomes, failed: outcomes.some((outcome) => failing.has(outcome)) };
  });
  const failedCount = rows.filter((row) => row.failed).length;
  const missingCount = Math.max(0, Number(expected) - rows.length);
  return { columns, rows, failedCount, expected: Number(expected), missingCount,
    status: rows.length === 0 || failedCount > 0 || missingCount > 0 ? 'failed' : 'passed' };
}

function renderMarkdown(report) {
  const missing = report.missingCount > 0
    ? `\nMissing results: ${report.missingCount} of ${report.expected} expected rows were not uploaded.\n` : '';
  if (report.rows.length === 0) return `## ❌ Check report\n\nNo results were found. The check jobs did not upload any.\n${missing}`;
  const verdict = report.status === 'passed' ? `all ${report.rows.length} combinations passed`
    : `${report.failedCount} of ${report.rows.length} combinations failed`;
  const lines = [`## ${ICONS[report.status]} Check report: ${verdict}`, '',
    `| Matrix cell | ${report.columns.length ? report.columns.map((id) => inline(id === '(job)' ? 'job status' : id)).join(' | ') : 'Result'} |`,
    `|---|${report.columns.length ? report.columns.map(() => ':---:').join('|') : ':---:'}|`];
  for (const row of report.rows) {
    lines.push(`| ${inline(row.label)} | ${row.outcomes.length ? row.outcomes.map((outcome) => outcome ? `${ICONS[outcome]} ${outcome}` : '').join(' | ') : '➖ no checks'} |`);
  }
  return `${lines.join('\n')}\n${missing}`;
}

function loadResults(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter((file) => file.startsWith('check-report-') && file.endsWith('.json')).sort().map((file) => {
    const result = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
    if (result.schema !== 1 || typeof result.label !== 'string' || !Array.isArray(result.checks)) {
      throw new Error(`Invalid check report: ${file}`);
    }
    return result;
  });
}

if (require.main === module) {
  const writeOutputs = (result, rows) => {
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `result=${result}\nrows=${rows}\n`);
  };
  try {
    if (process.env.REPORT_DOWNLOAD_OUTCOME && process.env.REPORT_DOWNLOAD_OUTCOME !== 'success') {
      throw new Error(`Artifact download failed (${process.env.REPORT_DOWNLOAD_OUTCOME}); results could not be collected`);
    }
    const report = buildReport(loadResults(process.env.RESULTS_DIRECTORY), process.env.REPORT_FAIL_ON ?? 'failure,blocked,cancelled',
      process.env.REPORT_EXPECTED ?? '');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, renderMarkdown(report));
    writeOutputs(report.status, report.rows.length);
    process.exitCode = report.status === 'failed' ? 1 : 0;
  } catch (error) {
    writeOutputs('failed', 0);
    console.error(error.message);
    try {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ❌ Check report\n\nCould not render results: ${inline(error.message)}\n`);
    } catch (summaryError) {
      console.error(`Could not write summary: ${summaryError.message}`);
    }
    process.exitCode = 1;
  }
}

module.exports = { buildReport, renderMarkdown, loadResults };
