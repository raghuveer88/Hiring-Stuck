'use strict';

const columns = require('../src/columns.js');
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  readRows, setAsideExactCopies, flagSharedEmails, settleConflicts, linkApplications
} = require('../src/records.js');
const { buildRulebook, judgeStage } = require('../src/classify.js');
const { mergeSettings } = require('../src/settings-tools.js');
const defaults = require('../settings.js');

const AS_OF = '2026-11-30';
const HEADER = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date', 'Assessment Score'];

// Runs the record steps in the order engine.js runs them.
function sortOut(rows, settings) {
  const s = settings || defaults;
  const table = [HEADER].concat(rows);
  const found = columns.mapColumns(HEADER, s).found;
  const read = readRows(table, found, s);
  const book = buildRulebook(s);
  read.entries.forEach(e => judgeStage(e, book));
  const copies = setAsideExactCopies(read.entries);
  const shared = flagSharedEmails(copies.kept);
  const closedStages = Object.fromEntries(s.stages.filter(st => st.closed).map(st => [st.key, true]));
  const conflicts = settleConflicts(copies.kept, { keep: s.matching.conflictKeep, stageRank: book.stageRank, closedStages, asOf: AS_OF });
  const people = linkApplications(conflicts.kept, s.matching.showAlsoApplied);
  return {
    read, shared, people, pairs: conflicts.pairs, bothKept: conflicts.bothKept,
    kept: conflicts.kept.map(e => e.record),
    setAside: copies.setAside.concat(conflicts.setAside).sort((a, b) => a.row - b.row),
    byRow: Object.fromEntries(conflicts.kept.map(e => [e.row, e.record]))
  };
}

const ANA = ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''];

test('readRows keeps display text cleaned but not lowercased, and lists blank rows', () => {
  const read = readRows([HEADER, ['  Ana   Kim ', ' Ana@Example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '20 Nov 2026', '85%'],
    ['', ' ', '', '', '', '', ''], ['Ben Lee']], { name: 0, email: 1, job: 2, manager: 3, status: 4, statusDate: 5, score: 6 }, defaults);
  assert.deepEqual(read.blankRows, [3]);
  assert.equal(read.entries.length, 2);
  const ana = read.entries[0].record;
  assert.equal(ana.row, 2);
  assert.equal(ana.name, 'Ana Kim');
  assert.equal(ana.email, 'Ana@Example.com');
  assert.equal(ana.statusDate, '2026-11-20');
  assert.equal(ana.score, 85);
  assert.equal(ana.phone, '');
  const ben = read.entries[1];
  assert.equal(ben.row, 4);
  assert.equal(ben.record.status, '');
  assert.equal(ben.dateProblem, 'missing');
});

test('exact copies: the first row is kept, the copy is set aside and reported', () => {
  const r = sortOut([ANA, ANA.slice()]);
  assert.deepEqual(r.kept.map(k => k.row), [2]);
  assert.deepEqual(r.setAside, [{ row: 3, reason: 'exact-copy', keptRow: 2, name: 'Ana Kim', job: 'Plumber',
    status: 'Offer Sent', statusDateText: '2026-11-20', email: 'ana@example.com', phone: '', manager: 'Dana Wu', score: null }]);
  assert.ok(r.byRow[2].flags.includes('has-exact-copy'));
});

test('exact copies: copies that differ only in spaces, capitals or email capitals still match', () => {
  const r = sortOut([ANA, ['Ana  Kim ', ' ANA@example.COM', 'plumber', 'Dana Wu', 'offer sent', '2026-11-20', '']]);
  assert.equal(r.setAside.length, 1);
  assert.equal(r.setAside[0].reason, 'exact-copy');
});

test('exact copies: a short row equals the same row with empty cells at the end', () => {
  const short = ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20'];
  const r = sortOut([ANA, short]);
  assert.equal(r.setAside[0].reason, 'exact-copy');
});

test('exact copies: every cell counts, so a different score is not a copy', () => {
  const r = sortOut([ANA, ANA.slice(0, 6).concat(['85'])]);
  assert.equal(r.setAside.length, 1);
  assert.equal(r.setAside[0].reason, 'older-record'); // a conflict instead, settled on the later row
});

const NEWER = mergeSettings(defaults, { matching: { conflictKeep: 'newer' } });
const TARA = [
  ['Tara Reyes', 'tara@example.com', 'HVAC Technician', 'Mike Torres', 'New candidate', '30 Nov 2026', ''],
  ['Tara Reyes', 'tara@example.com', 'HVAC Technician', 'Mike Torres', 'Offer Sent', '24 Nov 2026', '']
];

test('conflicts: the record further along wins, even when it is older (DEFINITION decision 11)', () => {
  assert.equal(defaults.matching.conflictKeep, 'furtherAlong');
  const r = sortOut(TARA);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.deepEqual(r.setAside.map(s => [s.row, s.reason, s.keptRow, s.keptBy]), [[2, 'older-record', 3, 'further']]);
  assert.deepEqual(r.byRow[3].flags, ['kept-further-record']);
  assert.deepEqual(r.pairs, [{ name: 'Tara Reyes', job: 'HVAC Technician', rows: [3, 2], keptBy: 'further' }]);
});

test('conflicts: with the "newer" setting, the newer status date wins', () => {
  const r = sortOut(TARA, NEWER);
  assert.deepEqual(r.kept.map(k => k.row), [2]);
  assert.deepEqual(r.setAside.map(s => [s.row, s.reason, s.keptRow, s.keptBy]), [[3, 'older-record', 2, 'newer']]);
  assert.deepEqual(r.byRow[2].flags, ['kept-newer-record']);
  assert.deepEqual(r.pairs, [{ name: 'Tara Reyes', job: 'HVAC Technician', rows: [2, 3], keptBy: 'newer' }]);
});

test('conflicts: on the same date, the record further along wins, with either setting', () => {
  const r = sortOut([
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Interview Scheduled', '2026-11-20', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [2]);
  assert.deepEqual(r.byRow[2].flags, ['kept-further-record']);
  assert.deepEqual(sortOut([
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Interview Scheduled', '2026-11-20', '']
  ], NEWER).kept.map(k => k.row), [2]);
});

test('conflicts: at the same stage, the newer status date wins', () => {
  const r = sortOut([
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-10', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Made', '2026-11-20', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.equal(r.setAside[0].keptBy, 'newer');
});

test('conflicts: on the same date and stage, the later row wins', () => {
  const r = sortOut([ANA.slice(0, 6).concat(['70']), ANA.slice(0, 6).concat(['85'])]);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.equal(r.setAside[0].keptRow, 3);
  assert.deepEqual(r.byRow[3].flags, ['kept-later-row']);
  assert.equal(r.pairs[0].keptBy, 'row');
});

test('conflicts: the "newer" setting puts the date before the stage', () => {
  const rows = [
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-10', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-20', '']
  ];
  const r = sortOut(rows);
  assert.deepEqual(r.kept.map(k => k.row), [2]);
  assert.deepEqual(r.byRow[2].flags, ['kept-further-record']);
  assert.deepEqual(sortOut(rows, NEWER).kept.map(k => k.row), [3]);
});

test('conflicts: when one record has no usable date, both are kept, flagged and reported', () => {
  ['', 'sometime', '25/11/2026', '2026-12-04'].forEach(function (badDate) {
    const r = sortOut([ANA, ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Interview Scheduled', badDate, '']]);
    assert.deepEqual(r.kept.map(k => k.row), [2, 3], JSON.stringify(badDate));
    assert.deepEqual(r.setAside, []);
    assert.deepEqual(r.pairs, []);
    assert.deepEqual(r.bothKept, [{ name: 'Ana Kim', job: 'Plumber', rows: [2, 3], why: 'noDate', closed: [] }]);
    assert.ok(r.byRow[2].flags.includes('kept-both-records') && r.byRow[3].flags.includes('kept-both-records'));
  });
});

test('conflicts: equal dates with an unknown status are both kept, and reported', () => {
  const r = sortOut([ANA, ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Phone Screen', '2026-11-20', '']]);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3]);
  assert.deepEqual(r.setAside, []);
  assert.deepEqual(r.bothKept, [{ name: 'Ana Kim', job: 'Plumber', rows: [2, 3], why: 'unknownStatus', closed: [] }]);
});

test('conflicts: three records, two settled and one with no date: the one left over is reported with the kept one', () => {
  const r = sortOut([
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-10', ''],
    ANA,
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Interview Scheduled', '', '']
  ]);
  assert.deepEqual(r.setAside.map(s => [s.row, s.keptRow]), [[2, 3]]);
  assert.deepEqual(r.bothKept, [{ name: 'Ana Kim', job: 'Plumber', rows: [3, 4], why: 'noDate', closed: [] }]);
});

// QA-1: Omar was rejected in September and applied again in November.
const OMAR = [
  ['Omar Haddad', 'omar@example.com', 'Plumber', 'Mike Torres', 'Rejected', '2026-09-15', ''],
  ['Omar Haddad', 'omar@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-20', '']
];

test('conflicts: a Hired or Rejected record older than an open one loses: the candidate applied again', () => {
  const r = sortOut(OMAR);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.deepEqual(r.setAside.map(s => [s.row, s.keptRow, s.keptBy]), [[2, 3, 'reapplied']]);
  assert.deepEqual(r.byRow[3].flags, ['kept-reapplied']);
  assert.deepEqual(r.pairs, [{ name: 'Omar Haddad', job: 'Plumber', rows: [3, 2], keptBy: 'reapplied' }]);
  const hired = sortOut([
    ['Lucy Park', 'lucy@example.com', 'Plumber', 'Mike Torres', 'Interview Requested', '2026-11-25', ''],
    ['Lucy Park', 'lucy@example.com', 'Plumber', 'Mike Torres', 'Hired', '2026-06-01', '']
  ]);
  assert.deepEqual(hired.kept.map(k => k.row), [2], 'row order does not matter');
  assert.equal(hired.setAside[0].keptBy, 'reapplied');
});

test('conflicts: a closed record that is newer still wins: the application ended after that status', () => {
  const r = sortOut([
    ['Omar Haddad', 'omar@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-02', ''],
    ['Omar Haddad', 'omar@example.com', 'Plumber', 'Mike Torres', 'Rejected', '2026-11-20', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.equal(r.setAside[0].keptBy, 'further');
  const sameDay = sortOut([OMAR[0].slice(0, 5).concat(['2026-11-20', '']), OMAR[1]]);
  assert.deepEqual(sameDay.kept.map(k => k.row), [2], 'on the same day the closed record is further along');
});

test('conflicts: with the "newer" setting, a re-application wins by its date', () => {
  const r = sortOut(OMAR, NEWER);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.equal(r.setAside[0].keptBy, 'newer');
});

test('conflicts: with an unknown status the stage can\'t be compared, so both are kept', () => {
  const rows = [ANA, ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Phone Screen', '2026-11-10', '']];
  const r = sortOut(rows);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3]);
  assert.deepEqual(r.setAside, []);
  // With the "newer" setting the date decides first, so the unknown status loses on date like any other.
  assert.deepEqual(sortOut(rows, NEWER).kept.map(k => k.row), [2]);
});

test('conflicts: three records for one job keep only the one furthest along', () => {
  const r = sortOut([
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-01', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'Send Assessment', '2026-11-05', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [3]);
  assert.deepEqual(r.setAside.map(s => [s.row, s.keptRow]), [[2, 3], [4, 3]]);
  assert.deepEqual(r.pairs, [{ name: 'Ana Kim', job: 'Plumber', rows: [3, 2, 4], keptBy: 'further' }]);
});

test('two jobs: both kept, each listing the other under "also applied for"', () => {
  const r = sortOut([
    ['Lena Lee', 'lena@example.com', 'HVAC Technician', 'Mike Torres', 'Interview Requested', '', '64'],
    ['Lena Lee', 'lena@example.com', 'Electrician', '', 'Interview Scheduled', '2026-11-20', ''],
    ['Lena Lee', 'LENA@example.com', 'Plumber', 'Mike Torres', 'Interview Requested', '2026-11-15', '']
  ]);
  assert.equal(r.kept.length, 3);
  assert.deepEqual(r.byRow[2].alsoApplied, ['Electrician', 'Plumber']);
  assert.deepEqual(r.byRow[3].alsoApplied, ['HVAC Technician', 'Plumber']);
  assert.deepEqual(r.byRow[4].alsoApplied, ['HVAC Technician', 'Electrician']);
  assert.equal(r.people, 1);
});

test('two jobs: "also applied for" lists only kept applications', () => {
  // Rosa's Plumber record at an earlier stage is set aside; the HVAC one lists Plumber once.
  const r = sortOut([
    ['Rosa Lopez', 'rosa@example.com', 'Plumber', 'Mike Torres', 'Interview Scheduled', '2026-11-17', '85'],
    ['Rosa Lopez', 'rosa@example.com', 'HVAC Technician', 'Mike Torres', 'Assessment Completed', '12 Nov 2026', ''],
    ['Rosa Lopez', 'rosa@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-28', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3]);
  assert.deepEqual(r.byRow[2].alsoApplied, ['HVAC Technician']);
  assert.deepEqual(r.byRow[3].alsoApplied, ['Plumber']);
});

test('two jobs: the setting can turn "also applied for" off', () => {
  const settings = mergeSettings(defaults, { matching: { showAlsoApplied: false } });
  const r = sortOut([ANA, ['Ana Kim', 'ana@example.com', 'Electrician', '', 'Offer Sent', '2026-11-20', '']], settings);
  assert.deepEqual(r.byRow[2].alsoApplied, []);
  assert.equal(r.people, 0);
});

test('no email: the same name and job are both kept and reported, as they may be two people', () => {
  const r = sortOut([
    ['Ben Kim', '', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-10', ''],
    ['ben  kim', '', 'plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''],
    ['Ben Kim', '', 'Electrician', 'Dana Wu', 'Offer Sent', '2026-11-20', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3, 4]);
  assert.deepEqual(r.setAside, []);
  assert.deepEqual(r.bothKept, [{ name: 'Ben Kim', job: 'Plumber', rows: [2, 3], why: 'noEmail', closed: [] }]);
  assert.deepEqual(r.byRow[2].flags, ['no-email', 'kept-both-records']);
  assert.deepEqual(r.byRow[4].flags, ['no-email']);
  assert.deepEqual(r.byRow[4].alsoApplied, []); // no email: other jobs can't be linked
  // An exact copy is still set aside.
  const copy = sortOut([['Ben Kim', '', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-10', ''], ['Ben Kim', '', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-10', '']]);
  assert.deepEqual(copy.setAside.map(s => [s.row, s.reason]), [[3, 'exact-copy']]);
});

test('no email: never merged with a row that has an email, even with the same name and job', () => {
  const r = sortOut([ANA, ['Ana Kim', '', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-25', '']]);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3]);
  assert.deepEqual(r.setAside, []);
  assert.deepEqual(r.byRow[2].flags, []);
  assert.deepEqual(r.byRow[3].flags, ['no-email']);
});

test('the same email with different names: different people, flagged, names in row order (DEFINITION decision 11)', () => {
  const r = sortOut([
    ['Sam Lee', 'family@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''],
    ['Alex Lee', 'Family@example.com', 'Electrician', '', 'New candidate', '2026-11-25', ''],
    ['sam lee', 'family@example.com', 'HVAC Technician', 'Mike Torres', 'New candidate', '2026-11-25', '']
  ]);
  assert.equal(r.kept.length, 3);
  r.kept.forEach(k => assert.ok(k.flags.includes('same-email-different-names'), 'row ' + k.row));
  assert.deepEqual(r.shared, [{ email: 'family@example.com', names: ['Sam Lee', 'Alex Lee'], rows: [2, 3, 4] }]);
  // Sam's two jobs are linked; Alex is someone else.
  assert.deepEqual(r.byRow[2].alsoApplied, ['HVAC Technician']);
  assert.deepEqual(r.byRow[3].alsoApplied, []);
});

test('the same email with different names on one job: both are kept, never one set aside (QA-4)', () => {
  const r = sortOut([
    ['Maria Garcia', 'garcia.family@example.com', 'Plumber', 'Mike Torres', 'Offer Sent', '2026-11-20', ''],
    ['Luis Garcia', 'garcia.family@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-25', '']
  ]);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3]);
  assert.deepEqual(r.setAside, []);
  assert.deepEqual(r.bothKept, []);
  assert.deepEqual(r.shared[0].names, ['Maria Garcia', 'Luis Garcia']); // still reported
});

test('no name and no email: kept, never matched with anything', () => {
  const nobody = ['', '', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''];
  const r = sortOut([nobody, ['', '', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-25', '']]);
  assert.deepEqual(r.kept.map(k => k.row), [2, 3]);
  assert.deepEqual(r.byRow[2].flags, []); // classify adds "no-name-or-email"
});

test('no name and no email: an exact copy is still set aside', () => {
  const nobody = ['', '', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-20', ''];
  const r = sortOut([nobody, nobody.slice()]);
  assert.deepEqual(r.setAside.map(s => s.reason), ['exact-copy']);
});

test('every row read ends up kept, set aside or blank', () => {
  const rows = [ANA, ANA.slice(), ['', '', '', '', '', '', ''],
    ['Ana Kim', 'ana@example.com', 'Plumber', 'Dana Wu', 'New candidate', '2026-11-25', '']];
  const r = sortOut(rows);
  assert.equal(r.kept.length + r.setAside.length + r.read.blankRows.length, rows.length);
});
