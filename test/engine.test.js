'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { run, checkTotals } = require('../src/engine.js');
const recordsModule = require('../src/records.js');
const { mergeSettings } = require('../src/settings-tools.js');
const messages = require('../src/messages.js').messages;
const defaults = require('../settings.js');

const AS_OF = '2026-11-30';
const HEADER = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date', 'Assessment Score'];
const KNOWN = mergeSettings(defaults, { company: { officeManagerName: 'Nora Diaz', officeManagerEmail: 'office@example.com' }, managers: [
  { name: 'Dana Wu', aliases: ['D. Wu'], email: 'dana.wu@example.com' },
  { name: 'Mike Torres', aliases: [], email: 'mike.torres@example.com' }
] });

let serial = 0;
// One row with a unique person, so rows never match each other by accident.
function row(fields) {
  const f = fields || {};
  serial++;
  const pick = (key, fallback) => (f[key] === undefined ? fallback : f[key]);
  return [pick('name', 'Person ' + serial), pick('email', 'person' + serial + '@example.com'), pick('job', 'Plumber'),
    pick('manager', 'Dana Wu'), pick('status', 'New candidate'), pick('date', '2026-11-29'), pick('score', '')];
}

function runRows(rows, options) {
  const o = options || {};
  return run({ fileName: 'export.csv', table: [o.header || HEADER].concat(rows), asOf: o.asOf || AS_OF,
    settings: o.settings || KNOWN });
}

function rowsOf(records) { return records.map(r => r.row); }
function kinds(result) { return result.notes.map(n => n.kind); }
function listFor(result, manager) { return result.lists.find(l => l.manager === manager); }

// A file with nothing to report: every note kind should be absent.
function cleanRows() {
  return [row(), row({ manager: 'Mike Torres', status: 'Offer Sent', date: '2026-11-20' }),
    row({ status: 'Hired', date: '2026-11-02' })];
}

test('a clean file gives no notes and balanced totals', () => {
  const result = runRows(cleanRows());
  assert.equal(result.fatal, null);
  assert.deepEqual(result.notes, []);
  assert.deepEqual(result.totals, { stuck: 1, comingUp: 1, needsCheck: 0, fine: 0, closed: 1, setAside: 0, blank: 0, balanced: true });
  assert.equal(result.rowsRead, 3);
  assert.equal(result.newestDate, '2026-11-29');
});

test('totals balance with blank rows and set-aside rows', () => {
  const dup = row();
  const rows = [dup, ['', '', '', '', '', '', ''], dup.slice(), [' ', '\t'], row({ date: '' }), []];
  const result = runRows(rows);
  assert.equal(result.rowsRead, 6);
  assert.equal(result.blankLinesSkipped, 3);
  assert.equal(result.totals.blank, 3);
  assert.equal(result.totals.setAside, 1);
  assert.equal(result.totals.needsCheck, 1);
  assert.equal(result.totals.balanced, true);
  const t = result.totals;
  assert.equal(t.stuck + t.comingUp + t.needsCheck + t.fine + t.closed + t.setAside + t.blank, result.rowsRead);
});

test('checkTotals: a missing row, a row with no group, or a row counted twice is caught', () => {
  const placed = [{ row: 2, group: 'stuck' }, { row: 3, group: 'fine' }];
  assert.equal(checkTotals(3, placed, [], [4]).totals.balanced, true);
  assert.equal(checkTotals(4, placed, [], [4]).totals.balanced, false);
  assert.equal(checkTotals(3, [{ row: 2, group: 'stuck' }, { row: 3, group: null }], [], [4]).totals.balanced, false);
  assert.equal(checkTotals(3, placed, [{ row: 3 }], []).totals.balanced, false);
  assert.equal(checkTotals(4, placed, [], [4]).accounted, 3);
});

test('if a step ever lost a row, the totals note appears and nothing balances', () => {
  const original = recordsModule.settleConflicts;
  recordsModule.settleConflicts = function () {
    const settled = original.apply(this, arguments);
    settled.kept = settled.kept.slice(1); // simulate a bug that drops a row
    return settled;
  };
  try {
    const result = runRows(cleanRows());
    assert.equal(result.totals.balanced, false);
    const note = result.notes.find(n => n.kind === 'totalsDontAddUp');
    assert.equal(note.headline, messages.note.totalsDontAddUp(3, 2).headline);
  } finally {
    recordsModule.settleConflicts = original;
  }
});

test('lists: named managers A to Z, then "No manager" last, addressed to the office manager', () => {
  const result = runRows([row({ manager: 'Mike Torres' }), row({ manager: '', job: 'Electrician' }), row({ manager: 'Dana Wu' }),
    row({ manager: '', job: 'Carpenter' })]);
  assert.deepEqual(result.lists.map(l => l.manager), ['Dana Wu', 'Mike Torres', '']);
  const none = result.lists[2];
  assert.equal(none.isNoManager, true);
  assert.equal(none.email, 'office@example.com');
  assert.equal(none.noEmailYet, false);
  assert.deepEqual(none.jobsWithoutManager, ['Carpenter', 'Electrician']);
  assert.equal(listFor(result, 'Dana Wu').email, 'dana.wu@example.com');
});

test('lists: managers match by name or alias, ignoring capitals and spaces', () => {
  const result = runRows([row({ manager: 'dana  wu' }), row({ manager: 'D. Wu' }), row({ manager: 'Dana Wu' })]);
  assert.equal(result.lists.length, 1);
  assert.equal(result.lists[0].manager, 'Dana Wu');
  assert.equal(result.lists[0].counts.comingUp, 3);
});

test('lists: per-job mode sends no-manager rows to the chosen person, the rest to the office manager', () => {
  const settings = mergeSettings(KNOWN, { noManager: { sendTo: 'perJob', perJob: { 'electrician': 'Mike Torres' } } });
  const result = runRows([row({ manager: '', job: 'Electrician' }), row({ manager: '', job: 'Carpenter' }),
    row({ manager: 'Mike Torres' })], { settings });
  const mike = listFor(result, 'Mike Torres');
  assert.deepEqual(rowsOf(mike.comingUp), [2, 4]);
  assert.deepEqual(mike.jobsWithoutManager, ['Electrician']);
  assert.equal(mike.isNoManager, false);
  const none = result.lists.find(l => l.isNoManager);
  assert.deepEqual(rowsOf(none.comingUp), [3]);
  assert.deepEqual(none.jobsWithoutManager, ['Carpenter']);
});

test('lists: a manager the settings do not know still gets a list, flagged no email yet', () => {
  const result = runRows([row({ manager: 'Pat Doe' }), row()]);
  const pat = listFor(result, 'Pat Doe');
  assert.equal(pat.noEmailYet, true);
  assert.equal(pat.email, null);
  assert.deepEqual(result.unknownManagers, ['Pat Doe']);
  assert.equal(listFor(result, 'Dana Wu').noEmailYet, false);
  const unknownSettingEmail = runRows([row()], { settings: defaults });
  assert.deepEqual(unknownSettingEmail.unknownManagers, ['Dana Wu']);
});

test('lists: a manager with nothing to act on still gets a list', () => {
  const result = runRows([row({ manager: 'Mike Torres', status: 'Hired' }), row()]);
  assert.deepEqual(listFor(result, 'Mike Torres').counts, { stuck: 0, comingUp: 0, needsCheck: 0 });
});

test('order: act now by action, longest wait first; coming up by date; needs a check by row; very old last', () => {
  const result = runRows([
    row({ status: 'Offer Sent', date: '2026-11-10' }),            // 2: 20 days
    row({ status: 'Interview Scheduled', date: '2026-11-10' }),   // 3: 20 days, tie with row 2
    row({ status: 'Offer Sent', date: '2026-11-15' }),            // 4: 15 days
    row({ status: 'Interview Scheduled', date: '2026-11-20' }),   // 5: 10 days
    row({ status: 'Assessment Completed', date: '2026-11-25' }),  // 6: 5 days
    row({ status: 'Offer Sent', date: '2026-11-10' }),            // 7: 20 days, after row 2
    row({ status: 'New candidate', date: '2026-11-28' }),         // 8: stuck from 6 Dec
    row({ status: 'Assessment Completed', date: '2026-11-29' }),  // 9: stuck from 2 Dec
    row({ status: 'New candidate', date: '2026-11-28' }),         // 10: stuck from 6 Dec
    row({ date: '' }),                                            // 11: needs a check
    row({ status: 'Phone Screen' }),                              // 12: needs a check
    row({ status: 'Offer Sent', date: '2026-10-10' }),            // 13: 51 days
    row({ status: 'Offer Sent', date: '2026-10-01' })             // 14: 60 days
  ]);
  const dana = listFor(result, 'Dana Wu');
  assert.deepEqual(dana.actNow.map(a => [a.action, rowsOf(a.records)]), [
    ['Follow up on the offer', [2, 7, 4]],
    ['Record the interview result: offer or reject', [3, 5]],
    ['Call to set up an interview', [6]]
  ]);
  assert.deepEqual(rowsOf(dana.comingUp), [9, 8, 10]);
  assert.deepEqual(rowsOf(dana.needsCheck), [11, 12]);
  assert.deepEqual(rowsOf(dana.veryOld), [14, 13]);
  assert.deepEqual(dana.counts, { stuck: 8, comingUp: 3, needsCheck: 2 });
});

const NOTE_CASES = [
  ['noManager', () => [row({ manager: '', job: 'Electrician' })]],
  ['missingDates', () => [row({ date: '' })]],
  ['unreadableDates', () => [row({ date: 'soon' })]],
  // No date in the clean rows can only be month first, so the file plainly reads day first.
  ['dayFirstDates', () => [row({ date: '25/11/2026' })], ['dateOrder']],
  ['futureDates', () => [row({ date: '2026-12-03' })]],
  ['scoreButNotDone', () => [row({ status: 'Send Assessment', score: '72' })]],
  ['conflicts', () => [row({ name: 'Ana', email: 'ana@example.com' }), row({ name: 'Ana', email: 'ana@example.com', status: 'Offer Sent' })]],
  ['exactCopy', () => { const r = row(); return [r, r.slice()]; }],
  ['exactCopies', () => { const r = row(); return [r, r.slice(), r.slice(), r.slice(), r.slice()]; }],
  ['alsoApplied', () => [row({ email: 'bo@example.com', name: 'Bo' }), row({ email: 'bo@example.com', name: 'Bo', job: 'Electrician' })]],
  // Two names on one email are two people, so nobody "also applied".
  ['sameEmailDifferentNames', () => [row({ email: 'fam@example.com', name: 'Sam' }), row({ email: 'fam@example.com', name: 'Alex', job: 'Electrician' })]],
  ['noEmail', () => [row({ email: '' })]],
  ['bothKept', () => [row({ email: '', name: 'Jo Ames' }), row({ email: '', name: 'Jo Ames', status: 'Offer Sent' })], ['noEmail']],
  ['managerMeansNobody', () => [row({ manager: 'N/A', job: 'Electrician' })], ['noManager']],
  ['noNameOrEmailRow', () => [row({ name: '', email: '' })]],
  ['unknownStatus', () => [row({ status: 'Phone Screen' })]],
  ['noStatus', () => [row({ status: '' })]],
  ['unknownManager', () => [row({ manager: 'Pat Doe' })]],
  ['blankLines', () => [['', '', '', '', '', '', '']]],
  ['veryOld', () => [row({ status: 'Offer Sent', date: '2026-10-01' })]]
];

NOTE_CASES.forEach(function ([kind, extraRows, alsoExpected]) {
  test('note "' + kind + '" appears only when its case is present', () => {
    const result = runRows(cleanRows().concat(extraRows()));
    assert.deepEqual(kinds(result).sort(), [kind].concat(alsoExpected || []).sort());
    const note = result.notes.find(n => n.kind === kind);
    assert.ok(note.headline && typeof note.text === 'string');
    assert.equal(result.totals.balanced, true);
  });
});

test('note wording: dates, rows and names come from messages.js as decided', () => {
  const result = runRows(cleanRows().concat([row({ date: '2026-12-03' }),
    row({ email: 'fam@example.com', name: 'Sam' }), row({ email: 'fam@example.com', name: 'Alex', job: 'Electrician' }),
    row({ manager: '', job: 'Plumber' }), row({ manager: '', job: 'Electrician' })]));
  const byKind = Object.fromEntries(result.notes.map(n => [n.kind, n]));
  assert.equal(byKind.futureDates.headline, '1 status date is after Mon 30 Nov.');
  assert.deepEqual(byKind.futureDates.rows, [5]);
  assert.equal(byKind.sameEmailDifferentNames.headline, 'One email address has different names: Sam and Alex.');
  assert.equal(byKind.noManager.headline, '2 Electrician and Plumber candidates have no hiring manager.');
});

test('note "ignoredColumns" lists the columns the tool does not use', () => {
  const header = HEADER.concat(['Source']);
  const result = runRows(cleanRows().map(r => r.concat(['Indeed'])), { header });
  assert.deepEqual(kinds(result), ['ignoredColumns']);
  assert.deepEqual(result.columns.ignored, ['Source']);
});

test('note "oldFile": shown when the newest date is more than 3 days before the "as of" date', () => {
  const old = runRows([row({ date: '2026-11-26' }), row({ date: '2026-12-25' })]);
  assert.equal(old.newestDate, '2026-11-26'); // dates after "as of" are left out
  const note = old.notes.find(n => n.kind === 'oldFile');
  assert.equal(note.headline, 'This file may be an old export.');
  assert.equal(note.text, 'Its latest status change is Thu 26 Nov, 4 days before Mon 30 Nov. If you exported it on an earlier day, change the date to that day, so the days are counted right.');
  const recent = runRows([row({ date: '2026-11-27' })]);
  assert.equal(recent.notes.find(n => n.kind === 'oldFile'), undefined);
});

test('closed rows with a bad date stay closed and are left out of the date notes', () => {
  const result = runRows(cleanRows().concat([row({ status: 'Hired', date: '' }), row({ status: 'Rejected', date: '2026-12-25' })]));
  assert.deepEqual(kinds(result), []);
  assert.equal(result.totals.closed, 3);
});

test('unknown statuses are listed once each, with their rows', () => {
  const result = runRows([row({ status: 'Phone Screen' }), row(), row({ status: 'phone  screen' }), row({ status: 'Background Check' })]);
  assert.deepEqual(result.unknownStatuses, [{ status: 'Phone Screen', rows: [2, 4] }, { status: 'Background Check', rows: [5] }]);
  assert.equal(kinds(result).filter(k => k === 'unknownStatus').length, 2);
});

test('fatal: column names but no candidates', () => {
  const result = run({ fileName: 'export.csv', table: [HEADER], asOf: AS_OF, settings: KNOWN });
  assert.deepEqual(result.fatal, messages.fatal.headersOnly('export.csv'));
  assert.deepEqual(result.records, []);
  assert.deepEqual(result.lists, []);
  assert.deepEqual(result.notes, []);
  assert.equal(result.totals.balanced, false);
  const blanks = run({ fileName: 'export.csv', table: [HEADER, ['', ''], []], asOf: AS_OF, settings: KNOWN });
  assert.deepEqual(blanks.fatal, messages.fatal.headersOnly('export.csv'));
  assert.equal(blanks.rowsRead, 2);
});

test('fatal: column problems come from mapColumns, and are checked before "no candidates"', () => {
  const noStatus = HEADER.filter(h => h !== 'Status');
  const result = run({ fileName: 'x.csv', table: [noStatus], asOf: AS_OF, settings: KNOWN });
  assert.equal(result.fatal.problem, messages.fatal.noStatusColumn([], []).problem);
  assert.deepEqual(result.fatal.columnsFound, noStatus);
  const noName = run({ fileName: 'x.csv', table: [['Status', 'Job Title'], ['Hired', 'Plumber']], asOf: AS_OF, settings: KNOWN });
  assert.equal(noName.fatal.problem, messages.fatal.noNameOrEmail([], []).problem);
  assert.equal(noName.totals.balanced, false);
});

test('fatal: an empty table', () => {
  const result = run({ fileName: 'x.csv', table: [], asOf: AS_OF, settings: KNOWN });
  assert.deepEqual(result.fatal, messages.fatal.empty('x.csv'));
});

function quietly(fn) {
  const original = console.error;
  const logged = [];
  console.error = function () { logged.push(Array.from(arguments)); };
  try { return { value: fn(), logged }; } finally { console.error = original; }
}

test('an unexpected error becomes the plain "something went wrong" problem, details to the console', () => {
  const broken = mergeSettings(KNOWN, {});
  Object.defineProperty(broken, 'statuses', { get() { throw new Error('boom'); } });
  const { value, logged } = quietly(() => runRows([row()], { settings: broken }));
  assert.deepEqual(value.fatal, messages.fatal.unexpected('export.csv'));
  assert.equal(value.totals.balanced, false);
  assert.equal(logged.length, 1);
});

test('a row the tool fails on goes to needs a check and is still counted', () => {
  const broken = mergeSettings(KNOWN, {});
  const offer = broken.stages.find(s => s.key === 'offerOut');
  Object.defineProperty(offer, 'limitDays', { get() { throw new Error('boom'); } });
  const { value, logged } = quietly(() => runRows([row({ status: 'Offer Sent' }), row()], { settings: broken }));
  const failed = value.records.find(r => r.row === 2);
  assert.equal(failed.group, 'needsCheck');
  assert.equal(failed.checkReason, "the tool couldn't read this row");
  assert.equal(value.totals.balanced, true);
  assert.equal(logged.length, 1);
});

// An early warning for the engine alone; the promise (10 seconds, start to finish)
// is in perf.test.js. Alone this takes about 2 seconds; 5 leaves room for the
// rest of the suite running at the same time on a laptop.
test('speed: 100,000 rows in under 5 seconds', () => {
  const statuses = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested',
    'Interview Scheduled', 'Offer Sent', 'Hired', 'Rejected', 'Phone Screen'];
  const managers = ['Dana Wu', 'Mike Torres', '', 'Pat Doe'];
  const table = [HEADER];
  for (let i = 0; i < 100000; i++) {
    const day = 1 + (i % 30);
    const person = i % 97 === 0 ? i - 1 : i; // some people with two records
    table.push(['Person ' + person, 'p' + person + '@example.com', ['Plumber', 'Electrician'][i % 2],
      managers[i % 4], statuses[i % 9], '2026-11-' + String(day).padStart(2, '0'), i % 3 ? '' : '80']);
  }
  table.push(table[5].slice());
  const started = process.hrtime.bigint();
  const result = run({ fileName: 'big.csv', table, asOf: AS_OF, settings: KNOWN });
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assert.equal(result.fatal, null);
  assert.equal(result.rowsRead, 100001);
  assert.equal(result.totals.balanced, true);
  assert.ok(ms < 5000, 'took ' + Math.round(ms) + ' ms');
});

test('a workbook with the export on another sheet names that sheet; with a note on it, the usual message (QA-24)', () => {
  const HEAD = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date'];
  const firstSheet = [['This workbook was exported from Discovered.']];
  const withExport = run({ fileName: 'book.xlsx', table: firstSheet, asOf: AS_OF, settings: KNOWN,
    otherSheets: [{ name: 'Notes', top: [['Read me']] }, { name: 'Candidates', top: [['Export'], HEAD] }] });
  assert.deepEqual(withExport.fatal, messages.fatal.candidatesOnOtherSheet('Candidates'));
  const without = run({ fileName: 'book.xlsx', table: firstSheet, asOf: AS_OF, settings: KNOWN, otherSheets: [{ name: 'Notes', top: [['Read me']] }] });
  assert.equal(without.fatal.problem, 'The file has no Status column');
});
