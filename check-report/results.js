'use strict';

const { createHash } = require('node:crypto');

const STATUSES = {
  success: 'passed', passed: 'passed', failure: 'failed', failed: 'failed',
  skipped: 'skipped', blocked: 'blocked', warning: 'warning', cancelled: 'cancelled',
};

function status(value) {
  if (!Object.hasOwn(STATUSES, value)) {
    throw new Error(`Unknown check result: ${value}`);
  }
  return STATUSES[value];
}

function sanitiseLabel(label) {
  const slug = label.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 100).replace(/^-+|-+$/g, '') || 'result';
  const hash = createHash('sha256').update(label).digest('hex').slice(0, 12);
  return `${slug}-${hash}`;
}

function recordResults(label, steps, checks = '', jobStatus = 'success', warn = () => {}) {
  if (typeof label !== 'string' || !label.trim()) throw new Error('record mode requires a label');
  if (!steps || typeof steps !== 'object' || Array.isArray(steps)) throw new Error('steps must be a JSON object');
  const ids = checks.trim() ? [...new Set(checks.split(',').map((id) => id.trim()).filter(Boolean))] : Object.keys(steps);
  let earlierFailure = false;
  const recorded = ids.map((id) => {
    if (!Object.hasOwn(steps, id)) throw new Error(`Unknown step id in checks: ${id}`);
    const step = steps[id];
    const override = step.outputs?.check_result;
    const hasOverride = typeof override === 'string' && Object.hasOwn(STATUSES, override);
    if (override !== undefined && override !== '' && !hasOverride) {
      warn(`Unknown check_result for step ${id}; using its outcome`);
    }
    let result = status(hasOverride ? override : step.outcome);
    if (result === 'skipped' && earlierFailure && !hasOverride) result = 'blocked';
    if (result === 'failed' || result === 'blocked') earlierFailure = true;
    return { check: id, status: result };
  });
  if (jobStatus === 'failure' && !recorded.some((check) => check.status === 'failed')) {
    recorded.push({ check: '(job)', status: 'failed' });
  } else if (jobStatus === 'cancelled' && !recorded.some((check) => ['failed', 'cancelled'].includes(check.status))) {
    recorded.push({ check: '(job)', status: 'cancelled' });
  }
  return { schema: 1, label, checks: recorded };
}

module.exports = { status, sanitiseLabel, recordResults };
