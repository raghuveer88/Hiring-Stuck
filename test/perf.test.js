// Size: a realistic 100,000-row file must be read, checked and turned into every
// email in under 10 seconds (DEFINITION checklist). 10,000 rows is timed too.
// The files are made by tools/make-big-file.js into a temp folder, never committed.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { generate, toCsv } = require('../tools/make-big-file.js');
const defaultSettings = require('../settings.js');

const AS_OF = '2026-11-30';
const LIMIT_MS = 10000;

function loadEngine() {
  try {
    return { engine: require('../src/index.js') };
  } catch (err) {
    const first = String(err.message).split('\n')[0];
    return { missing: (err.code === 'MODULE_NOT_FOUND' ? 'The engine isn\'t merged yet: ' : 'The engine failed to load: ') + first };
  }
}

function writeBigFile(rows) {
  const made = generate({ rows });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-perf-'));
  const file = path.join(dir, 'big-' + rows + '.csv');
  fs.writeFileSync(file, toCsv(made.rows));
  return { file, dir, stats: made.stats };
}

// Times what she waits for: read the file, check every row, build every email.
function timeWholeRun(engine, file) {
  const started = process.hrtime.bigint();
  const read = engine.readFile(path.basename(file), fs.readFileSync(file), defaultSettings);
  assert.equal(read.fatal, null, 'the big file can be read');
  const result = engine.run({ fileName: path.basename(file), table: read.table, asOf: AS_OF, settings: defaultSettings });
  const emails = result.lists.map(list => engine.buildEmail(list, result, defaultSettings));
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  return { ms, result, emails };
}

function checkBigResult(result, emails, stats) {
  assert.equal(result.fatal, null);
  assert.equal(result.rowsRead, stats.rows, 'rows read');
  const t = result.totals;
  assert.equal(t.stuck + t.comingUp + t.needsCheck + t.fine + t.closed + t.setAside + t.blank, stats.rows, 'every row accounted for');
  assert.equal(t.balanced, true, 'balanced');
  assert.equal(t.setAside, stats.exactCopies, 'only the copies the generator made are set aside');
  assert.equal(t.needsCheck, stats.blankDatesOpen, 'only the blank dates need a check');
  assert.equal(t.closed, stats.closed, 'closed');
  assert.equal(t.blank, 0);
  assert.ok(result.lists.some(l => l.isNoManager), 'a No manager list for the blank managers');
  assert.equal(emails.length, result.lists.length, 'an email for every list');
}

test('the big file generator gives the same file every time, with about 1% of each problem', () => {
  const a = generate({ rows: 5000 });
  const b = generate({ rows: 5000 });
  assert.equal(toCsv(a.rows), toCsv(b.rows), 'same seed, same file');
  assert.equal(a.rows.length - 1, 5000);
  assert.equal(a.stats.rows, 5000);
  ['exactCopies', 'blankManagers', 'blankDatesOpen'].forEach(k => {
    assert.ok(a.stats[k] > 5000 * 0.004 && a.stats[k] < 5000 * 0.02, k + ' is about 1%: ' + a.stats[k]);
  });
  const statuses = new Set(a.rows.slice(1).map(r => r[4]));
  assert.equal(statuses.size, 8, 'every status is used');
  const formats = new Set(a.rows.slice(1).map(r => (r[5].includes('/') ? 'us' : r[5].includes(' ') ? 'text' : r[5] ? 'iso' : 'blank')));
  assert.deepEqual([...formats].sort(), ['blank', 'iso', 'text', 'us'], 'all three date formats');
});

[10000, 100000].forEach(rows => {
  test(rows.toLocaleString('en-US') + ' rows: read, checked and emailed in under 10 seconds', { timeout: 120000 }, t => {
    const loaded = loadEngine();
    if (loaded.missing) assert.fail(loaded.missing);
    const big = writeBigFile(rows);
    try {
      const { ms, result, emails } = timeWholeRun(loaded.engine, big.file);
      t.diagnostic(rows.toLocaleString('en-US') + ' rows took ' + Math.round(ms) + ' ms');
      console.log(rows.toLocaleString('en-US') + ' rows took ' + Math.round(ms) + ' ms');
      checkBigResult(result, emails, big.stats);
      assert.ok(ms < LIMIT_MS, rows + ' rows took ' + Math.round(ms) + ' ms, over the 10 second limit');
    } finally {
      fs.rmSync(big.dir, { recursive: true, force: true });
    }
  });
});
