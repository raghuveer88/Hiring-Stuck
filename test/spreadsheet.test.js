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
  assert.deepEqual(book.SheetNames, ['All rows', 'Lists']);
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

// ---------- the sending record (revision 2) ----------

const { looksLikeOwnSpreadsheet } = require('../src/spreadsheet.js');
const settingsFile = require('../settings.js');
const { mergeSettings } = require('../src/settings-tools.js');
const SENT_COL = 17;
// A tick from revision 2 (no snapshot), sent with no address, as the fixture's lists have none.
const danaSent = { 'manager:dana wu': { name: 'Dana Wu', to: '', at: '2026-11-30T10:42' } };
const firstStuckRow = (result, who) => {
  const list = result.lists.find((l) => (who ? l.manager === who : l.isNoManager));
  return list.actNow[0].records[0].row;
};

test('without the sending record (the command line), the sheet keeps its 17 columns', () => {
  const { rows } = buildSpreadsheet(fresh());
  assert.equal(rows[1].length, 17);
  assert.deepEqual(rows[0], ['Counted up to Mon 30 Nov 2026', 'File: export-30-nov.csv']);
  assert.ok(rows.every((l) => l.length <= 17));
});

test('from the page, every line gets "List sent": sent with the time, not sent yet, or blank', () => {
  const result = fresh();
  const { rows } = buildSpreadsheet(result, { sent: danaSent, settings: settingsFile });
  assert.equal(rows[1][SENT_COL], 'List sent');
  assert.ok(rows.slice(1).every((l) => l.length === 18), 'every line is as wide as the heading');
  assert.equal(lineFor(rows, firstStuckRow(result, 'Dana Wu'))[SENT_COL], 'Sent Mon 30 Nov 2026, 10:42');
  assert.equal(lineFor(rows, firstStuckRow(result, 'Mike Torres'))[SENT_COL], 'Not sent yet');
  assert.equal(lineFor(rows, firstStuckRow(result, null))[SENT_COL], 'Not sent yet');
  const closed = result.records.find((r) => r.group === 'closed');
  assert.equal(lineFor(rows, closed.row)[SENT_COL], '', 'a closed candidate is on no list');
  const copy = result.setAside[0];
  assert.equal(lineFor(rows, copy.row)[SENT_COL], '', 'a duplicate is on no list');
  assert.equal(rows[0][2], '1 of 3 lists marked as sent.');
});

test('"Coming up" rows say "Not in the email" when the emails leave Coming up out (QA-6)', () => {
  const result = fresh();
  const noComing = mergeSettings(settingsFile, { email: { includeComingUp: false } });
  const { rows } = buildSpreadsheet(result, { sent: danaSent, settings: noComing });
  const coming = result.lists.find((l) => l.manager === 'Dana Wu').comingUp[0].row;
  assert.equal(lineFor(rows, coming)[SENT_COL], 'Not in the email');
  const withComing = buildSpreadsheet(result, { sent: danaSent, settings: settingsFile }).rows;
  assert.equal(lineFor(withComing, coming)[SENT_COL], 'Sent Mon 30 Nov 2026, 10:42');
});

test('the Lists sheet: one line per list, and from the page when each was sent', () => {
  const plain = buildSpreadsheet(fresh()).lists;
  assert.deepEqual(plain, [
    ['List', 'Email address', 'Stuck', 'Coming up', 'Needs a check'],
    ['Dana Wu', 'No email address yet', 12, 5, 2],
    ['Mike Torres', 'No email address yet', 5, 4, 2],
    ['No manager (your own list)', 'No email address yet', 6, 2, 1]
  ]);
  const { lists, xlsx } = buildSpreadsheet(fresh(), { sent: danaSent, settings: settingsFile });
  assert.deepEqual(lists.map((l) => l[5]), ['Sent', 'Mon 30 Nov 2026, 10:42', 'Not marked as sent', 'Not marked as sent']);
  const book = XLSX.read(xlsx, { type: 'array' });
  const back = XLSX.utils.sheet_to_json(book.Sheets.Lists, { header: 1, raw: true, defval: '' });
  assert.deepEqual(back, lists, 'the sheet reads back the same, counts as numbers');
});

test('all lists sent says so on the date line', () => {
  const result = fresh();
  const all = { 'manager:dana wu': danaSent['manager:dana wu'],
    'manager:mike torres': { name: 'Mike Torres', to: '', at: '2026-11-30T10:45' },
    'no-manager': { name: 'No manager', to: '', at: '2026-11-30T10:50' } };
  assert.equal(buildSpreadsheet(result, { sent: all, settings: settingsFile }).rows[0][2], 'All 3 lists marked as sent.');
});

test('looksLikeOwnSpreadsheet: the downloaded file, with or without its top line, saved as CSV', () => {
  const { rows, xlsx } = buildSpreadsheet(fresh(), { sent: danaSent, settings: settingsFile });
  assert.deepEqual(looksLikeOwnSpreadsheet(rows), { countedUpTo: 'Mon 30 Nov 2026' });
  assert.deepEqual(looksLikeOwnSpreadsheet(rows.slice(1)), { countedUpTo: '' }, 'top line deleted in Excel');
  const book = XLSX.read(xlsx, { type: 'array' });
  const csvText = XLSX.utils.sheet_to_csv(book.Sheets['All rows']);
  const { parseCsv } = require('../src/csv.js');
  assert.deepEqual(looksLikeOwnSpreadsheet(parseCsv(csvText)), { countedUpTo: 'Mon 30 Nov 2026' });
});

test('looksLikeOwnSpreadsheet leaves real exports alone, even one with a "Counted" title line', () => {
  const header = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date'];
  assert.equal(looksLikeOwnSpreadsheet([header, ['Ana', 'a@x.com', 'Plumber', 'Dana Wu', 'Hired', '11/30/2026']]), null);
  assert.equal(looksLikeOwnSpreadsheet([['Counted up to Friday'], header]), null);
  assert.equal(looksLikeOwnSpreadsheet([]), null);
  assert.equal(looksLikeOwnSpreadsheet([[]]), null);
});

test('another file for this same date counts as sent, with that file; this file for another date does not', () => {
  const result = fresh();
  const otherFile = { fileName: 'export.csv', readAt: '2026-11-30T09:00', asOf: '2026-11-30', sameFile: false,
    sent: [{ key: 'manager:dana wu', name: 'Dana Wu', to: '', at: '2026-11-30T09:05' }] };
  const otherDate = { fileName: 'export-30-nov.csv', readAt: '2026-11-27T09:00', asOf: '2026-11-27', sameFile: true,
    sent: [{ key: 'manager:mike torres', name: 'Mike Torres', to: '', at: '2026-11-27T09:10' }] };
  const { rows, lists, xlsx } = buildSpreadsheet(result, { sent: {}, earlier: [otherFile, otherDate], settings: settingsFile });
  assert.equal(lineFor(rows, firstStuckRow(result, 'Dana Wu'))[SENT_COL], 'Sent Mon 30 Nov 2026, 09:05, from "export.csv"');
  assert.equal(lineFor(rows, firstStuckRow(result, 'Mike Torres'))[SENT_COL], 'Not sent yet', 'the 27 Nov list is not this list');
  const note = 'A list from this same file, with days counted up to Fri 27 Nov 2026, was marked as sent: Mike Torres (Fri 27 Nov 2026, 09:10). ' +
    'That list had different days and groups, so this record shows only what was marked as sent with days counted up to Mon 30 Nov 2026.';
  assert.deepEqual(rows[0].slice(2), ['0 of 3 lists marked as sent for this file, with days counted up to Mon 30 Nov 2026. 1 more was marked as sent from another file for this same date: see when and from which file.', note]);
  assert.deepEqual(lists.map((l) => l[5]), ['Sent', 'Mon 30 Nov 2026, 09:05, from "export.csv"', 'Not marked as sent', 'Not marked as sent', undefined, undefined]);
  assert.deepEqual(lists.slice(-2), [[], [note]], 'the Lists sheet says it under the table');
  const back = XLSX.utils.sheet_to_json(XLSX.read(xlsx, { type: 'array' }).Sheets.Lists, { header: 1, raw: true, defval: '' });
  assert.equal(back[back.length - 1][0], note);
  assert.equal(buildSpreadsheet(result, { sent: {}, earlier: [otherFile], settings: settingsFile }).lists.length, 4, 'no note, no extra lines');
});

// ---------- the record keeps what went out (QA round 2, R2-1 and R2-10) ----------

const fs = require('fs');
const path = require('path');
const { sendLog } = require('../src/send-log.js');
const { runFile, runSample } = require('../fixtures/run-sample.js');
const ROUND2 = path.join(__dirname, '..', 'docs', 'qa', 'round-2', 'files');
const SAMPLE_BYTES = fs.readFileSync(path.join(__dirname, '..', 'samples', 'discovered-sample.csv'));
const withEmails = (result) => {
  result.lists.forEach((l) => { if (l.manager === 'Dana Wu') l.email = 'dana.wu@acme-homes.test'; if (l.manager === 'Mike Torres') l.email = 'mike.torres@acme-homes.test'; });
  return result;
};
const tickDana = (result, settings, at) => {
  const r = { id: 'f1|2026-11-30', fileName: 'discovered-sample.csv', asOf: '2026-11-30', readAt: '2026-11-30T02:39' };
  const log = sendLog.markSent(sendLog.emptyLog(), r, result.lists.find((l) => l.manager === 'Dana Wu'), at, settings);
  return { log, r, sent: sendLog.sentFor(log, r.id) };
};
const rowOfName = (rows, name) => rows.find((l, i) => i >= 2 && l[COL.name] === name);

test('R2-1 A: a colleague\'s second export: the three new candidates are not marked as sent, and the list says what went out', () => {
  const t = tickDana(withEmails(runSample(settingsFile)), settingsFile, '2026-11-30T02:40');
  const later = { id: 'f2|2026-11-30', fileName: 'second.csv', asOf: '2026-11-30', readAt: '2026-11-30T03:00' };
  const second = withEmails(runFile(fs.readFileSync(path.join(ROUND2, 'second-export-3-new-for-dana.csv')), 'second.csv', settingsFile, '2026-11-30'));
  const { rows, lists } = buildSpreadsheet(second, { sent: {}, earlier: sendLog.earlierRelated(t.log, later), settings: settingsFile });
  ['Yara Bell', 'Xavi Cole', 'Wren Diaz'].forEach((name) => assert.equal(rowOfName(rows, name)[SENT_COL],
    'Not sent: added to the list after it was sent Mon 30 Nov 2026, 02:40, from "discovered-sample.csv"', name));
  assert.equal(rowOfName(rows, 'Kai Lopez')[SENT_COL], 'Sent Mon 30 Nov 2026, 02:40, from "discovered-sample.csv"');
  assert.deepEqual(lists[0], ['List', 'Email address', 'Stuck', 'Coming up', 'Needs a check', 'Sent', 'Sent to', 'What went out', 'Changed since']);
  assert.deepEqual(lists[1], ['Dana Wu', 'dana.wu@acme-homes.test', 15, 5, 2, 'Mon 30 Nov 2026, 02:40, from "discovered-sample.csv"',
    'dana.wu@acme-homes.test', '12 stuck, 5 coming up, 2 need a check', '3 new candidates']);
  assert.match(rows[0][2], /1 of them has changed since it was sent\.$/);
});

test('R2-1 B: settings changed after the tick: who was in the email is still said, and what went out is kept', () => {
  const t = tickDana(withEmails(runSample(settingsFile)), settingsFile, '2026-11-30T03:32');
  const stricter = mergeSettings(settingsFile, {});
  stricter.stages.forEach((s) => { if (s.key === 'new') s.limitDays = 1; if (s.key === 'interviewBooked') s.limitDays = 30; });
  const now = withEmails(runFile(SAMPLE_BYTES, 'discovered-sample.csv', stricter, '2026-11-30'));
  const { rows, lists } = buildSpreadsheet(now, { sent: t.sent, earlier: [], settings: stricter });
  const kai = rowOfName(rows, 'Kai Lopez');
  assert.equal(kai[COL.what], 'Fine for now');
  assert.equal(kai[SENT_COL], 'In the email to Dana Wu sent Mon 30 Nov 2026, 03:32', 'fine now, but it was in the email');
  assert.equal(lists[1][7], '12 stuck, 5 coming up, 2 need a check');
  assert.match(lists[1][8], /no longer on it/);
});

test('R2-1 C: the address changed after the tick: the record keeps the address it went to', () => {
  const t = tickDana(withEmails(runSample(settingsFile)), settingsFile, '2026-11-30T03:38');
  const now = withEmails(runSample(settingsFile));
  now.lists.find((l) => l.manager === 'Dana Wu').email = 'dana.new@acme-homes.test';
  const { lists } = buildSpreadsheet(now, { sent: t.sent, earlier: [], settings: settingsFile });
  assert.deepEqual(lists[1].slice(1), ['dana.new@acme-homes.test', 12, 5, 2, 'Mon 30 Nov 2026, 03:38', 'dana.wu@acme-homes.test',
    '12 stuck, 5 coming up, 2 need a check', 'The email address changed']);
});

test('R2-1: a list sent twice says both times; a list as sent says No change', () => {
  const result = withEmails(runSample(settingsFile));
  const t = tickDana(result, settingsFile, '2026-11-30T03:32');
  const again = sendLog.markSent(t.log, t.r, result.lists.find((l) => l.manager === 'Dana Wu'), '2026-11-30T04:10', settingsFile);
  const { lists } = buildSpreadsheet(result, { sent: sendLog.sentFor(again, t.r.id), earlier: [], settings: settingsFile });
  assert.equal(lists[1][5], 'Mon 30 Nov 2026, 04:10 (also sent Mon 30 Nov 2026, 03:32)');
  assert.equal(lists[1][8], 'No change');
});

test('R2-10: with Coming up left out of the emails, the record leaves its count out too, on the page and the command line', () => {
  const off = mergeSettings(settingsFile, { email: { includeComingUp: false } });
  const result = withEmails(runSample(off));
  const t = tickDana(result, off, '2026-11-30T03:56');
  const { lists } = buildSpreadsheet(result, { sent: t.sent, earlier: [], settings: off });
  assert.deepEqual(lists[0], ['List', 'Email address', 'Stuck', 'Needs a check', 'Sent', 'Sent to', 'What went out', 'Changed since']);
  assert.deepEqual(lists[1].slice(0, 4).concat(lists[1].slice(6)), ['Dana Wu', 'dana.wu@acme-homes.test', 12, 2, '12 stuck, 2 need a check', 'No change']);
  assert.deepEqual(buildSpreadsheet(result, null, off).lists[0], ['List', 'Email address', 'Stuck', 'Needs a check'], 'the command line passes its settings');
  assert.deepEqual(buildSpreadsheet(result).lists[0], ['List', 'Email address', 'Stuck', 'Coming up', 'Needs a check'], 'no settings: as before');
});
