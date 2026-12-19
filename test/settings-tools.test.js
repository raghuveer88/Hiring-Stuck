'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mergeSettings, checkSettings } = require('../src/settings-tools.js');
const defaults = require('../settings.js');

test('the default settings pass every check', () => {
  assert.deepEqual(checkSettings(defaults), []);
});

test('mergeSettings: saved changes win, untouched defaults stay', () => {
  const merged = mergeSettings(defaults, { rules: { lookAheadDays: 5 } });
  assert.equal(merged.rules.lookAheadDays, 5);
  assert.equal(merged.rules.considerClosingAfterDays, defaults.rules.considerClosingAfterDays);
});

test('mergeSettings: lists are replaced whole, and the defaults are never changed', () => {
  const managers = [{ name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' }];
  const merged = mergeSettings(defaults, { managers });
  assert.deepEqual(merged.managers, managers);
  assert.deepEqual(defaults.managers, []);
  merged.rules.lookAheadDays = 99;
  assert.notEqual(defaults.rules.lookAheadDays, 99);
});

test('mergeSettings ignores saved changes that are not an object', () => {
  assert.deepEqual(mergeSettings(defaults, null), defaults);
  assert.deepEqual(mergeSettings(defaults, 'broken'), defaults);
});

test('checkSettings: a name used twice, ignoring capitals and spaces', () => {
  const statuses = defaults.statuses.concat([{ name: ' offer  SENT', aliases: [], stage: 'offerOut' }]);
  const problems = checkSettings(mergeSettings(defaults, { statuses }));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /Use each name once/);
});

test('checkSettings: an open stage without a day limit', () => {
  const stages = defaults.stages.map(s => (s.key === 'offerOut' ? Object.assign({}, s, { limitDays: null }) : s));
  assert.deepEqual(checkSettings(mergeSettings(defaults, { stages })), ['The stage "Offer out" needs a day limit: a whole number of days, from 0 to 365.']);
});

test('checkSettings: a status with an unknown stage, and no Hired status', () => {
  const statuses = defaults.statuses.filter(s => s.stage !== 'hired')
    .concat([{ name: 'Background Check', aliases: [], stage: 'nowhere' }]);
  const problems = checkSettings(mergeSettings(defaults, { statuses }));
  assert.ok(problems.includes('The status "Background Check" needs a stage.'));
  assert.ok(problems.includes('At least one status must mean Hired.'));
});

test('checkSettings: the file must be able to find a Status and a name or email column', () => {
  const problems = checkSettings(mergeSettings(defaults, { columns: { status: [], name: [], email: [] } }));
  assert.ok(problems.includes('The Status column needs at least one name.'));
  assert.ok(problems.includes('The name or email column needs at least one name.'));
});

// ---------- Revision round 1: settings version 2 ----------

const { upgradeSettings, newStageKey } = require('../src/settings-tools.js');

// The shape saved by the first version: "turn" on stages, reasons on statuses.
function versionOneSettings() {
  const v1 = JSON.parse(JSON.stringify(defaults));
  v1.version = 1;
  const turns = { new: 'company', assessmentSent: 'candidate', assessmentDone: 'company', interviewAsked: 'candidate',
    interviewBooked: 'company', offerOut: 'candidate', onHold: 'onPurpose', hired: 'closed', rejected: 'closed' };
  v1.stages = v1.stages.map(s => ({ key: s.key, label: s.label, turn: turns[s.key], limitDays: s.limitDays }));
  v1.statuses = v1.statuses.map(st => {
    const stage = defaults.stages.find(s => s.key === st.stage);
    return Object.assign({}, st, { reason: stage.reason, action: stage.action });
  });
  return v1;
}

test('settings already in version 2 come back as the same object', () => {
  assert.equal(upgradeSettings(defaults), defaults);
  assert.equal(defaults.version, 2);
});

test('settings saved by version 1 upgrade to the same settings as the defaults', () => {
  const upgraded = upgradeSettings(versionOneSettings(), defaults);
  assert.deepEqual(upgraded.stages, defaults.stages);
  assert.deepEqual(upgraded.statuses, defaults.statuses);
  assert.equal(upgraded.version, 2);
});

test('upgrading keeps a reason she changed on one status, and moves a reason to a stage that had none', () => {
  const v1 = versionOneSettings();
  v1.statuses.find(s => s.name === 'Offer Sent').reason = 'Offer not signed';
  const withDefaults = upgradeSettings(v1, defaults);
  assert.equal(withDefaults.statuses.find(s => s.name === 'Offer Sent').reason, 'Offer not signed');
  assert.equal(withDefaults.stages.find(s => s.key === 'offerOut').reason, 'No answer to the offer');
  const upgraded = upgradeSettings(v1);
  assert.equal(upgraded.stages.find(s => s.key === 'offerOut').reason, 'Offer not signed');
  assert.ok(!('reason' in upgraded.statuses.find(s => s.name === 'Offer Sent')));
  assert.equal(upgraded.stages.find(s => s.key === 'hired').closed, true);
  assert.equal(upgraded.stages.find(s => s.key === 'onHold').closed, false);
  assert.equal(upgraded.stages.find(s => s.key === 'new').reason, 'Nobody has reviewed this application');
  assert.ok(!('turn' in upgraded.stages[0]));
});

test('version 1 settings give the same answer for the sample as version 2', () => {
  const { runSample } = require('../fixtures/run-sample.js');
  const now = runSample(defaults);
  const old = runSample(versionOneSettings());
  assert.deepEqual(old.totals, now.totals);
  assert.deepEqual(old.records.map(r => [r.row, r.group, r.reason, r.action]), now.records.map(r => [r.row, r.group, r.reason, r.action]));
});

test('a new stage gets a key nobody uses', () => {
  assert.equal(newStageKey(defaults), 'stage1');
  const more = mergeSettings(defaults, { stages: defaults.stages.concat([{ key: 'stage1', label: 'Phone screen', limitDays: 3, closed: false, reason: '', action: '' }]) });
  assert.equal(newStageKey(more), 'stage2');
});

test('a stage she adds is checked: it needs a name used once, a day limit and a next action', () => {
  const extra = (fields) => mergeSettings(defaults, { stages: defaults.stages.concat([Object.assign({ key: 'stage1', label: 'Phone screen', limitDays: 3, closed: false, reason: '', action: 'Call to book the phone screen' }, fields)]) });
  assert.deepEqual(checkSettings(extra({})), []);
  assert.deepEqual(checkSettings(extra({ action: '  ' })), ['The stage "Phone screen" needs a next action: it heads the list in each manager\'s email.']);
  assert.deepEqual(checkSettings(extra({ action: '', closed: true, limitDays: null })), [], 'a closed stage needs no next action');
  assert.ok(checkSettings(extra({ label: '  ' })).includes('Every stage needs a name.'));
  assert.ok(checkSettings(extra({ label: 'offer OUT' })).includes('Two stages are called "offer OUT". Give each stage its own name.'));
  assert.ok(checkSettings(extra({ limitDays: null })).includes('The stage "Phone screen" needs a day limit: a whole number of days, from 0 to 365.'));
  assert.deepEqual(checkSettings(extra({ limitDays: null, closed: true })), []);
});

test('Hired and Rejected must stay, and stay closed; the score rule keeps its stages', () => {
  const without = (key) => mergeSettings(defaults, { stages: defaults.stages.filter(s => s.key !== key) });
  assert.ok(checkSettings(without('hired')).some(p => /Hired stage is needed/.test(p)));
  const openHired = mergeSettings(defaults, { stages: defaults.stages.map(s => (s.key === 'hired' ? Object.assign({}, s, { closed: false, limitDays: 5 }) : s)) });
  assert.ok(checkSettings(openHired).some(p => /must stay closed/.test(p)));
  assert.ok(checkSettings(without('assessmentDone')).some(p => /score rule needs the stage/.test(p)));
  const ruleOff = mergeSettings(without('assessmentDone'), { rules: { scoreMeansDone: false } });
  assert.deepEqual(checkSettings(ruleOff).filter(p => /score rule/.test(p)), []);
});

test('a stage she adds works in a run: its limit, reason and next action are used', () => {
  const { runRowsWith } = require('../fixtures/run-sample.js');
  const settings = mergeSettings(defaults, {
    stages: defaults.stages.slice(0, 1).concat([{ key: 'stage1', label: 'Phone screen', limitDays: 3, closed: false, reason: 'No phone screen yet', action: 'Book the phone screen' }], defaults.stages.slice(1)),
    statuses: defaults.statuses.concat([{ name: 'Phone Screen', aliases: [], stage: 'stage1' }])
  });
  const result = runRowsWith([['Ann Lee', 'ann@x.com', 'Plumber', 'Dana Wu', 'Phone Screen', '2026-11-25']], settings, '2026-11-30');
  const ann = result.records[0];
  assert.equal(ann.group, 'stuck');
  assert.equal(ann.days, 5);
  assert.equal(ann.reason, 'No phone screen yet');
  assert.equal(ann.action, 'Book the phone screen');
});

// ---------- checks added after the QA test ----------

test('day limits must be whole numbers of days, 0 or more (QA-11)', () => {
  for (const bad of [-3, 1.5, NaN, '7', null]) {
    const stages = defaults.stages.map(s => s.key === 'assessmentSent' ? Object.assign({}, s, { limitDays: bad }) : s);
    assert.deepEqual(checkSettings(mergeSettings(defaults, { stages })),
      ['The stage "Assessment sent" needs a day limit: a whole number of days, from 0 to 365.'], String(bad));
  }
  const zero = defaults.stages.map(s => s.key === 'assessmentSent' ? Object.assign({}, s, { limitDays: 0 }) : s);
  assert.deepEqual(checkSettings(mergeSettings(defaults, { stages: zero })), []);
});

test('the other day counts must be whole numbers too, each named for its box', () => {
  const bad = mergeSettings(defaults, { rules: { considerClosingAfterDays: 0, lookAheadDays: 2.5, oldFileNoteDays: -1 } });
  assert.deepEqual(checkSettings(bad), [
    'The "Suggest closing" box under Hiring stages needs a whole number of days, from 1 to 365.',
    '"How far ahead" for Coming up needs a whole number of days, from 1 to 365.',
    '"Warn me when the file looks old" needs a whole number of days, from 1 to 365.'
  ]);
});

test('email wording: a word in braces the tool can\'t fill in is named before saving (QA-16)', () => {
  const s = mergeSettings(defaults, { email: { subject: 'List {as_of_date} {unknown_thing}', opening: 'Hi {manager_first_name} {manager_last_name}, for {company_name}.' } });
  const all = '{manager_first_name}, {manager_name}, {as_of_date}, {office_manager_name} and {company_name}';
  assert.deepEqual(checkSettings(s), [
    'The subject of the emails has {unknown_thing}, which the tool can\'t fill in. It can fill in ' + all + '.',
    'The opening line of the emails has {manager_last_name}, which the tool can\'t fill in. It can fill in ' + all + '.'
  ]);
  assert.deepEqual(checkSettings(mergeSettings(defaults, { email: { closing: 'Thanks, {office_manager_name} at {company_name} ({manager_name}).' } })), []);
});

test('addresses in the settings are checked, as on the page (QA-21)', () => {
  const s = mergeSettings(defaults, {
    company: { officeManagerEmail: 'me at acme' },
    managers: [{ name: 'Lee Park', aliases: [], email: 'x@y.test?bcc=leak@evil.test' }, { name: 'Ann Fox', aliases: [], email: '' }]
  });
  assert.deepEqual(checkSettings(s), [
    'Your email, "me at acme", doesn\'t look like an email address.',
    'The email for Lee Park, "x@y.test?bcc=leak@evil.test", doesn\'t look like an email address.'
  ]);
});

test('each problem is listed once (QA-31)', () => {
  const noScoreStages = defaults.stages.filter(s => s.key !== 'assessmentSent' && s.key !== 'assessmentDone');
  const statuses = defaults.statuses.filter(s => s.stage !== 'assessmentSent' && s.stage !== 'assessmentDone');
  const problems = checkSettings(mergeSettings(defaults, { stages: noScoreStages, statuses }));
  assert.equal(problems.filter(p => /score rule/.test(p)).length, 1);
});

test('isSettingsBackup: a backup, or some of its parts; a list, another program\'s JSON, or a part of the wrong kind is not one (R2-4, R2-21)', () => {
  const { isSettingsBackup } = require('../src/settings-tools.js');
  assert.equal(isSettingsBackup(JSON.parse(JSON.stringify(defaults))), true, 'the tool\'s own backup');
  assert.equal(isSettingsBackup({ company: {} }), true, 'some of its parts, as the command line takes');
  const foreign = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'docs', 'qa', 'round-2', 'files', 'S14-not-a-backup.json'), 'utf8'));
  assert.equal(isSettingsBackup(foreign), false, 'the tester\'s {"name","version","dependencies"}');
  for (const other of [[1, 2, 3], {}, { hello: 1 }, null, 'text', 42, { version: '1.0.0' }, { managers: {} }, { company: [] }, { company: {}, name: 'x' }]) {
    assert.equal(isSettingsBackup(other), false, JSON.stringify(other));
  }
});

test('R2-3: a manager\'s name can\'t be another manager\'s other spelling, and one spelling can\'t be on two managers', () => {
  const two = (danaAliases, mikeAliases) => mergeSettings(defaults, { managers: [
    { name: 'Dana Wu', aliases: danaAliases, email: '' }, { name: 'Mike Torres', aliases: mikeAliases, email: '' }] });
  assert.deepEqual(checkSettings(two(['Mike Torres'], [])),
    ['"Mike Torres" is already a manager, so it can\'t be another spelling for Dana Wu. Each spelling can belong to one person.']);
  assert.deepEqual(checkSettings(two([' mike  TORRES'], [])).length, 1, 'any capitals and spaces');
  assert.deepEqual(checkSettings(two(['Mike T'], ['Mike T'])),
    ['"Mike T" is another spelling for both Dana Wu and Mike Torres. Each spelling can belong to one person.']);
  assert.deepEqual(checkSettings(two(['D. Wu', 'Dana Wu'], ['Mike T'])), [], 'her own name as her own spelling is harmless');
  assert.deepEqual(checkSettings(mergeSettings(defaults, { managers: [{ name: 'Dana Wu', aliases: [], email: '' }, { name: 'dana wu', aliases: [], email: '' }] })),
    ['Two managers are called "dana wu". Each manager needs one row of their own.']);
});

test('R2-3: in the engine, a manager\'s own name always wins over another\'s other spelling', () => {
  const { runSample } = require('../fixtures/run-sample.js');
  const clash = mergeSettings(defaults, { managers: [{ name: 'Dana Wu', aliases: ['Mike Torres'], email: '' }, { name: 'Mike Torres', aliases: [], email: '' }] });
  const result = runSample(clash);
  assert.deepEqual(result.lists.map((l) => [l.manager, l.counts.stuck]), [['Dana Wu', 12], ['Mike Torres', 5], ['', 6]]);
});

test('R2-9: every day box takes at most 365 days', () => {
  const stages = defaults.stages.map(s => (s.key === 'offerOut' ? Object.assign({}, s, { limitDays: 99999999999 }) : s));
  assert.deepEqual(checkSettings(mergeSettings(defaults, { stages })), ['The stage "Offer out" needs a day limit: a whole number of days, from 0 to 365.']);
  const year = defaults.stages.map(s => (s.key === 'offerOut' ? Object.assign({}, s, { limitDays: 365 }) : s));
  assert.deepEqual(checkSettings(mergeSettings(defaults, { stages: year })), []);
  assert.deepEqual(checkSettings(mergeSettings(defaults, { rules: { considerClosingAfterDays: 455 } })),
    ['The "Suggest closing" box under Hiring stages needs a whole number of days, from 1 to 365.']);
});

test('R2-14: Status date needs a name, and one column name can\'t find two columns', () => {
  assert.deepEqual(checkSettings(mergeSettings(defaults, { columns: { statusDate: [] } })), ['The Status date column needs at least one name.']);
  assert.deepEqual(checkSettings(mergeSettings(defaults, { columns: { name: ['Status'], email: [] } })),
    ['"Status" is a name for both the Status column and the Candidate name column. Each column name can be used once.']);
  assert.deepEqual(checkSettings(mergeSettings(defaults, { columns: { name: ['status_date'] } })).length, 1, 'compared the way file headers are');
});

test('two managers with one email address are refused, so nobody gets another manager\'s list (QA-9)', () => {
  const two = mergeSettings(defaults, { managers: [
    { name: 'Dana Wu', aliases: [], email: 'mike.torres@acmehome.test' },
    { name: 'Mike Torres', aliases: [], email: ' Mike.Torres@AcmeHome.test' }
  ] });
  assert.deepEqual(checkSettings(two), [
    'Dana Wu and Mike Torres have the same email, mike.torres@acmehome.test. Each manager needs their own, so nobody gets another manager\'s list.'
  ]);
  const own = mergeSettings(defaults, { company: { officeManagerEmail: 'dana@acme.test' }, managers: [{ name: 'Dana Wu', aliases: [], email: 'dana@acme.test' }] });
  assert.deepEqual(checkSettings(own), []);
});
