'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const XLSX = require('../vendor/xlsx.full.min.js');
const { buildSpreadsheet } = require('../src/spreadsheet.js');
const { resultSample } = require('../fixtures/result-sample.js');

function fresh() { return JSON.parse(JSON.stringify(resultSample)); }
const COL = { row: 0, name: 1, statusDate: 7, what: 9, list: 10, days: 11, stuckFrom: 12, action: 14, also: 15, notes: 16 };
function lineFor(rows, row) { return rows.find((l, i) => i >= 2 && l[COL.row] === String(row)); }

test('one line per row read, in row order, after the date line and the header', () => {
  const result = fresh();
  const { rows } = buildSpreadsheet(result);
  assert.equal(rows.length, result.rowsRead + 2);
  assert.equal(rows[0][0], 'Counted up to Mon 30 Nov 2026');
  assert.equal(rows[0][1], 'File: export-30-nov.csv');
  assert.equal(rows[1][0], 'Row');
  assert.deepEqual(rows.slice(2).map((l) => l[0]), Array.from({ length: 47 }, (_, i) => String(i + 2)));
  rows.slice(1).forEach((l) => assert.equal(l.length, rows[1].length));
  rows.forEach((l) => l.forEach((cell) => assert.equal(typeof cell, 'string')));
});

test('each line says what happened and on whose list it is', () => {
  const { rows } = buildSpreadsheet(fresh());
  assert.deepEqual(lineFor(rows, 2).slice(COL.what, COL.stuckFrom + 1), ['Stuck', 'Dana Wu', '20', 'Wed 18 Nov 2026']);
  assert.deepEqual(lineFor(rows, 2).slice(1, 3), ['Kai Lopez', 'kai.lopez@example.com']);
  assert.equal(lineFor(rows, 2)[COL.action], 'Record the interview result: offer or reject');
  assert.deepEqual(lineFor(rows, 3).slice(COL.what, COL.list + 1), ['Needs a check: status date missing', 'Mike Torres']);
  assert.equal(lineFor(rows, 3)[COL.also], 'Electrician, Plumber');
  assert.deepEqual(lineFor(rows, 8).slice(COL.what, COL.list + 1), ['Coming up this week', 'No manager (your own list)']);
  assert.deepEqual(lineFor(rows, 11).slice(COL.what, COL.list + 1), ['Closed', 'Not on a list']);
  assert.deepEqual(lineFor(rows, 28).slice(COL.what, COL.list + 1), ['Fine for now', 'Not on a list']);
  assert.equal(lineFor(rows, 28)[COL.action], '', 'no action for a candidate who is fine');
});

test('set-aside rows are listed, and the kept row points back to them', () => {
  const { rows } = buildSpreadsheet(fresh());
  assert.equal(lineFor(rows, 47)[COL.what], 'Duplicate: exact copy of row 5');
  assert.equal(lineFor(rows, 47)[COL.name], 'Hana Lee');
  assert.equal(lineFor(rows, 48)[COL.what], 'Duplicate: earlier stage, row 6 kept');
  assert.equal(lineFor(rows, 24)[COL.what], 'Duplicate: earlier stage, row 25 kept');
  assert.equal(lineFor(rows, 5)[COL.notes], 'Row 47 is an exact copy of this row');
  assert.equal(lineFor(rows, 6)[COL.notes], 'Row 48 is a record of this one at an earlier stage, not counted');
});

test('a duplicate line keeps the email, manager and score from the file', () => {
  const { rows } = buildSpreadsheet(fresh());
  assert.deepEqual(lineFor(rows, 47).slice(1, 9), ['Hana Lee', 'hana.lee@example.com', '', 'HVAC Technician', 'Mike Torres',
    'Send Assessment', '12 Nov 2026', '']);
  assert.equal(lineFor(rows, 47)[COL.list], 'Not on a list');
  assert.equal(lineFor(rows, 24)[8], '85', 'the score of a set-aside record stays');
});

test('a needs-a-check line says what the Check screen says', () => {
  const { rows } = buildSpreadsheet(fresh());
  assert.equal(lineFor(rows, 3)[COL.action], 'Check this row in Discovered');
  const result = fresh();
  const row3 = result.records.find((r) => r.row === 3);
  row3.flags = row3.flags.concat('status-unknown');
  assert.equal(lineFor(buildSpreadsheet(result).rows, 3)[COL.action], 'Add this status to a hiring stage in Settings');
});

test('every group adds up to the totals', () => {
  const result = fresh();
  const { rows } = buildSpreadsheet(result);
  const what = rows.slice(2).map((l) => l[COL.what]);
  const countOf = (prefix) => what.filter((w) => w.startsWith(prefix)).length;
  assert.equal(countOf('Stuck'), result.totals.stuck);
  assert.equal(countOf('Coming up'), result.totals.comingUp);
  assert.equal(countOf('Needs a check'), result.totals.needsCheck);
  assert.equal(countOf('Fine for now'), result.totals.fine);
  assert.equal(countOf('Closed'), result.totals.closed);
  assert.equal(countOf('Duplicate'), result.totals.setAside);
});

test('dates stay exactly as written, as text', () => {
  const result = fresh();
  const { rows } = buildSpreadsheet(result);
  result.records.forEach((r) => assert.equal(lineFor(rows, r.row)[COL.statusDate], r.statusDateText));
  assert.equal(lineFor(rows, 5)[COL.statusDate], '12 Nov 2026');
});

function readBack(xlsx) {
  const book = XLSX.read(xlsx, { type: 'array' });
  assert.deepEqual(book.SheetNames, ['All rows']);
  return { sheet: book.Sheets['All rows'], table: XLSX.utils.sheet_to_json(book.Sheets['All rows'], { header: 1, raw: false, defval: '' }) };
}

test('the .xlsx reads back as the same text', () => {
  const { rows, xlsx } = buildSpreadsheet(fresh());
  assert.ok(xlsx instanceof Uint8Array);
  assert.deepEqual([...xlsx.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04], 'an .xlsx (zip) file');
  const { table } = readBack(xlsx);
  const width = rows[1].length;
  const padded = rows.map((l) => l.concat(Array(width - l.length).fill('')));
  assert.deepEqual(table, padded);
});

test('in the .xlsx, dates are text cells and only row numbers and days are numbers', () => {
  const { xlsx } = buildSpreadsheet(fresh());
  const { sheet } = readBack(xlsx);
  // Row 5 of the file is spreadsheet line 6 (date line, header, then rows from 2).
  assert.deepEqual({ t: sheet.A6.t, v: sheet.A6.v }, { t: 'n', v: 5 });
  assert.deepEqual({ t: sheet.H6.t, v: sheet.H6.v }, { t: 's', v: '12 Nov 2026' });
  assert.deepEqual({ t: sheet.L6.t, v: sheet.L6.v }, { t: 'n', v: 18 });
  assert.equal(sheet.M6.t, 's');
  Object.keys(sheet).filter((k) => k[0] !== '!').forEach((k) => {
    assert.ok(sheet[k].t === 's' || sheet[k].t === 'n', 'cell ' + k + ' is ' + sheet[k].t);
    if (sheet[k].t === 'n') assert.match(k, /^[AL]\d+$/);
  });
});

test('blank lines keep their place, and a row nobody placed is still listed', () => {
  const result = {
    asOf: '2026-11-30', fileName: 'small.csv', rowsRead: 4, blankLinesSkipped: 1,
    records: [{ row: 2, name: 'Ana', email: '', job: 'Plumber', manager: '', status: 'Hired', statusDateText: '', statusDate: null, score: null, group: 'closed', days: null, stuckFrom: null, flags: [], alsoApplied: [] }],
    setAside: [{ row: 4, reason: 'exact-copy', keptRow: 2, name: 'Ana', job: 'Plumber', status: 'Hired', statusDateText: '' }],
    lists: []
  };
  const { rows, xlsx } = buildSpreadsheet(result);
  assert.deepEqual(rows.slice(2).map((l) => [l[0], l[COL.what]]), [
    ['2', 'Closed'],
    ['3', 'Blank line, skipped'],
    ['4', 'Duplicate: exact copy of row 2'],
    ['5', 'Not accounted for: please check this row in the file']
  ]);
  assert.equal(readBack(xlsx).table.length, rows.length);
});

test('a very old candidate says so', () => {
  const result = fresh();
  const rec = result.records.find((r) => r.row === 2);
  rec.veryOld = true;
  assert.equal(lineFor(buildSpreadsheet(result).rows, 2)[COL.what], 'Stuck, waiting 20 days: consider closing');
});
