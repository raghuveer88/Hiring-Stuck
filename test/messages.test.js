'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { messages } = require('../src/messages.js');

const { note, fatal, checkReason, listRows, joinAnd, count } = messages;

test('helpers: rows, lists and counts read naturally', () => {
  assert.equal(listRows([46, 3, 20]), 'Rows 3, 20 and 46');
  assert.equal(listRows([7]), 'Row 7');
  assert.equal(joinAnd(['a', 'b', 'c']), 'a, b and c');
  assert.equal(joinAnd(['a']), 'a');
  assert.equal(count(1, 'candidate'), '1 candidate');
  assert.equal(count(2, 'person', 'people'), '2 people');
});

// The sample's "Things to know", word for word from docs/mockups/png/03-check.png.
test('notes match the Check screen mockup for the sample', () => {
  const noManager = note.noManager(['Electrician'], 10, { stuck: 6, comingUp: 2, needsCheck: 1 });
  assert.equal(noManager.headline, '10 Electrician candidates have no hiring manager.');
  assert.equal(noManager.text, '9 of them are on your own list: 6 stuck, 2 coming up, 1 needing a check; the other 1 is closed or not stuck yet. Assign a manager to the Electrician job in Discovered.');
  assert.equal(note.noManager(['Electrician'], 10, { stuck: 9, comingUp: 0, needsCheck: 1 }).text,
    'All 10 are on your own list: 9 stuck, 1 needing a check. Assign a manager to the Electrician job in Discovered.');
  assert.equal(note.noManager(['Plumber'], 2, { stuck: 1, comingUp: 1, needsCheck: 0 }).text.slice(0, 42), 'Both are on your own list: 1 stuck, 1 comi');

  const missing = note.missingDates([46, 3, 4, 20, 45]);
  assert.equal(missing.headline, '5 candidates have no status date.');
  assert.equal(missing.text, 'They\'re under "Needs a check" on their manager\'s list. Rows 3, 4, 20, 45 and 46.');

  const score = note.scoreButNotDone([9, 16, 40, 44, 46], 8, 'Send Assessment');
  assert.equal(score.headline, '5 of the 8 candidates in Send Assessment already have a score.');
  assert.equal(score.text, 'They were treated as finished assessments, and the manager is asked to update the status in Discovered. Rows 9, 16, 40, 44 and 46.');

  const conflicts = note.conflicts([
    { name: 'Tara Reyes', job: 'HVAC Technician', rows: [24, 25], keptBy: 'newer' },
    { name: 'Rosa Lopez', job: 'Plumber', rows: [48, 6], keptBy: 'newer' }]);
  assert.equal(conflicts.headline, 'Two candidates have two different records for the same job.');
  assert.equal(conflicts.text, 'The newer record was kept for each: Tara Reyes, HVAC Technician (rows 24 and 25) and Rosa Lopez, Plumber (rows 6 and 48). Please check them in Discovered.');

  const copy = note.exactCopy(47, 5, 'Hana Lee', 'HVAC Technician');
  assert.equal(copy.headline + ' ' + copy.text, 'Row 47 is an exact copy of row 5 (Hana Lee, HVAC Technician). It was counted once.');

  assert.equal(note.alsoApplied(5).headline, '5 people applied for more than one job.');
});

test('the conflicts note says what decided each pair, so it is always true', () => {
  const pair = (keptBy) => [{ name: 'Tara Reyes', job: 'HVAC Technician', rows: [24, 25], keptBy }];
  assert.match(note.conflicts(pair('newer')).text, /^The newer record was kept for it: /);
  assert.match(note.conflicts(pair('further')).text, /^The record further along was kept for it: /);
  assert.match(note.conflicts(pair('row')).text, /^The later row was kept for it, because the date and stage are the same: /);
  assert.equal(note.conflicts(pair('newer')).headline, 'One candidate has two different records for the same job.');
  const mixed = note.conflicts([
    { name: 'Finn Gray', job: 'Plumber', rows: [3, 2], keptBy: 'newer' },
    { name: 'Gwen Hale', job: 'Plumber', rows: [4, 5], keptBy: 'further' }]);
  assert.equal(mixed.text, 'One record was kept for each: Finn Gray, Plumber (rows 2 and 3: the newer record) and ' +
    'Gwen Hale, Plumber (rows 4 and 5: the record further along). Please check them in Discovered.');
});

test('the no-manager note still reads well when no job title is given', () => {
  const n = note.noManager([], 2, { stuck: 1, comingUp: 0, needsCheck: 1 });
  assert.equal(n.headline, '2 candidates have no hiring manager.');
  assert.match(n.text, /Assign them a hiring manager in Discovered\.$/);
  assert.doesNotMatch(n.headline + n.text, /  |the job/);
});

test('needs-check reasons are short and lowercase, ready to show mid-line', () => {
  const reasons = [
    checkReason.noNameOrEmail(), checkReason.noStatus(), checkReason.unknownStatus('Background Check'),
    checkReason.dateMissing(), checkReason.dateUnreadable('N/A'), checkReason.dateDayFirst('25/11/2026'), checkReason.dateMonthFirst('11/25/2026'),
    checkReason.dateInFuture('Mon 30 Nov'), checkReason.rowUnreadable()
  ];
  reasons.forEach(reason => {
    assert.equal(typeof reason, 'string');
    assert.match(reason, /^[a-z]/, 'starts in lowercase: ' + reason);
    assert.ok(reason.length < 60, 'short enough for one line: ' + reason);
  });
  assert.equal(checkReason.dateMissing(), 'status date missing');   // the mockup's wording
  // It also goes in the managers' emails, so no word of the tool's own ("new status") is used.
  assert.equal(checkReason.unknownStatus('Background Check'), 'status not recognized');
});

test('every fatal problem says what happened and what to do, in plain words', () => {
  const problems = [
    fatal.notSpreadsheet('a.pdf'), fatal.unreadable('a.xlsx'), fatal.empty('a.csv'),
    fatal.headersOnly('a.csv'), fatal.noStatusColumn(['Name'], ['Status']),
    fatal.noNameOrEmail(['Status'], ['Name', 'Email']), fatal.unexpected('a.csv')
  ];
  problems.forEach(p => {
    assert.ok(p.problem && p.detail, 'has a problem and a detail');
    assert.ok(Array.isArray(p.whatToDo) && p.whatToDo.length > 0, 'says what to do');
    assert.doesNotMatch(JSON.stringify(p), /undefined|null|Error|stack|exception/i);
  });
  assert.match(fatal.unexpected('export.csv').detail, /"export\.csv"/);
});

test('notes never show internal words or empty values', () => {
  const samples = [
    note.unknownStatus('Background Check', [12]), note.noStatus([4]), note.unknownManager(['Dana Wu']),
    note.ignoredColumns(['Recruiter Notes']), note.blankLines(2), note.oldFile('Thu 26 Nov', 'Mon 30 Nov', 4),
    note.veryOld(1, 45), note.totalsDontAddUp(47, 46), note.dayFirstDates([5]), note.futureDates([5], 'Mon 30 Nov'),
    note.unreadableDates([5]), note.noEmail([5]), note.noNameOrEmailRow([5]),
    note.sameEmailDifferentNames('kai@example.com', ['Kai Lopez', 'Kay Lopez'], [2, 9]), note.exactCopies(4)
  ];
  samples.forEach(n => {
    assert.ok(n.headline && n.text);
    assert.doesNotMatch(n.headline + ' ' + n.text, /undefined|null|NaN|\bflag\b|status-|date-/);
  });
});

test('the No manager email names the jobs, A to Z, in plain words', () => {
  assert.equal(messages.noManagerEmailIntro(['Electrician']),
    'The Electrician job has no hiring manager in Discovered, so these candidates come to you. Please assign one.');
  assert.equal(messages.noManagerEmailIntro(['Plumber', 'Electrician']),
    'The Electrician and Plumber jobs have no hiring manager in Discovered, so these candidates come to you. Please assign them one.');
});

test('page problems are plain sentences that say what she can do', () => {
  const ui = messages.ui;
  const all = [ui.storageUnavailable(), ui.storageFailed(), ui.storageUnreadable(), ui.emailLooksWrong('dana@'), ui.backupUnreadable('notes.txt'),
    ui.settingsProblems(), ui.copyBlocked(), ui.sendLocked(), ui.spreadsheetMissing(),
    ui.savedHere(), ui.backupSuggested()].concat(ui.savingExplained());
  all.forEach(text => {
    assert.match(text, /^[A-Z"]/);
    assert.doesNotMatch(text, /undefined|null|localStorage|exception|error/i);
  });
  assert.match(ui.emailLooksWrong('dana@'), /"dana@"/);
});

test('notes about one row use one-row wording', () => {
  const n = messages.note;
  const one = [n.unreadableDates([5]), n.dayFirstDates([5]), n.futureDates([3], 'Mon 30 Nov'), n.scoreButNotDone([5], 2, 'Background Check'),
    n.scoreButNotDone([5], 1, 'Send Assessment'), n.exactCopies(1), n.noNameOrEmailRow([4]), n.unknownStatus('Background Check', [2]),
    n.ignoredColumns(['Phone']), n.blankLines(1), n.totalsDontAddUp(5, 1)];
  one.forEach(note => {
    const all = note.headline + ' ' + note.text;
    assert.doesNotMatch(all, /these are|Those candidates|in them|They were|They are|They had|1 are|1 of the 1\b|other rows/, all);
  });
  assert.equal(n.scoreButNotDone([5], 2, 'Background Check').headline, '1 of the 2 candidates in Background Check already has a score.');
  assert.equal(n.scoreButNotDone([5, 6], 2, 'Send Assessment').headline, 'Both candidates in Send Assessment already have a score.');
  assert.equal(n.scoreButNotDone([9, 16, 40, 44, 46], 8, 'Send Assessment').headline, '5 of the 8 candidates in Send Assessment already have a score.');
});

test('bothKept: "two records … both" for pairs, "more than one record … all of them" when one job has three (QA-4)', () => {
  const two = messages.note.bothKept([{ name: 'Fi Lu', job: 'Plumber', rows: [19, 20], why: 'unknownStatus' }]);
  assert.equal(two.headline, 'One candidate has two records for the same job, and the tool kept both.');
  assert.match(two.text, /Fi Lu, Plumber \(rows 19 and 20: a status the tool doesn't know\)/);
  const three = messages.note.bothKept([{ name: 'Gu Po', job: 'Plumber', rows: [4, 5, 6], why: 'noDate' }, { name: 'Fi Lu', job: 'Plumber', rows: [7, 8], why: 'noEmail' }]);
  assert.equal(three.headline, '2 candidates have more than one record for the same job, and the tool kept all of them.');
});

test('R2-11: two records with no email, one closed: the note says the closed one is on no list', () => {
  const r = require('../fixtures/run-sample.js').runMessy('../../docs/qa/round-2/files/P2b-closed-and-open-record.csv');
  const note = r.notes.find((x) => x.kind === 'bothKept');
  assert.doesNotMatch(note.headline, /on the lists/);
  assert.match(note.text, /Xia Xu, Plumber \(rows 2 and 3: no email, so they may be two people\. Row 3 says "Rejected", so it is on no list\)/);
  assert.equal(r.records.find((x) => x.row === 3).group, 'closed');
});

test('the date order wording, the same on Upload and Check (QA-2)', () => {
  assert.deepEqual(messages.ui.dateOrderAsk({ order: 'dayFirst', example: '25/11/2026', count: 3 }), {
    headline: 'This file seems to write dates day first, for example 25/11/2026.',
    text: 'Right now they are read month first, so 3 dates are under "Needs a check" and other days may be counted wrong. Read the dates day first?',
    button: 'Read dates day first'
  });
  assert.equal(messages.ui.dateOrderAsk({ order: 'monthFirst', example: '11/25/2026', count: 1 }).button, 'Read dates month first');
  assert.equal(messages.ui.dateOrderSwitched('monthFirst'), 'Dates are now read month first. You can change this on the Upload screen.');
  assert.equal(messages.ui.dateOrderChoice().legend, 'Dates in my file are written');
});

test('a long row list stops at 25 and counts the rest, so a big file gives a short line (QA-19)', () => {
  const many = Array.from({ length: 18749 }, (_, i) => i + 2);
  assert.equal(listRows(many), 'Rows ' + many.slice(0, 25).join(', ') + ' and 18,724 more');
  const thirty = Array.from({ length: 30 }, (_, i) => i + 2);
  assert.equal(listRows(thirty), 'Rows ' + thirty.slice(0, 29).join(', ') + ' and 31');
  assert.match(note.missingDates(many).text, / and 18,724 more\.$/);
});

test('the spreadsheet messages say what is happening and what still works (QA-19)', () => {
  assert.equal(messages.ui.spreadsheetMaking(), 'Making the spreadsheet. A big file can take a few seconds.');
  assert.equal(messages.ui.spreadsheetFailed(250000),
    'The spreadsheet couldn\'t be made: 250,000 rows is more than it can hold. The emails and the printed report still work.');
});

test('the date order question counts only dates under "Needs a check", and reads well when there are none', () => {
  assert.equal(messages.ui.dateOrderAsk({ order: 'dayFirst', example: '18/11/2026', count: 0 }).text,
    'Right now they are read month first, so some days may be counted wrong. Read the dates day first?');
  assert.match(note.dateOrder({ order: 'dayFirst', example: '18/11/2026', count: 0 }).text, /were read month first, so some days may be counted wrong\. /);
  assert.match(note.dateOrder({ order: 'dayFirst', example: '18/11/2026', count: 5 }).text, /so 5 dates are under "Needs a check" and other days may be counted wrong\. /);
});

test('counts are written with commas everywhere; row numbers are not', () => {
  assert.equal(messages.num(70604), '70,604');
  assert.equal(count(1603, 'candidate'), '1,603 candidates');
  assert.equal(count(1, 'candidate'), '1 candidate');
  assert.match(note.missingDates([1119, 1135]).text, /Rows 1119 and 1135\./);
});
