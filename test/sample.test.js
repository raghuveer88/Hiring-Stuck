'use strict';

// The sample file, counted up to Mon 30 Nov 2026, must give the hand-checked
// answer in test/expected/sample-2026-11-30.json, field by field.
// That file is the independent check: never edit it or regenerate it from the code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { run } = require('../src/engine.js');
const settings = require('../settings.js');
const expected = require('./expected/sample-2026-11-30.json');

// The sample has no quotes, so a plain split is enough until the real CSV reader is merged.
function readSample() {
  const text = fs.readFileSync(path.join(__dirname, '..', expected.file), 'utf8');
  const lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.map(line => line.split(','));
}

const result = run({ fileName: 'discovered-sample.csv', table: readSample(), asOf: expected.asOf, settings });
const byRow = Object.fromEntries(result.records.map(r => [r.row, r]));

// Flags about matching rows; the golden file lists only the flags about how a row was judged.
// Decision 11: of two records for one job, the one further along is kept (rows 6 and 25).
const MATCHING_FLAGS = { 5: ['has-exact-copy'], 6: ['kept-further-record'], 25: ['kept-further-record'] };

function rows(records) { return records.map(r => r.row); }

test('sample: the run has no fatal problem', () => {
  assert.equal(result.fatal, null);
  assert.equal(result.asOf, '2026-11-30');
});

test('sample: rows read and totals', () => {
  assert.equal(result.rowsRead, expected.rowsRead);
  assert.deepEqual(result.totals, expected.totals);
});

test('sample: set-aside rows', () => {
  assert.deepEqual(result.setAside.map(s => ({ row: s.row, reason: s.reason, keptRow: s.keptRow })), expected.setAside);
});

test('sample: one record per kept row, in row order', () => {
  assert.deepEqual(rows(result.records), expected.records.map(r => r.row));
});

expected.records.forEach(function (exp) {
  test('sample: row ' + exp.row + ' (' + exp.name + ')', () => {
    const record = byRow[exp.row];
    assert.ok(record, 'row ' + exp.row + ' is missing');
    assert.equal(record.name, exp.name);
    assert.equal(record.manager, exp.manager);
    assert.equal(record.group, exp.group);
    if ('stage' in exp) assert.equal(record.stage, exp.stage);
    if ('days' in exp) assert.equal(record.days, exp.days);
    if ('stuckFrom' in exp) assert.equal(record.stuckFrom, exp.stuckFrom);
    const flags = (exp.flags || []).concat(MATCHING_FLAGS[exp.row] || []);
    assert.deepEqual(record.flags.slice().sort(), flags.slice().sort());
    assert.equal(record.veryOld, false);
  });
});

test('sample: "also applied for" on every record', () => {
  result.records.forEach(function (record) {
    assert.deepEqual(record.alsoApplied, expected.alsoApplied[String(record.row)] || [], 'row ' + record.row);
  });
});

test('sample: the lists, in order, with their counts', () => {
  assert.deepEqual(result.lists.map(l => [l.manager, l.isNoManager]), expected.lists.map(l => [l.manager, l.isNoManager]));
});

expected.lists.forEach(function (exp, index) {
  test('sample: list for ' + (exp.manager || 'No manager'), () => {
    const list = result.lists[index];
    assert.deepEqual(list.counts, exp.counts);
    assert.deepEqual(list.actNow.map(a => ({ action: a.action, rows: rows(a.records) })), exp.actNowOrder);
    assert.deepEqual(rows(list.comingUp), exp.comingUpOrder);
    assert.deepEqual(rows(list.needsCheck), exp.needsCheckOrder);
    assert.deepEqual(rows(list.veryOld), expected.veryOld);
    if ('to' in exp) assert.equal(list.email, exp.to);
  });
});

test('sample: the notes that must appear', () => {
  const headlines = result.notes.map(n => n.headline);
  expected.notesMustInclude.forEach(function (text) {
    assert.ok(headlines.includes(text), 'missing note: ' + text + '\nnotes were:\n' + headlines.join('\n'));
  });
});

test('sample: the conflicts note lists each pair of rows, lowest first', () => {
  assert.deepEqual(result.notes.find(n => n.kind === 'conflicts').rows, [6, 48, 24, 25]);
});
