import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const action = resolve(import.meta.dirname, '..');
const actionYaml = readFileSync(join(action, 'action.yml'), 'utf8');
const runBlock = actionYaml.slice(actionYaml.lastIndexOf('      run: |') + '      run: |'.length + 1);
const deployScript = runBlock.split('\n').map(line => line.slice(8)).join('\n');

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'static-content-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'app/etc'), { recursive: true });
  mkdirSync(join(root, 'vendor'));
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'app/etc/config.php'), `<?php
// Preserve these bytes on installed stores.
return ['modules' => ['Graycore_DemoPackage' => 1], 'custom' => ['keep' => true],
'other' => ['keep' => true]];
`);
  writeFileSync(join(root, 'vendor/autoload.php'), `<?php
namespace Magento\\Framework\\Component;
class ComponentRegistrar {
    public const THEME = 'theme';
    public function getPaths($type) {
        return ['frontend/Magento/luma' => __DIR__ . '/luma'];
    }
}
`);
  mkdirSync(join(root, 'vendor/luma'));
  writeFileSync(join(root, 'vendor/luma/theme.xml'), '<theme><title>Magento Luma</title><parent>Magento/blank</parent></theme>');
  writeFileSync(join(root, 'bin/magento'), `<?php
file_put_contents('arguments.json', json_encode(['argv' => $argv, 'memory' => ini_get('memory_limit')]));
`);
  return root;
}

function helper(root) {
  return spawnSync('php', [join(action, 'static-content-config.php'), root], { encoding: 'utf8' });
}

function deploy(root, overrides = {}) {
  return spawnSync('bash', ['-c', deployScript], {
    cwd: root,
    env: { ...process.env, ACTION_PATH: action, MAGENTO_DIRECTORY: root, STATIC_CONTENT_JOBS: '4', STATIC_CONTENT_LOCALES: 'en_US', ...overrides },
    encoding: 'utf8',
  });
}

for (const env of [null, "['cache' => ['frontend' => []]]"]) {
  test(`prepares scopes/themes with ${env === null ? 'absent' : 'benign'} env.php`, t => {
    const root = fixture(t);
    if (env) writeFileSync(join(root, 'app/etc/env.php'), `<?php return ${env};`);
    const result = helper(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /build without a database; adding missing config.php section\(s\): scopes, themes/);
    assert.match(result.stdout, /1 theme\(s\): frontend\/Magento\/luma/);
    const parsed = spawnSync('php', ['-r', 'echo json_encode(require $argv[1]);', join(root, 'app/etc/config.php')], { encoding: 'utf8' });
    assert.equal(parsed.status, 0, parsed.stderr);
    const config = JSON.parse(parsed.stdout);
    assert.equal(config.modules.Graycore_DemoPackage, 1);
    assert.deepEqual(config.custom, { keep: true });
    assert.equal(config.scopes.stores.default.code, 'default');
    assert.equal(config.scopes.websites.base.website_id, '1');
    assert.equal(config.scopes.old, undefined);
    assert.equal(config.themes.old, undefined);
    assert.deepEqual(config.themes['frontend/Magento/luma'], {
      parent_id: 'Magento/blank', theme_path: 'Magento/luma', theme_title: 'Magento Luma',
      is_featured: '0', area: 'frontend', type: '0', code: 'Magento/luma',
    });
  });
}

for (const env of ["['db' => ['connection' => []]]", "['install' => ['date' => '2026-01-01']]", "['db' => null]", "['install' => null]"]) {
  test(`leaves config.php byte-identical for ${env}`, t => {
    const root = fixture(t);
    writeFileSync(join(root, 'app/etc/env.php'), `<?php return ${env};`);
    const before = readFileSync(join(root, 'app/etc/config.php'));
    rmSync(join(root, 'vendor'), { recursive: true });
    const result = helper(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /using existing database\/install configuration; skipping config helper/);
    assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
  });
}

test('requires enabled-module config before preparing an uninstalled build', t => {
  const root = fixture(t);
  rmSync(join(root, 'app/etc/config.php'));
  const result = helper(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing Magento config.php: run module:enable --all first/);
});

test('passes jobs, both locales, force and unlimited memory to the Magento CLI', t => {
  const root = fixture(t);
  const result = deploy(root, { STATIC_CONTENT_JOBS: '2', STATIC_CONTENT_LOCALES: 'en_US\r\n de_DE\r' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'arguments.json'))), {
    argv: ['bin/magento', 'setup:static-content:deploy', '-f', '--jobs=2', 'en_US', 'de_DE'], memory: '-1',
  });
});

test('installed-store deployment preserves config.php through the action script', t => {
  const root = fixture(t);
  writeFileSync(join(root, 'app/etc/env.php'), "<?php return ['db' => []];");
  const before = readFileSync(join(root, 'app/etc/config.php'));
  const result = deploy(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /skipping config helper/);
  assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
});

for (const jobs of ['0', '-1', '1.5', '', 'four', '4; touch injected', ' 4', '01', '33', '99999999999999999999999999999999999999999']) {
  test(`rejects invalid jobs ${JSON.stringify(jobs)} before changing config`, t => {
    const root = fixture(t);
    const before = readFileSync(join(root, 'app/etc/config.php'));
    const result = deploy(root, { STATIC_CONTENT_JOBS: jobs });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /::error::static_content_jobs must be a positive integer/);
    assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
    assert.throws(() => readFileSync(join(root, 'arguments.json')), { code: 'ENOENT' });
  });
}

test('rejects empty locale lists before changing config', t => {
  const root = fixture(t);
  const before = readFileSync(join(root, 'app/etc/config.php'));
  const result = deploy(root, { STATIC_CONTENT_LOCALES: ' \n\t' });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /locales must contain at least one locale/);
  assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
});

function configAt(root) {
  const parsed = spawnSync('php', ['-r', 'echo json_encode(require $argv[1]);', join(root, 'app/etc/config.php')], { encoding: 'utf8' });
  assert.equal(parsed.status, 0, parsed.stderr);
  return JSON.parse(parsed.stdout);
}

test('preserves both existing sections byte-for-byte without loading Magento', t => {
  const root = fixture(t);
  writeFileSync(join(root, 'app/etc/config.php'), "<?php return ['scopes' => ['custom' => 1], 'themes' => ['frontend/Vendor/theme' => ['parent_id' => null]]];\n");
  rmSync(join(root, 'vendor'), { recursive: true });
  const before = readFileSync(join(root, 'app/etc/config.php'));
  const result = helper(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /scopes and themes already configured; leaving config.php unchanged/);
  assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
});

for (const existing of ['scopes', 'themes']) {
  test(`adds only the missing section while preserving existing ${existing}`, t => {
    const root = fixture(t);
    writeFileSync(join(root, 'app/etc/config.php'), `<?php return ['${existing}' => ['custom' => 1], 'custom' => true];`);
    const result = helper(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(`adding missing config.php section\\(s\\): ${existing === 'scopes' ? 'themes' : 'scopes'}\\.`));
    const config = configAt(root);
    assert.deepEqual(config[existing], { custom: 1 });
    assert.equal(config.custom, true);
    if (existing === 'themes') assert.equal(config.scopes.stores.default.code, 'default');
    else assert.equal(config.themes['frontend/Magento/luma'].theme_title, 'Magento Luma');
  });
}

for (const value of ['null', 'false', "'unexpected'", '42']) {
  test(`rejects env.php returning ${value} without changing config`, t => {
    const root = fixture(t);
    const before = readFileSync(join(root, 'app/etc/config.php'));
    writeFileSync(join(root, 'app/etc/env.php'), `<?php return ${value};`);
    const result = helper(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Magento env.php must return an array/);
    assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
  });
}

for (const locales of ['--help', 'en_US;echo', '../en_US', 'EN_us', 'e_US', 'en_123', 'en_US invalid!']) {
  test(`rejects invalid locales ${JSON.stringify(locales)} before changing config`, t => {
    const root = fixture(t);
    const before = readFileSync(join(root, 'app/etc/config.php'));
    const result = deploy(root, { STATIC_CONTENT_LOCALES: locales });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /::error::static_content_locales must match/);
    assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
    assert.throws(() => readFileSync(join(root, 'arguments.json')), { code: 'ENOENT' });
  });
}

test('accepts 32 jobs and supported language/script/region forms', t => {
  const root = fixture(t);
  const result = deploy(root, { STATIC_CONTENT_JOBS: '32', STATIC_CONTENT_LOCALES: 'en fil_PH zh_Hans_CN' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'arguments.json'))).argv.slice(3), ['--jobs=32', 'en', 'fil_PH', 'zh_Hans_CN']);
});

test('atomically replaces config while retaining its permissions and leaving no temporary file', t => {
  const root = fixture(t);
  const file = join(root, 'app/etc/config.php');
  chmodSync(file, 0o640);
  const previousInode = statSync(file).ino;
  const result = helper(root);
  assert.equal(result.status, 0, result.stderr);
  assert.notEqual(statSync(file).ino, previousInode);
  assert.equal(statSync(file).mode & 0o777, 0o640);
  assert.deepEqual(readdirSync(join(root, 'app/etc')), ['config.php']);
  assert.equal(configAt(root).scopes.stores.default.code, 'default');
});

function snapshot(root) {
  const result = spawnSync('bash', [join(action, 'test/snapshot.sh')], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

for (const change of ['config', 'asset', 'new directory', 'symlink']) {
  test(`snapshot detects changed ${change} and stays stable after a failed validation`, t => {
    const root = fixture(t);
    mkdirSync(join(root, 'pub/static'), { recursive: true });
    writeFileSync(join(root, 'pub/static/styles.css'), 'body {}');
    const before = snapshot(root);
    assert.equal(snapshot(root), before);
    const failure = deploy(root, { STATIC_CONTENT_JOBS: 'invalid' });
    assert.equal(failure.status, 1);
    assert.equal(snapshot(root), before);
    if (change === 'config') writeFileSync(join(root, 'app/etc/config.php'), '<?php return [];');
    if (change === 'asset') writeFileSync(join(root, 'pub/static/styles.css'), 'body { color: red }');
    if (change === 'new directory') mkdirSync(join(root, 'pub/static/added'));
    if (change === 'symlink') symlinkSync('styles.css', join(root, 'pub/static/linked.css'));
    assert.notEqual(snapshot(root), before);
  });
}

test('store mode skips the build helper even without env.php', t => {
  const root = fixture(t);
  const before = readFileSync(join(root, 'app/etc/config.php'));
  const result = deploy(root, { MAGENTO_DIRECTORY: '' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Store deployment: using existing project configuration; skipping config helper/);
  assert.deepEqual(readFileSync(join(root, 'app/etc/config.php')), before);
});
