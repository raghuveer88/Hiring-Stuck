'use strict';

// Workbooks are built here from code, never committed as binaries.
// Dates are written as serial numbers plus a date format, never as JS Dates:
// SheetJS shifts a JS Date by the computer's time zone (PLAN 2, rule 2).
// Like the date tests, these must pass in any time zone (TZ=Pacific/Auckland ...).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('../vendor/xlsx.full.min.js');
const { readFile } = require('../src/xlsx-reader.js');
const { parseCsv, decodeText } = require('../src/csv.js');
const { daysBetween, parseDate } = require('../src/dates.js');
const { messages } = require('../src/messages.js');

const SAMPLE = fs.readFileSync(path.join(__dirname, '..', 'samples', 'discovered-sample.csv'));
const serialOf = iso => daysBetween('1899-12-30', iso);   // right for any date after 28 Feb 1900
const text = v => ({ t: 's', v });
const num = v => ({ t: 'n', v });
const dateCell = (iso, z = 'yyyy-mm-dd') => ({ t: 'n', v: serialOf(iso), z });

// rows: arrays of cell objects (or null for no cell). Options: start cell, 1904 dates, extra sheets.
function workbook(rows, { start = { r: 0, c: 0 }, date1904 = false, more = [] } = {}) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet(rows, start), 'Applicants');
  more.forEach((extra, i) => XLSX.utils.book_append_sheet(book, sheet(extra, { r: 0, c: 0 }), 'Other' + i));
  if (date1904) book.Workbook = { WBProps: { date1904: true } };
  return book;
}

function sheet(rows, start) {
  const ws = {};
  let lastR = start.r, lastC = start.c;
  rows.forEach((row, r) => row.forEach((cell, c) => {
    if (!cell) return;
    ws[XLSX.utils.encode_cell({ r: start.r + r, c: start.c + c })] = cell;
    lastR = Math.max(lastR, start.r + r);
    lastC = Math.max(lastC, start.c + c);
  }));
  if (rows.length) ws['!ref'] = XLSX.utils.encode_range({ s: start, e: { r: lastR, c: lastC } });
  return ws;
}

const save = (book, bookType = 'xlsx') => new Uint8Array(XLSX.write(book, { type: 'array', bookType }));

function container(streams, fileType) {
  const cfb = XLSX.CFB.utils.cfb_new();
  for (const [name, content] of Object.entries(streams)) XLSX.CFB.utils.cfb_add(cfb, name, Buffer.from(content));
  return new Uint8Array(XLSX.CFB.write(cfb, { type: 'buffer', fileType }));
}

// The sample as a workbook the way Excel would hold it: readable dates as
// date cells, scores as numbers, everything else as text.
function sampleAsWorkbookRows() {
  return parseCsv(decodeText(SAMPLE)).map((row, r) => row.map((cell, c) => {
    if (r > 0 && c === 5 && parseDate(cell).date) return dateCell(parseDate(cell).date);
    if (r > 0 && c === 6 && /^\d+$/.test(cell)) return num(Number(cell));
    return cell === '' ? null : text(cell);
  }));
}

test('a workbook like the sample reads like the CSV, with dates as YYYY-MM-DD', () => {
  const result = readFile('discovered-sample.xlsx', save(workbook(sampleAsWorkbookRows())));
  assert.equal(result.fatal, null);
  const expected = parseCsv(decodeText(SAMPLE)).map((row, r) => row.map((cell, c) =>
    r > 0 && c === 5 && parseDate(cell).date ? parseDate(cell).date : cell));
  assert.deepEqual(result.table, expected);
  assert.equal(result.table[1][5], '2026-11-10');
});

test('date cells in any date format become YYYY-MM-DD', () => {
  const formats = ['yyyy-mm-dd', 'm/d/yy', 'mm/dd/yyyy', 'd-mmm-yy', 'dddd, mmmm d, yyyy', 'dd/mm/yyyy', 14];
  const rows = [[text('Status Date')], ...formats.map(z => [dateCell('2026-11-12', typeof z === 'number' ? XLSX.SSF._table[z] : z)])];
  const { table, fatal } = readFile('dates.xlsx', save(workbook(rows)));
  assert.equal(fatal, null);
  for (let r = 1; r < table.length; r++) assert.equal(table[r][0], '2026-11-12', 'format ' + formats[r - 1]);
});

test('a date with a time keeps the day; a time on its own is not a date', () => {
  const rows = [[text('When')], [{ t: 'n', v: serialOf('2026-11-12') + 0.98, z: 'm/d/yyyy h:mm' }], [{ t: 'n', v: 0.375, z: 'h:mm' }]];
  const { table } = readFile('times.xlsx', save(workbook(rows)));
  assert.equal(table[1][0], '2026-11-12');
  assert.equal(table[2][0], '0.375');
});

test('dates across the daylight-saving change and the year end stay exact', () => {
  const days = ['2026-03-08', '2026-11-01', '2026-12-31', '2027-01-01', '2028-02-29'];
  const { table } = readFile('dst.xlsx', save(workbook([[text('D')], ...days.map(d => [dateCell(d)])])));
  assert.deepEqual(table.slice(1).map(row => row[0]), days);
});

test('text dates are kept exactly as typed', () => {
  const typed = ['12 Nov 2026', ' 11/12/2026 ', '25/11/2026', 'N/A'];
  const { table } = readFile('text-dates.xlsx', save(workbook([[text('Status Date')], ...typed.map(t => [text(t)])])));
  assert.deepEqual(table.slice(1).map(row => row[0]), typed);
});

test('numbers stay as their plain value: a score of 85 is "85"', () => {
  const rows = [
    [text('Score'), text('Phone'), text('Other')],
    [num(85), num(5551234567), num(85.5)],
    [num(0), { t: 'n', v: 85, z: '0.00' }, { t: 'n', v: 0.85, z: '0%' }]
  ];
  const { table } = readFile('numbers.xlsx', save(workbook(rows)));
  assert.deepEqual(table[1], ['85', '5551234567', '85.5']);
  assert.deepEqual(table[2], ['0', '85', '0.85']);
});

test('TRUE/FALSE and error cells keep the text Excel shows', () => {
  const rows = [[text('A'), text('B'), text('C')], [{ t: 'b', v: true }, { t: 'b', v: false }, { t: 'e', v: 0x2A, w: '#N/A' }]];
  const { table } = readFile('kinds.xlsx', save(workbook(rows)));
  assert.deepEqual(table[1], ['TRUE', 'FALSE', '#N/A']);
});

test('empty cells are empty text, and every row is as wide as the sheet', () => {
  const rows = [[text('Name'), text('Email'), text('Status')], [text('Kai'), null, null], [null, null, text('Hired')]];
  const { table } = readFile('gaps.xlsx', save(workbook(rows)));
  assert.deepEqual(table, [['Name', 'Email', 'Status'], ['Kai', '', ''], ['', '', 'Hired']]);
});

test('blank rows in the middle are kept, so row numbers stay true', () => {
  const rows = [[text('Name'), text('Status')], [text('Kai'), text('Hired')], [], [text('Lena'), text('Rejected')]];
  const { table } = readFile('blank-row.xlsx', save(workbook(rows)));
  assert.deepEqual(table, [['Name', 'Status'], ['Kai', 'Hired'], ['', ''], ['Lena', 'Rejected']]);
});

test('a sheet that starts lower down still counts rows from the top', () => {
  const rows = [[text('Name'), text('Status')], [text('Kai'), text('Hired')]];
  const { table } = readFile('offset.xlsx', save(workbook(rows, { start: { r: 2, c: 1 } })));
  assert.equal(table.length, 4);
  assert.deepEqual(table[0], ['', '', '']);
  assert.deepEqual(table[2], ['', 'Name', 'Status']);   // spreadsheet row 3
  assert.deepEqual(table[3], ['', 'Kai', 'Hired']);
});

test('only the first sheet is read', () => {
  const book = workbook([[text('Status')], [text('Hired')]], { more: [[[text('Ignore me')]]] });
  assert.deepEqual(readFile('two-sheets.xlsx', save(book)).table, [['Status'], ['Hired']]);
});

test('Mac workbooks with 1904 dates read the same day', () => {
  const rows = [[text('Status Date')], [{ t: 'n', v: serialOf('2026-11-12') - 1462, z: 'yyyy-mm-dd' }]];
  const { table } = readFile('mac.xlsx', save(workbook(rows, { date1904: true })));
  assert.equal(table[1][0], '2026-11-12');
});

test('an old .xls file reads the same as .xlsx', () => {
  const book = workbook(sampleAsWorkbookRows());
  const xls = save(book, 'biff8');
  assert.deepEqual(Array.from(xls.slice(0, 4)), [0xD0, 0xCF, 0x11, 0xE0]);
  const fromXls = readFile('discovered-sample.xls', xls);
  assert.equal(fromXls.fatal, null);
  assert.deepEqual(fromXls.table, readFile('discovered-sample.xlsx', save(book)).table);
});

test('the content decides, not the name', () => {
  const book = save(workbook([[text('Status')], [text('Hired')]]));
  assert.deepEqual(readFile('wrongly-named.csv', book).table, [['Status'], ['Hired']]);
  assert.deepEqual(readFile('really-a-csv.xlsx', Buffer.from('Status\nHired\n')).table, [['Status'], ['Hired']]);
});

test('an empty sheet stops as empty', () => {
  const empty = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(empty, {}, 'Applicants');
  assert.deepEqual(readFile('empty.xlsx', save(empty)), { table: [], fatal: messages.fatal.empty('empty.xlsx') });
  const spaces = save(workbook([[text('  ')], [text(' ')]]));
  assert.deepEqual(readFile('spaces.xlsx', spaces).fatal, messages.fatal.empty('spaces.xlsx'));
});

test('a password-protected file cannot be opened', () => {
  const locked = container({ EncryptionInfo: [4, 0, 4, 0, 0x40, 0, 0, 0], EncryptedPackage: new Array(64).fill(7) });
  assert.deepEqual(readFile('locked.xlsx', locked), { table: [], fatal: messages.fatal.unreadable('locked.xlsx') });
});

test('a damaged file cannot be opened', () => {
  const good = save(workbook(sampleAsWorkbookRows()));
  assert.deepEqual(readFile('cut-off.xlsx', good.slice(0, 300)).fatal, messages.fatal.unreadable('cut-off.xlsx'));
  const headerOnly = Uint8Array.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 1, 2, 3]);
  assert.deepEqual(readFile('cut-off.xls', headerOnly).fatal, messages.fatal.unreadable('cut-off.xls'));
  const junk = Uint8Array.from(Buffer.concat([Buffer.from('PK\x03\x04xl/workbook.xml', 'latin1'), Buffer.alloc(200, 0x55)]));
  assert.deepEqual(readFile('junk.xlsx', junk).fatal, messages.fatal.unreadable('junk.xlsx'));
});

test('Word files in either format are not spreadsheets', () => {
  const doc = container({ WordDocument: new Array(64).fill(1) });
  assert.deepEqual(readFile('letter.doc', doc).fatal, messages.fatal.notSpreadsheet('letter.doc'));
  const docx = container({ 'word/document.xml': '<w:document/>', '[Content_Types].xml': '<Types/>' }, 'zip');
  assert.deepEqual(readFile('letter.docx', docx).fatal, messages.fatal.notSpreadsheet('letter.docx'));
});

test('a PDF is not a spreadsheet', () => {
  const pdf = Uint8Array.from(Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n1 0 obj\n<<>>\nendobj\n', 'latin1'));
  assert.deepEqual(readFile('applicants.pdf', pdf), { table: [], fatal: messages.fatal.notSpreadsheet('applicants.pdf') });
  assert.deepEqual(readFile('applicants.pdf', '%PDF-1.7').fatal, messages.fatal.notSpreadsheet('applicants.pdf'));
});

test('a web page is not a spreadsheet, unless it is a table saved with an Excel name', () => {
  const page = '<!DOCTYPE html><html><body><p>Hello</p></body></html>';
  assert.deepEqual(readFile('page.html', page).fatal, messages.fatal.notSpreadsheet('page.html'));
  assert.deepEqual(readFile('page.xls', page).fatal, messages.fatal.notSpreadsheet('page.xls'));
  const table = '<html><body><table><tr><td>Candidate Name</td><td>Status</td></tr><tr><td>Kai Lopez</td><td>Hired</td></tr></table></body></html>';
  const result = readFile('export.xls', Buffer.from(table));
  assert.equal(result.fatal, null);
  assert.deepEqual(result.table, [['Candidate Name', 'Status'], ['Kai Lopez', 'Hired']]);
});

test('an empty or whitespace-only file stops as empty', () => {
  for (const [name, data] of [['zero.csv', new Uint8Array(0)], ['blank.csv', Buffer.from('  \r\n\t\n')],
    ['bom.csv', Buffer.from([0xEF, 0xBB, 0xBF])], ['text.csv', ''], ['text2.csv', ' \n ']]) {
    assert.deepEqual(readFile(name, data), { table: [], fatal: messages.fatal.empty(name) }, name);
  }
});

test('CSV arrives as text, bytes, a Buffer or an ArrayBuffer, with the same table', () => {
  const expected = parseCsv(decodeText(SAMPLE));
  const u8 = Uint8Array.from(SAMPLE);
  for (const data of [SAMPLE.toString('utf8'), u8, SAMPLE, u8.buffer]) {
    const result = readFile('discovered-sample.csv', data);
    assert.equal(result.fatal, null);
    assert.deepEqual(result.table, expected);
  }
});

test('a CSV saved as ANSI by Excel keeps its accents', () => {
  const ansi = Uint8Array.from(Buffer.from('Candidate Name;Status\r\nJos\xE9 N\xFA\xF1ez;Hired\r\n', 'latin1'));
  assert.deepEqual(readFile('ansi.csv', ansi).table, [['Candidate Name', 'Status'], ['José Núñez', 'Hired']]);
});

test('something that is not a file is a mistake in the calling code', () => {
  assert.throws(() => readFile('x.csv', null), TypeError);
  assert.throws(() => readFile('x.csv', 42), TypeError);
});

test('the reading files work as plain browser scripts, in index.html order', () => {
  // No module, no require: each file merges into window.StuckTool, as on the page.
  const vm = require('node:vm');
  const root = path.join(__dirname, '..');
  const page = vm.createContext({ TextDecoder, Uint8Array, ArrayBuffer });
  page.window = page;
  for (const file of ['vendor/xlsx.full.min.js', 'settings.js', 'src/normalize.js', 'src/messages.js',
    'src/messages-fatal.js', 'src/dates.js', 'src/csv.js', 'src/xlsx-reader.js', 'src/columns.js',
    'src/send-log.js', 'src/spreadsheet.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), page, { filename: file });
  }
  const tool = page.StuckTool;
  const read = tool.readFile('discovered-sample.csv', Uint8Array.from(SAMPLE), tool.defaultSettings);
  assert.equal(read.fatal, null);
  assert.equal(read.table.length, 48);
  assert.equal(tool.mapColumns(read.table[0], tool.defaultSettings).found.statusDate, 5);
  const book = save(workbook([[text('Status Date')], [dateCell('2026-11-12')]]));
  assert.equal(JSON.stringify(tool.readFile('x.xlsx', book).table), '[["Status Date"],["2026-11-12"]]');
});

// ---------- QA round: the candidates on another sheet (QA-24) ----------

test('the first rows of every other sheet come back, so the engine can say where the candidates are', () => {
  const long = Array.from({ length: 30 }, (_, i) => [text('line ' + (i + 1))]);
  const book = workbook([[text('Status')], [text('Hired')]], { more: [long] });
  const read = readFile('two-sheets.xlsx', save(book));
  assert.deepEqual(read.otherSheets.map((s) => [s.name, s.top.length, s.top[0][0], s.top[9][0]]), [['Other0', 10, 'line 1', 'line 10']]);
  assert.deepEqual(readFile('one-sheet.xlsx', save(workbook([[text('Status')]]))).otherSheets, []);
  assert.equal(readFile('plain.csv', Buffer.from('Status\nHired\n')).otherSheets, undefined);
});

test('an empty first sheet with candidates on another names that sheet', () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, {}, 'Notes');
  XLSX.utils.book_append_sheet(book, sheet([[text('Candidate Name'), text('Status')], [text('Ann'), text('Hired')]], { r: 0, c: 0 }), 'Candidates');
  assert.deepEqual(readFile('second.xlsx', save(book)).fatal, messages.fatal.candidatesOnOtherSheet('Candidates'));
});

// ---------- revision 2: the tool's own spreadsheet dropped in place of the export ----------

test('the tool\'s own spreadsheet is stopped with a plain message, not "no Status column"', () => {
  const own = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'messy', 'own-spreadsheet.xlsx'));
  const read = readFile('Stuck candidates 2026-11-30 (all rows).xlsx', own, require('../settings.js'));
  assert.deepEqual(read.table, []);
  assert.equal(read.fatal.problem, 'This is the tool\'s own spreadsheet, not a Discovered export');
  assert.equal(read.fatal.detail, '"Stuck candidates 2026-11-30 (all rows).xlsx" is the record this tool made, with days counted up to Mon 30 Nov 2026. It lists what happened to each row, so it can\'t be checked again.');
  assert.deepEqual(read.fatal.whatToDo, ['Drop the file you exported from Discovered instead.',
    'If you were part way through sending, your Sent ticks come back when you drop that same export again.']);
});

test('saved as CSV, or with its top line deleted, it gets the same message', () => {
  const XLSX = require('../vendor/xlsx.full.min.js');
  const own = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'messy', 'own-spreadsheet.xlsx'));
  const csvText = XLSX.utils.sheet_to_csv(XLSX.read(own, { type: 'buffer' }).Sheets['All rows']);
  assert.equal(readFile('all rows.csv', Buffer.from(csvText)).fatal.problem, 'This is the tool\'s own spreadsheet, not a Discovered export');
  const noTop = csvText.slice(csvText.indexOf('\n') + 1);
  const read = readFile('all rows.csv', Buffer.from(noTop));
  assert.equal(read.fatal.problem, 'This is the tool\'s own spreadsheet, not a Discovered export');
  assert.match(read.fatal.detail, /is the record this tool made\. It lists/);
});
