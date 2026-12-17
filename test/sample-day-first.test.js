'use strict';

// fixtures/messy/sample-day-first.csv is the sample with its nine slash dates written
// day first, as a computer set to day first would save it. Worked out by hand:
// rows 22, 29, 30, 32, 35 and 40 (18/11, 14/11, 25/11, 15/11, 30/11, 26/11) only fit
// day first, rows 9, 13 and 33 fit both, and no date fits only month first.
// Read month first, the tool must ask (DEFINITION decision 12); read day first, every
// record must match the sample's hand-checked answer, because it is the same data.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { run } = require('../src/engine.js');
const settings = require('../settings.js');
const golden = require('./expected/sample-2026-11-30.json');

function readTable() {
  const text = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'messy', 'sample-day-first.csv'), 'utf8');
  const lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.map(line => line.split(','));
}

function runWith(dateOrder) {
  return run({ fileName: 'sample-day-first.csv', table: readTable(), asOf: golden.asOf, settings: Object.assign({}, settings, { dateOrder: dateOrder }) });
}

test('sample written day first, read month first: the tool asks; five of the six are under Needs a check (row 29 is closed)', () => {
  const result = runWith('monthFirst');
  assert.equal(result.fatal, null);
  assert.deepEqual(result.dateOrderHint, { order: 'dayFirst', example: '18/11/2026', count: 5 });
  assert.ok(result.notes.some(n => n.kind === 'dateOrder'), 'the date order note is there');
  assert.deepEqual(result.notes.find(n => n.kind === 'dayFirstDates').rows, [22, 30, 32, 35, 40]);
});

test('sample written day first, read day first: the same answer as the sample, record by record', () => {
  const result = runWith('dayFirst');
  assert.equal(result.dateOrderHint, null, 'nothing to ask once the order fits');
  assert.deepEqual(result.totals, golden.totals);
  const byRow = Object.fromEntries(result.records.map(r => [r.row, r]));
  golden.records.forEach(exp => {
    const record = byRow[exp.row];
    assert.ok(record, 'row ' + exp.row + ' is missing');
    assert.equal(record.group, exp.group, 'row ' + exp.row + ' group');
    if ('days' in exp) assert.equal(record.days, exp.days, 'row ' + exp.row + ' days');
    if ('stuckFrom' in exp) assert.equal(record.stuckFrom, exp.stuckFrom, 'row ' + exp.row + ' stuck from');
  });
  assert.deepEqual(result.lists.map(l => l.counts), golden.lists.map(l => l.counts));
});
