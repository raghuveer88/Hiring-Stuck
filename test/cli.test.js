// The command line, run as a reviewer would: node bin/stuck.js <file> ...
// Usage mistakes are checked before the engine loads, so those tests pass on their
// own. The rest need the engine and fail with "The engine isn't merged yet" until then.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'bin', 'stuck.js');
const SAMPLE = path.join(ROOT, 'samples', 'discovered-sample.csv');
const MESSY = path.join(ROOT, 'fixtures', 'messy');
const golden = require('../test/expected/sample-2026-11-30.json');

function tempDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-cli-')); }

function runCli(args, env) {
  const out = spawnSync(process.execPath, [CLI].concat(args), {
    cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { STUCK_DEBUG: '' }, env || {})
  });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr, all: out.stdout + out.stderr };
}

function assertNoTechnicalText(out) {
  assert.doesNotMatch(out.all, /^\s+at .+\(.+\)$|Error:|ENOENT|undefined|MODULE_NOT_FOUND/m, 'no stack traces or codes:\n' + out.all);
}

function requireEngine() {
  try {
    require('../src/index.js');
  } catch (err) {
    assert.fail('The engine isn\'t merged yet: ' + String(err.message).split('\n')[0]);
  }
}

// ---------- Usage mistakes (no engine needed) ----------

test('cli: --help explains the options in plain words', () => {
  const out = runCli(['--help']);
  assert.equal(out.code, 0);
  ['<file>', '--as-of', '--settings', '--out', 'Nothing is sent'].forEach(word => assert.ok(out.stdout.includes(word), word));
});

const USAGE_MISTAKES = [
  { name: 'no file', args: [], says: 'Say which file to check' },
  { name: 'an unknown option', args: [SAMPLE, '--bogus'], says: 'doesn\'t know the option "--bogus"' },
  { name: 'a file that is not there', args: [path.join(MESSY, 'not-there.csv')], says: 'couldn\'t find the file' },
  { name: 'a folder instead of a file', args: [MESSY], says: 'couldn\'t find the file' },
  { name: 'two files', args: [SAMPLE, SAMPLE], says: 'Give one file at a time' },
  { name: 'an impossible date', args: [SAMPLE, '--as-of', '2026-13-45'], says: 'isn\'t a date the tool can use' },
  { name: 'a date in another format', args: [SAMPLE, '--as-of', '30/11/2026'], says: 'year-month-day' },
  { name: 'a 30 February', args: [SAMPLE, '--as-of=2026-02-30'], says: 'isn\'t a date the tool can use' },
  { name: '--as-of with no date', args: [SAMPLE, '--as-of'], says: 'needs a value' },
  { name: '--out followed by another option', args: [SAMPLE, '--out', '--as-of', '2026-11-30'], says: 'needs a value' },
  { name: 'a settings file that is not there', args: [SAMPLE, '--settings', path.join(MESSY, 'nope.json')], says: 'couldn\'t find the settings file' },
  { name: 'a settings file that is not JSON', args: [SAMPLE, '--settings', SAMPLE], says: 'isn\'t a settings backup' }
];

USAGE_MISTAKES.forEach(m => {
  test('cli: ' + m.name + ' gives a plain message and exit code 2', () => {
    const out = runCli(m.args);
    assert.equal(out.code, 2, out.all);
    assert.ok(out.stderr.includes(m.says), 'says "' + m.says + '":\n' + out.all);
    assert.ok(out.stderr.includes('--help'), 'points to --help');
    assertNoTechnicalText(out);
  });
});

// ---------- Real runs (need the engine) ----------

test('cli: the sample prints the summary and saves every file', () => {
  requireEngine();
  const outDir = tempDir();
  try {
    const out = runCli([SAMPLE, '--as-of', '2026-11-30', '--out', outDir]);
    assert.equal(out.code, 0, out.all);
    const s = out.stdout;
    ['Read 47 rows from discovered-sample.csv.', 'Days counted up to Mon 30 Nov 2026.', 'All 47 rows accounted for.',
      'Dana Wu (no email address yet): 12 stuck, 5 coming up, 2 need a check',
      'Mike Torres (no email address yet): 5 stuck, 4 coming up, 2 need a check',
      // The standard settings have no email of hers (QA-15), so nothing is addressed to a made-up one.
      'No manager (your own list, no email address yet): 6 stuck, 2 coming up, 1 needs a check']
      .forEach(text => assert.ok(s.includes(text), 'prints "' + text + '":\n' + s));
    [/Stuck\s+23/, /Coming up\s+11/, /Needs a check\s+5/, /Fine for now\s+1/, /Closed\s+4/, /Duplicate\s+3\s+1 exact copy, 2 records for the same job/]
      .forEach(re => assert.match(s, re));
    golden.notesMustInclude.forEach(h => assert.ok(s.includes(h), 'prints the note "' + h + '"'));
    assertNoTechnicalText(out);

    const folder = path.join(outDir, '2026-11-30');
    const files = fs.readdirSync(folder).sort();
    assert.deepEqual(files, ['all-rows.xlsx', 'dana-wu.eml', 'dana-wu.txt', 'mike-torres.eml', 'mike-torres.txt',
      'no-manager.eml', 'no-manager.txt', 'report.html']);
    assert.match(fs.readFileSync(path.join(folder, 'dana-wu.eml'), 'utf8'), /X-Unsent: 1/);
    assert.doesNotMatch(fs.readFileSync(path.join(folder, 'no-manager.txt'), 'utf8'), /example\.com|Office Manager/);
    assert.doesNotMatch(fs.readFileSync(path.join(folder, 'no-manager.eml'), 'utf8'), /^(From|To): /m, 'opens from her own account, with no made-up address');
    assert.equal(fs.readFileSync(path.join(folder, 'all-rows.xlsx')).subarray(0, 2).toString('latin1'), 'PK');
    assert.match(fs.readFileSync(path.join(folder, 'report.html'), 'utf8'), /<html/i);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('cli: manager emails from a settings file are used', () => {
  requireEngine();
  const outDir = tempDir();
  try {
    const settingsFile = path.join(outDir, 'my-settings.json');
    fs.writeFileSync(settingsFile, JSON.stringify({ managers: [{ name: 'Dana Wu', email: 'dana.wu@example.com', aliases: [] }] }));
    const out = runCli([SAMPLE, '--as-of', '2026-11-30', '--settings', settingsFile, '--out', outDir]);
    assert.equal(out.code, 0, out.all);
    assert.ok(out.stdout.includes('Dana Wu (dana.wu@example.com): 12 stuck'), out.stdout);
    assert.match(fs.readFileSync(path.join(outDir, '2026-11-30', 'dana-wu.txt'), 'utf8'), /^To: dana\.wu@example\.com\n/);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('cli: settings with a problem are refused with exit code 2', () => {
  requireEngine();
  const outDir = tempDir();
  try {
    const settingsFile = path.join(outDir, 'bad-settings.json');
    fs.writeFileSync(settingsFile, JSON.stringify({ columns: { status: [] } }));
    const out = runCli([SAMPLE, '--settings', settingsFile, '--out', outDir]);
    assert.equal(out.code, 2, out.all);
    assert.ok(out.stderr.includes('The Status column needs at least one name.'), out.all);
    assertNoTechnicalText(out);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

const FATAL_FILES = [
  { file: 'empty.csv', says: 'The file is empty.' },
  { file: 'pdf-renamed.csv', says: 'This isn\'t a CSV or Excel file.' },
  { file: 'headers-only.csv', says: 'The file has column names but no candidates.' },
  { file: 'no-status-column.csv', says: 'The file has no Status column.' }
];

FATAL_FILES.forEach(f => {
  test('cli: ' + f.file + ' gives the plain-English problem and exit code 1', () => {
    requireEngine();
    const outDir = tempDir();
    try {
      const out = runCli([path.join(MESSY, f.file), '--as-of', '2026-11-30', '--out', outDir]);
      assert.equal(out.code, 1, out.all);
      assert.ok(out.stdout.includes('This file can\'t be used yet.'), out.all);
      assert.ok(out.stdout.includes(f.says), 'says "' + f.says + '":\n' + out.all);
      assert.ok(out.stdout.includes('What to do:'), out.all);
      assert.ok(!fs.existsSync(path.join(outDir, '2026-11-30')), 'nothing is saved');
      assertNoTechnicalText(out);
    } finally {
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });
});

test('cli: the answer is the same in every time zone', () => {
  requireEngine();
  const file = path.join(MESSY, 'mixed-date-formats.csv');
  const outputs = ['Pacific/Auckland', 'America/Los_Angeles', 'UTC'].map(tz => {
    const outDir = tempDir();
    try {
      const out = runCli([file, '--as-of', '2026-11-30', '--out', outDir], { TZ: tz });
      assert.equal(out.code, 0, tz + ':\n' + out.all);
      return out.stdout.split(outDir).join('<out>');
    } finally {
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });
  assert.match(outputs[0], /Stuck\s+12/);
  assert.equal(outputs[1], outputs[0], 'Los Angeles matches Auckland');
  assert.equal(outputs[2], outputs[0], 'UTC matches Auckland');
});
