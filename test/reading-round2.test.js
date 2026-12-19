'use strict';
// QA round 2, reading files: blank lines above the column names (R2-12), the
// candidates on another sheet (R2-13), and dates written two ways (R2-8).
// The tester's own files are in docs/qa/round-2/files.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('../vendor/xlsx.full.min.js');
const { engine, runFile, runSample } = require('../fixtures/run-sample.js');
const { buildSpreadsheet } = require('../src/spreadsheet.js');
const { uiCheckTables } = require('../ui/check-tables.js');
const { checkView } = require('../ui/check.js');
const { messages } = require('../src/messages.js');

const settings = engine.defaultSettings;
const ROUND2 = path.join(__dirname, '..', 'docs', 'qa', 'round-2', 'files');
const HEAD = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date'];

function tester(name, asOf) { return runFile(fs.readFileSync(path.join(ROUND2, name)), name, settings, asOf || '2026-11-30'); }
function csvRun(text, asOf) { return runFile(Buffer.from(text), 'export.csv', settings, asOf || '2026-11-30'); }
function checkHtml(result) {
  return checkView.checkScreen({ result: result, settings: settings, dates: engine, table: null, asOfIsToday: true });
}

function book(sheets) {
  const wb = XLSX.utils.book_new();
  sheets.forEach(([name, rows]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name));
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}
const EXPORT = [HEAD, ['Ann Ames', 'ann@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-10']];

// ---------- R2-12: blank lines above the column names ----------

test('R2-12: the tester\'s file with a blank first line is read, and its row numbers stay as in the file', () => {
  const r = tester('F19-blank-lines.csv');
  assert.equal(r.fatal, null);
  assert.equal(r.headerRow, 2);
  assert.equal(r.rowsRead, 9);
  assert.equal(r.totals.blank, 5);
  assert.equal(r.totals.balanced, true);
  // Row 7 is "\",,,\"": one quoted cell with text in it, so it is a row of its own, under Needs a check.
  assert.deepEqual(r.records.map((x) => [x.name, x.row]), [['Ann Ames', 3], ['Bob Burr', 6], [',,,', 7], ['Cy Cole', 8]]);
  assert.equal(r.records.find((x) => x.row === 7).group, 'needsCheck');
  assert.ok(r.notes.some((n) => n.kind === 'blankLines' && n.headline === '5 blank lines were skipped.'));
});

test('R2-12: the spreadsheet and the Candidates table list every row but the column names, by its row in the file', () => {
  const r = tester('F19-blank-lines.csv');
  const rows = buildSpreadsheet(r).rows;
  assert.deepEqual(rows.slice(2).map((l) => l[0]), ['1', '3', '4', '5', '6', '7', '8', '9', '10']);
  assert.match(rows[2].join('|'), /Blank line, skipped/);
  assert.doesNotMatch(rows.map((l) => l.join('|')).join('\n'), /Not accounted for/);
  const items = uiCheckTables.prepare(r, null).items;
  assert.deepEqual(items.map((e) => e.row), [1, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(items.filter((e) => e.filter === 'blank').map((e) => e.row), [1, 4, 5, 9, 10]);
});

test('R2-12: a semicolon file with blank lines on top still finds its columns', () => {
  const r = csvRun('\n\r\n' + HEAD.join(';') + '\nAnn Ames;ann@example.com;Plumber;Dana Wu;Offer Sent;2026-11-10\n');
  assert.equal(r.fatal, null);
  assert.equal(r.headerRow, 3);
  assert.deepEqual([r.records[0].name, r.records[0].row, r.records[0].manager], ['Ann Ames', 4, 'Dana Wu']);
  assert.equal(r.totals.blank, 2);
  assert.equal(r.totals.balanced, true);
});

test('R2-12: a real title line is still refused, and its row counts the blank lines', () => {
  const r = csvRun('\nWeekly export\n' + HEAD.join(',') + '\nAnn Ames,ann@example.com,Plumber,Dana Wu,Offer Sent,2026-11-10\n');
  assert.deepEqual(r.fatal, messages.fatal.headersLower(3));
});

test('R2-12: a file of only empty lines and commas is empty', () => {
  assert.deepEqual(csvRun(',,,\n,,,\n\n').fatal, messages.fatal.empty('export.csv'));
});

// ---------- R2-13: the candidates on another sheet ----------

test('R2-13: the tester\'s workbook with a Notes sheet first is read from the sheet with the candidates', () => {
  const r = tester('notes-sheet-first.xlsx');
  assert.equal(r.fatal, null);
  assert.equal(r.rowsRead, 47);
  assert.equal(r.totals.balanced, true);
  assert.deepEqual(r.sheet, { name: 'discovered-sample', skipped: 'Notes' });
  const note = r.notes.find((n) => n.kind === 'otherSheet');
  assert.equal(note.headline, 'The candidates are on the sheet "discovered-sample", so the tool read that one.');
  assert.equal(note.text, 'The first sheet, "Notes", has no column names, so it was left out.');
});

test('R2-13: the reader reads the one other sheet in full, and says which', () => {
  const long = [HEAD].concat(Array.from({ length: 30 }, (_, i) => ['P' + i, 'p' + i + '@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-10']));
  const read = engine.readFile('book.xlsx', book([['Notes', [['Read me first']]], ['Candidates', long]]), settings);
  assert.equal(read.fatal, null);
  assert.equal(read.table.length, 31);
  assert.deepEqual(read.sheet, { name: 'Candidates', skipped: 'Notes' });
});

test('R2-13: two sheets with the candidates are refused, naming both', () => {
  const both = book([['Notes', [['Read me']]], ['This week', EXPORT], ['Last week', EXPORT]]);
  const r = runFile(both, 'book.xlsx', settings, '2026-11-30');
  assert.deepEqual(r.fatal, messages.fatal.candidatesOnSheets(['This week', 'Last week']));
  assert.match(r.fatal.detail, /the sheets "This week" and "Last week" all have them/);
  const blankFirst = runFile(book([['Empty', []], ['This week', EXPORT], ['Last week', EXPORT]]), 'book.xlsx', settings, '2026-11-30');
  assert.deepEqual(blankFirst.fatal, messages.fatal.candidatesOnSheets(['This week', 'Last week']));
});

test('R2-13: names under a title line on the other sheet: she is told to move it, as before', () => {
  const r = runFile(book([['Notes', [['Read me']]], ['Candidates', [['Export']].concat(EXPORT)]]), 'book.xlsx', settings, '2026-11-30');
  assert.deepEqual(r.fatal, messages.fatal.candidatesOnOtherSheet('Candidates'));
});

test('R2-13: a first sheet with the candidates is read as always, with no note', () => {
  const r = runFile(book([['Applicants', EXPORT], ['Notes', [['Read me']]], ['Old', EXPORT]]), 'book.xlsx', settings, '2026-11-30');
  assert.equal(r.fatal, null);
  assert.equal(r.sheet, null);
  assert.ok(!r.notes.some((n) => n.kind === 'otherSheet'));
});

// ---------- R2-8: dates written two ways ----------

test('R2-8: a file Excel saved again, with dates written both ways, gets a warning with no switch', () => {
  const r = tester('F3-sample-resaved-by-excel-dayfirst-pc.csv');
  assert.deepEqual(r.mixedDates, { order: 'monthFirst', dayFirst: '17-11-2026', monthFirst: '11/18/2026', count: 17 });
  assert.equal(r.dateOrderHint, null);
  const note = r.notes.find((n) => n.kind === 'mixedDates');
  assert.equal(note.headline, 'This file writes dates two ways.');
  assert.equal(note.text, 'For example "17-11-2026" can only be day first, and "11/18/2026" can only be month first. ' +
    'This often happens when a file is opened in Excel and saved again. The dates are read month first, as chosen, so 17 dates are under "Needs a check" and other days may be counted wrong. ' +
    'Export the file again from Discovered, and drop it here without opening it in Excel first.');
  const oneWay = r.notes.find((n) => n.kind === 'dayFirstDates');
  assert.doesNotMatch(oneWay.text, /choose Day first/, 'switching would not help a file written both ways');
  const head = checkHtml(r).split('<h2')[0];
  assert.match(head, /<strong>This file writes dates two ways\.<\/strong>/);
  assert.doesNotMatch(head, /date-order-switch/);
});

test('R2-8: every date reads both ways and the file looks old: the old-file warning offers the other order', () => {
  const r = tester('F3-accents-resaved-by-excel-ansi.csv', '2026-12-19');
  assert.deepEqual(r.otherOrderNewest, { order: 'dayFirst', newest: '2026-11-01', days: 48 });
  const old = r.notes.find((n) => n.kind === 'oldFile');
  assert.match(old.text, / Every date in it can also be read day first, and then the latest would be Sun 1 Nov, 48 days before\. If the file writes dates day first, read them that way\.$/);
  const head = checkHtml(r).split('<h2')[0];
  assert.match(head, /This file may be an old export\.[\s\S]*data-action="date-edit"[\s\S]*data-action="date-order-switch" data-order="dayFirst">[\s\S]*Read dates day first<\/button>/);
});

test('R2-8: read the other way, the file stays as it is: no new warnings for the sample or plain dates', () => {
  const r = runSample();
  assert.equal(r.mixedDates, null);
  assert.equal(r.otherOrderNewest, null);
  const iso = csvRun(HEAD.join(',') + '\nAnn Ames,ann@example.com,Plumber,Dana Wu,Offer Sent,2026-01-02\n');
  assert.equal(iso.otherOrderNewest, null, 'a year-first date reads one way only');
  const future = csvRun(HEAD.join(',') + '\nAnn,a@example.com,Plumber,Dana Wu,Offer Sent,01-02-2026\nBo,b@example.com,Plumber,Dana Wu,Offer Sent,02-12-2026\n');
  assert.equal(future.otherOrderNewest, null, 'read day first, 2 Dec would be after the date counted to');
});

test('R2-8: the command line says how to read the dates the other way', () => {
  const { spawnSync } = require('node:child_process');
  const os = require('node:os');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-r28-'));
  const out = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'stuck.js'), path.join(ROUND2, 'F3-accents-resaved-by-excel-ansi.csv'),
    '--as-of', '2026-12-19', '--out', outDir], { encoding: 'utf8' });
  assert.match(out.stdout, /Every date in it can also be read day first/);
  assert.match(out.stdout, /To read them day first, run it again with --date-order day-first\./);
  fs.rmSync(outDir, { recursive: true, force: true });
});
