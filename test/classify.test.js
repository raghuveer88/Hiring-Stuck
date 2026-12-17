'use strict';

const dates = require('../src/dates.js');
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildRulebook, matchStatus, judgeStage, judgeGroup, markRowUnreadable } = require('../src/classify.js');
const { mergeSettings } = require('../src/settings-tools.js');
const { parseScore } = require('../src/normalize.js');
const defaults = require('../settings.js');

const AS_OF = '2026-11-30'; // a Monday

function withOnHold(settings) {
  return mergeSettings(settings, {
    statuses: settings.statuses.concat([{ name: 'On Hold', aliases: [], stage: 'onHold' }])
  });
}

function judge(fields, options) {
  const opts = options || {};
  const settings = opts.settings || defaults;
  const dateText = fields.date === undefined ? '' : fields.date;
  const parsed = dates.parseDate(dateText, settings.dateOrder);
  const entry = {
    row: 2,
    dateProblem: parsed.problem || null,
    record: {
      row: 2,
      name: fields.name === undefined ? 'Ana Kim' : fields.name,
      email: fields.email === undefined ? 'ana.kim@example.com' : fields.email,
      job: 'Plumber', manager: 'Dana Wu',
      status: fields.status === undefined ? 'New candidate' : fields.status,
      statusDateText: dateText, phone: '',
      statusDate: parsed.date || null,
      score: parseScore(fields.score),
      stage: null, group: null, days: null, stuckFrom: null,
      reason: '', action: '', checkReason: null, flags: [], alsoApplied: [], veryOld: false
    }
  };
  const book = buildRulebook(settings);
  judgeStage(entry, book);
  return judgeGroup(entry, opts.asOf || AS_OF, book);
}

// One row per stage in DEFINITION's table: one day past the limit is stuck.
const STAGE_TABLE = [
  { status: 'New candidate', stage: 'new', limit: 7 },
  { status: 'Send Assessment', stage: 'assessmentSent', limit: 7 },
  { status: 'Assessment Completed', stage: 'assessmentDone', limit: 2 },
  { status: 'Interview Requested', stage: 'interviewAsked', limit: 2 },
  { status: 'Interview Scheduled', stage: 'interviewBooked', limit: 7 },
  { status: 'Offer Sent', stage: 'offerOut', limit: 7 },
  { status: 'On Hold', stage: 'onHold', limit: 30 }
];

STAGE_TABLE.forEach(function (row) {
  test('stage table: "' + row.status + '" is stuck after ' + row.limit + ' days, with its reason and action', () => {
    const settings = withOnHold(defaults);
    const stage = settings.stages.find(s => s.key === row.stage);
    const atLimit = judge({ status: row.status, date: dates.addDays(AS_OF, -row.limit) }, { settings });
    const overLimit = judge({ status: row.status, date: dates.addDays(AS_OF, -row.limit - 1) }, { settings });
    assert.equal(atLimit.stage, row.stage);
    assert.notEqual(atLimit.group, 'stuck');
    assert.equal(overLimit.group, 'stuck');
    assert.equal(overLimit.days, row.limit + 1);
    assert.equal(overLimit.reason, stage.reason);
    assert.equal(overLimit.action, stage.action);
    assert.ok(stage.reason && stage.action, 'every open stage tells managers why and what to do');
    assert.equal(overLimit.checkReason, null);
  });
});

test('stage table: Hired and Rejected (and its alias Withdrawn) are closed, never stuck', () => {
  ['Hired', 'Rejected', 'Withdrawn'].forEach(function (status) {
    const record = judge({ status, date: '2026-01-02' });
    assert.equal(record.group, 'closed', status);
    assert.equal(record.days, null);
    assert.equal(record.stuckFrom, null);
    assert.equal(record.reason, '');
    assert.equal(record.action, '');
  });
  assert.equal(judge({ status: 'Hired', date: '2026-01-02' }).stage, 'hired');
  assert.equal(judge({ status: 'Withdrawn', date: '2026-01-02' }).stage, 'rejected');
});

test('short limit: exactly 2 days is not stuck, 3 days is', () => {
  const two = judge({ status: 'Assessment Completed', date: '2026-11-28' });
  assert.equal(two.days, 2);
  assert.equal(two.group, 'comingUp');
  assert.equal(two.stuckFrom, '2026-12-01');
  const three = judge({ status: 'Assessment Completed', date: '2026-11-27' });
  assert.equal(three.days, 3);
  assert.equal(three.group, 'stuck');
});

test('week limit: exactly 7 days is not stuck, 8 days is', () => {
  assert.equal(judge({ status: 'Interview Scheduled', date: '2026-11-23' }).group, 'comingUp');
  assert.equal(judge({ status: 'Interview Scheduled', date: '2026-11-22' }).group, 'stuck');
});

test('coming up: stuck-from exactly 7 days ahead is coming up, 8 days ahead is fine for now', () => {
  const seven = judge({ status: 'New candidate', date: '2026-11-29' });
  assert.equal(seven.stuckFrom, '2026-12-07');
  assert.equal(seven.group, 'comingUp');
  const eight = judge({ status: 'New candidate', date: '2026-11-30' });
  assert.equal(eight.stuckFrom, '2026-12-08');
  assert.equal(eight.days, 0);
  assert.equal(eight.group, 'fine');
});

test('status names match ignoring capitals and spaces, and aliases work', () => {
  const book = buildRulebook(defaults);
  assert.equal(matchStatus('  interview   SCHEDULED ', book).name, 'Interview Scheduled');
  assert.equal(matchStatus('Interview Booked', book).name, 'Interview Scheduled');
  assert.equal(matchStatus('Phone screen', book), null);
  assert.equal(matchStatus('', book), null);
});

test('score rule: Send Assessment with a score is treated as assessment done, flagged and reworded', () => {
  const record = judge({ status: 'Send Assessment', date: '2026-11-26', score: '72' });
  assert.equal(record.stage, 'assessmentDone');
  assert.deepEqual(record.flags, ['status-not-updated']);
  assert.equal(record.reason, defaults.rules.scoreReason);
  assert.equal(record.action, defaults.rules.scoreAction);
  assert.equal(record.days, 4);
  assert.equal(record.group, 'stuck'); // the 2-day limit, not the 7-day one
});

test('score rule: N/A, pending and blank are not scores', () => {
  ['N/A', 'pending', '', '  '].forEach(function (score) {
    const record = judge({ status: 'Send Assessment', date: '2026-11-26', score });
    assert.equal(record.stage, 'assessmentSent', JSON.stringify(score));
    assert.deepEqual(record.flags, []);
  });
});

test('score rule: other statuses ignore the score, and the rule can be turned off', () => {
  const interview = judge({ status: 'Interview Requested', date: '2026-11-29', score: '85' });
  assert.equal(interview.stage, 'interviewAsked');
  assert.deepEqual(interview.flags, []);
  const off = mergeSettings(defaults, { rules: { scoreMeansDone: false } });
  const record = judge({ status: 'Send Assessment', date: '2026-11-26', score: '72' }, { settings: off });
  assert.equal(record.stage, 'assessmentSent');
  assert.deepEqual(record.flags, []);
});

test('needs a check: an unknown status', () => {
  const record = judge({ status: 'Phone Screen', date: '2026-11-20' });
  assert.equal(record.group, 'needsCheck');
  assert.equal(record.stage, null);
  assert.deepEqual(record.flags, ['status-unknown']);
  // The status itself is shown just before, so the reason stays short and free of the tool's own words.
  assert.equal(record.checkReason, 'status not recognized');
  assert.equal(record.days, 10);
});

test('needs a check: a missing status', () => {
  const record = judge({ status: '', date: '2026-11-20' });
  assert.equal(record.group, 'needsCheck');
  assert.deepEqual(record.flags, ['status-missing']);
  assert.equal(record.checkReason, 'no status');
});

test('needs a check: every kind of date problem', () => {
  const cases = [
    { date: '', flag: 'date-missing', reason: 'status date missing' },
    { date: 'sometime soon', flag: 'date-unreadable', reason: 'status date "sometime soon" can\'t be read' },
    { date: '02/30/2026', flag: 'date-unreadable', reason: 'status date "02/30/2026" can\'t be read' },
    { date: '25/11/2026', flag: 'date-day-first-only', reason: 'date "25/11/2026" only makes sense day first' },
    { date: '2026-12-05', flag: 'date-in-future', reason: 'status date is after Mon 30 Nov' }
  ];
  cases.forEach(function (c) {
    const record = judge({ status: 'Offer Sent', date: c.date });
    assert.equal(record.group, 'needsCheck', c.date);
    assert.deepEqual(record.flags, [c.flag], c.date);
    assert.equal(record.checkReason, c.reason, c.date);
    assert.equal(record.days, null, c.date);
    assert.equal(record.stuckFrom, null, c.date);
  });
});

test('needs a check: a date on the "as of" day is fine, the day after is in the future', () => {
  assert.equal(judge({ status: 'Offer Sent', date: '2026-11-30' }).group, 'fine');
  assert.equal(judge({ status: 'Offer Sent', date: '2026-12-01' }).group, 'needsCheck');
});

test('needs a check: no name and no email comes first; every problem becomes a flag', () => {
  const record = judge({ name: '', email: '', status: 'Phone Screen', date: '' });
  assert.equal(record.group, 'needsCheck');
  assert.equal(record.checkReason, 'no name or email');
  assert.deepEqual(record.flags, ['no-name-or-email', 'status-unknown', 'date-missing']);
});

test('needs a check: a score with a missing date keeps both flags, as in the sample (row 46)', () => {
  const record = judge({ status: 'Send Assessment', date: '', score: '85' });
  assert.equal(record.group, 'needsCheck');
  assert.equal(record.stage, 'assessmentDone');
  assert.deepEqual(record.flags.slice().sort(), ['date-missing', 'status-not-updated']);
  assert.equal(record.checkReason, 'status date missing');
});

test('closed rows stay closed with a bad date, but keep the date flag', () => {
  [['', 'date-missing'], ['sometime', 'date-unreadable'], ['25/11/2026', 'date-day-first-only'],
    ['2026-12-25', 'date-in-future']].forEach(function (c) {
    const record = judge({ status: 'Hired', date: c[0] });
    assert.equal(record.group, 'closed', c[0]);
    assert.deepEqual(record.flags, [c[1]], c[0]);
    assert.equal(record.checkReason, null, c[0]);
  });
});

test('closed rows with no name and no email still need a check', () => {
  const record = judge({ name: '', email: '', status: 'Rejected', date: '2026-11-20' });
  assert.equal(record.group, 'needsCheck');
  assert.equal(record.checkReason, 'no name or email');
});

test('working days: weekends are not counted', () => {
  const working = mergeSettings(defaults, { rules: { countDays: 'working' } });
  // Thursday 26 Nov to Monday 30 Nov: 4 calendar days, 2 working days (Fri, Mon).
  const calendar = judge({ status: 'Assessment Completed', date: '2026-11-26' });
  assert.equal(calendar.days, 4);
  assert.equal(calendar.group, 'stuck');
  const record = judge({ status: 'Assessment Completed', date: '2026-11-26' }, { settings: working });
  assert.equal(record.days, 2);
  assert.equal(record.stuckFrom, '2026-12-01');
  assert.equal(record.group, 'comingUp');
});

test('very old: stuck for more than 45 days', () => {
  const fortySix = judge({ status: 'Offer Sent', date: '2026-10-15' });
  assert.equal(fortySix.days, 46);
  assert.equal(fortySix.veryOld, true);
  const fortyFive = judge({ status: 'Offer Sent', date: '2026-10-16' });
  assert.equal(fortyFive.group, 'stuck');
  assert.equal(fortyFive.veryOld, false);
});

test('a row the tool failed on goes to needs a check, in plain words', () => {
  const record = markRowUnreadable({ group: null, checkReason: null, veryOld: true });
  assert.equal(record.group, 'needsCheck');
  assert.equal(record.checkReason, "the tool couldn't read this row");
  assert.equal(record.veryOld, false);
});
