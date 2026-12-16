'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { recordResults, sanitiseLabel } = require('./results');

try {
  const result = recordResults(process.env.REPORT_LABEL, JSON.parse(process.env.REPORT_STEPS || '{}'),
    process.env.REPORT_CHECKS, process.env.REPORT_JOB_STATUS, (message) => {
      const escaped = message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
      console.log(`::warning::${escaped}`);
    });
  const name = `check-report-${sanitiseLabel(result.label)}`;
  fs.writeFileSync(path.join(process.env.RESULTS_DIRECTORY, `${name}.json`), `${JSON.stringify(result, null, 2)}\n`);
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `artifact_name=${name}\n`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
