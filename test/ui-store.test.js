'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { uiStore } = require('../ui/store.js');
const { mergeSettings, checkSettings } = require('../src/settings-tools.js');
const { messages } = require('../src/messages.js');
const defaults = require('../settings.js');
const { runSample } = require('../fixtures/run-sample.js');

function fakeStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}

function throwingStorage() {
  const fail = () => { throw new Error('QuotaExceededError'); };
  return { getItem: fail, setItem: fail, removeItem: fail };
}

function quietly(fn) {
  const original = console.error;
  console.error = () => {};
  try { return fn(); } finally { console.error = original; }
}

test('the overrides hold only what differs from settings.js', () => {
  const edited = JSON.parse(JSON.stringify(defaults));
  edited.rules.lookAheadDays = 5;
  edited.managers = [{ name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' }];
  assert.deepEqual(uiStore.diffSettings(defaults, edited), {
    rules: { lookAheadDays: 5 },
    managers: [{ name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' }]
  });
  assert.deepEqual(uiStore.diffSettings(defaults, JSON.parse(JSON.stringify(defaults))), {});
});

test('overrides combined with settings.js give back the edited settings', () => {
  const edited = JSON.parse(JSON.stringify(defaults));
  edited.statuses[0].aliases.push('Fresh');
  edited.company.name = 'Acme Plumbing';
  const overrides = uiStore.diffSettings(defaults, edited);
  assert.deepEqual(mergeSettings(defaults, overrides), edited);
});

test('saving and loading uses the stuckTool.settings.v1 key', () => {
  const storage = fakeStorage();
  assert.deepEqual(uiStore.save(storage, { rules: { lookAheadDays: 5 } }), { ok: true, problem: '' });
  assert.equal(storage.data['stuckTool.settings.v1'], '{"rules":{"lookAheadDays":5}}');
  assert.deepEqual(uiStore.load(storage), { overrides: { rules: { lookAheadDays: 5 } }, problem: '' });
});

test('saving nothing removes the saved overrides', () => {
  const storage = fakeStorage({ 'stuckTool.settings.v1': '{"a":1}' });
  uiStore.save(storage, {});
  assert.equal(storage.getItem('stuckTool.settings.v1'), null);
});

test('no storage, or storage that throws, is told in plain words', () => {
  assert.deepEqual(uiStore.load(null), { overrides: {}, problem: messages.ui.storageUnavailable() });
  assert.equal(quietly(() => uiStore.load(throwingStorage())).problem, messages.ui.storageUnavailable());
  assert.deepEqual(quietly(() => uiStore.save(throwingStorage(), { a: 1 })), { ok: false, problem: messages.ui.storageFailed() });
  assert.equal(uiStore.save(null, {}).problem, messages.ui.storageUnavailable());
});

test('damaged saved settings are not used, and she is told', () => {
  const storage = fakeStorage({ 'stuckTool.settings.v1': '{not json' });
  const loaded = quietly(() => uiStore.load(storage));
  assert.deepEqual(loaded.overrides, {});
  assert.equal(loaded.problem, messages.ui.storageUnreadable());
});

test('email check: blank is fine, a wrong address says so, a good one is cleaned', () => {
  assert.deepEqual(uiStore.checkEmail('   '), { email: '' });
  assert.deepEqual(uiStore.checkEmail('dana.example.com'), { problem: messages.ui.emailLooksWrong('dana.example.com') });
  assert.deepEqual(uiStore.checkEmail('  Dana.Wu@Example.com '), { email: 'dana.wu@example.com' });
  assert.deepEqual(uiStore.checkEmail('mailto:dana@example.com'), { email: 'dana@example.com' });
});

test('Fix first emails save into managers, matching names with normalizeKey', () => {
  const start = mergeSettings(defaults, { managers: [{ name: 'Mike Torres', aliases: ['Mike T'], email: '' }] });
  const next = uiStore.applyFixFirst(start, { emails: { 'Dana Wu': 'dana.wu@example.com', '  mike t ': 'mike@example.com', 'Ignored': '' } });
  assert.deepEqual(next.managers, [
    { name: 'Mike Torres', aliases: ['Mike T'], email: 'mike@example.com' },
    { name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' }
  ]);
  assert.deepEqual(start.managers[0].email, '', 'the settings passed in are not changed');
});

test('a stage picked for an unknown status saves a new status that uses its stage\'s wording', () => {
  const next = uiStore.applyFixFirst(defaults, { stages: { 'Phone Screen': 'new', 'Not picked': '' } });
  const added = next.statuses.filter((s) => s.name === 'Phone Screen');
  assert.deepEqual(added, [{ name: 'Phone Screen', aliases: [], stage: 'new' }]);
  assert.ok(!next.statuses.some((s) => s.name === 'Not picked'));
  assert.deepEqual(checkSettings(next), []);
});

test('picking a stage for a status spelled like a known one does not add a copy', () => {
  const next = uiStore.applyFixFirst(defaults, { stages: { 'NEW  CANDIDATE': 'onHold' } });
  assert.equal(next.statuses.length, defaults.statuses.length);
  assert.equal(next.statuses[0].stage, 'onHold');
});

test('a backup reads back into the same settings', () => {
  const edited = mergeSettings(defaults, { company: { name: 'Acme' } });
  const back = uiStore.readBackup(uiStore.backupText(edited), 'backup.json', defaults);
  assert.deepEqual(back.settings, edited);
  const partial = uiStore.readBackup('﻿{"rules":{"lookAheadDays":3}}', 'b.json', defaults);
  assert.equal(partial.settings.rules.lookAheadDays, 3);
  assert.equal(partial.settings.rules.considerClosingAfterDays, 45);
});

test('a file that is not a backup changes nothing and says why', () => {
  const want = { problem: messages.ui.backupUnreadable('photo.png') };
  assert.deepEqual(quietly(() => uiStore.readBackup('\x89PNG...', 'photo.png', defaults)), want);
  assert.deepEqual(uiStore.readBackup('{"hello":1}', 'photo.png', defaults), want);
  assert.deepEqual(uiStore.readBackup('[1,2]', 'photo.png', defaults), want);
});

test('R2-4: another program\'s JSON is refused, and a file with some parts changes only those, on top of her settings', () => {
  const foreign = require('fs').readFileSync(require('path').join(__dirname, '..', 'docs', 'qa', 'round-2', 'files', 'S14-not-a-backup.json'), 'utf8');
  assert.deepEqual(uiStore.readBackup(foreign, 'S14-not-a-backup.json', defaults), { problem: messages.ui.backupUnreadable('S14-not-a-backup.json') });
  const mine = mergeSettings(defaults, { company: { name: 'Acme', officeManagerName: 'Pat Office' }, rules: { considerClosingAfterDays: 20 },
    managers: [{ name: 'Dana Wu', aliases: [], email: 'dana.wu@acme-homes.test' }] });
  const some = uiStore.readBackup('{"company":{"name":"Acme Home Services"}}', 'company.json', defaults, mine);
  assert.equal(some.settings.company.name, 'Acme Home Services');
  assert.equal(some.settings.company.officeManagerName, 'Pat Office', 'her other details stay');
  assert.equal(some.settings.rules.considerClosingAfterDays, 20, 'and her rules');
  assert.equal(some.settings.managers[0].email, 'dana.wu@acme-homes.test', 'and her managers');
  const full = uiStore.readBackup(uiStore.backupText(mergeSettings(defaults, { company: { name: 'Other' } })), 'backup.json', defaults, mine);
  assert.deepEqual(full.settings.managers, [], 'a whole backup replaces everything');
});

test('R2-4: the words when a backup has problems, and the question before one is loaded', () => {
  assert.equal(messages.ui.backupHasProblems('b.json', ['A.', 'B.']), 'Nothing was loaded from "b.json". It has these problems: A. B. Your settings are as they were.');
  assert.equal(messages.ui.backupHasProblems('b.json', ['A.']), 'Nothing was loaded from "b.json". It has a problem: A. Your settings are as they were.');
  assert.match(messages.ui.backupReplaceQuestion('b.json'), /^Use the settings in "b\.json"\? What the file holds replaces what you have now\./);
});

// ---------- Revision round 1: page preferences and Your details ----------

test('page preferences are remembered apart from the settings, and a blocked storage is told', () => {
  const storage = fakeStorage({});
  assert.deepEqual(uiStore.loadPrefs(storage), {});
  assert.deepEqual(uiStore.savePrefs(storage, { setupDone: true }), { ok: true, problem: '' });
  assert.deepEqual(uiStore.loadPrefs(storage), { setupDone: true });
  assert.equal(quietly(() => uiStore.savePrefs(throwingStorage(), {})).problem, messages.ui.storageFailed());
  assert.deepEqual(quietly(() => uiStore.loadPrefs(fakeStorage({ 'stuckTool.prefs.v1': '[1,2' }))), {});
});

test('the first-visit card shows until she saves her details, while her email is missing or the old sample one', () => {
  assert.equal(uiStore.needsSetup(defaults, {}), true);
  assert.equal(uiStore.needsSetup(defaults, { setupDone: true }), false);
  const mine = uiStore.applyYourDetails(defaults, { name: ' Pat  Lee ', email: ' Pat@Acme.com ', company: 'Acme Plumbing' }).settings;
  assert.deepEqual(mine.company, { name: 'Acme Plumbing', officeManagerName: 'Pat Lee', officeManagerEmail: 'pat@acme.com' });
  assert.equal(uiStore.needsSetup(mine, {}), false);
  const blank = JSON.parse(JSON.stringify(defaults));
  blank.company.officeManagerEmail = '';
  assert.equal(uiStore.needsSetup(blank, {}), true);
  const realInFile = JSON.parse(JSON.stringify(defaults));
  realInFile.company.officeManagerEmail = 'pat@acme.com';
  assert.equal(uiStore.needsSetup(realInFile, {}), false, 'a real address set up in settings.js needs no card');
  const example = JSON.parse(JSON.stringify(defaults));
  example.company.officeManagerEmail = 'office@example.com';
  assert.equal(uiStore.needsSetup(example, {}), true, 'the old sample address, saved by an older version, still asks');
  const typed = uiStore.applyYourDetails(defaults, { email: 'ana@example.com' }).settings;
  assert.equal(uiStore.needsSetup(typed, {}), false, 'an example.com address she typed herself is hers');
  assert.equal(defaults.company.name, '', 'the settings passed in are not changed');
});

test('only the old sample address counts as not set; any address she types is used, example.com included', () => {
  for (const email of ['office@example.com', ' Office@Example.COM ']) assert.equal(uiStore.isOldSampleAddress(email), true, email);
  for (const email of ['ana@example.com', 'a@mail.example.org', 'pat@acme.com', '']) assert.equal(uiStore.isOldSampleAddress(email), false, email);
  const typed = uiStore.applyYourDetails(defaults, { email: 'ana@example.com' }).settings;
  assert.equal(uiStore.forRun(typed), typed, 'Setup, Settings and Check all use the address she typed');
  // Older versions saved office@example.com as hers; it is still treated as not set.
  const old = JSON.parse(JSON.stringify(defaults));
  old.company.officeManagerEmail = 'office@example.com';
  const run = uiStore.forRun(old);
  assert.equal(run.company.officeManagerEmail, '');
  assert.equal(old.company.officeManagerEmail, 'office@example.com', 'the settings passed in are not changed');
  const mine = uiStore.applyYourDetails(defaults, { email: 'pat@acme.com' }).settings;
  assert.equal(uiStore.forRun(mine), mine);
  const r = runSample(run);
  const noManager = r.lists.find((l) => l.isNoManager);
  assert.equal(noManager.email, null);
});

test('Your details: a wrong email is refused, blanks keep what was there', () => {
  assert.deepEqual(uiStore.applyYourDetails(defaults, { email: 'pat@' }), { problems: { email: messages.ui.emailLooksWrong('pat@') } });
  const nameOnly = uiStore.applyYourDetails(defaults, { name: 'Pat Lee', email: '', company: '' }).settings;
  assert.deepEqual(nameOnly.company, Object.assign({}, defaults.company, { officeManagerName: 'Pat Lee' }), 'the blank boxes keep what was there');
  assert.deepEqual(uiStore.applyYourDetails(defaults, { name: '', email: '', company: '' }), { empty: true }, 'all blank saves nothing (R2-16)');
});

test('settings saved by the first version load and upgrade', () => {
  const v1Overrides = { stages: defaults.stages.map(s => ({ key: s.key, label: s.label, turn: s.closed ? 'closed' : 'company', limitDays: s.key === 'new' ? 5 : s.limitDays })) };
  const combined = uiStore.combine(defaults, v1Overrides);
  const stage = combined.stages.find(s => s.key === 'new');
  assert.equal(stage.limitDays, 5);
  assert.equal(stage.reason, 'Nobody has reviewed this application');
  assert.equal(combined.stages.find(s => s.key === 'hired').closed, true);
  assert.deepEqual(checkSettings(combined), []);
});

// ---------- two tabs (QA-5) ----------

const DANA = { name: 'Dana Wu', aliases: [], email: 'dana@acme.test' };
const MIKE = { name: 'Mike Torres', aliases: [], email: 'mike@acme.test' };
function withChange(patch) { return mergeSettings(defaults, patch); }

test('rebase: tab A changes the company name while tab B saved two emails; both are kept', () => {
  const base = withChange({});
  const fresh = withChange({ managers: [DANA, MIKE] });
  const next = withChange({ company: { name: 'Acme Home Services' } });
  const merged = uiStore.rebase(base, next, fresh);
  assert.equal(merged.company.name, 'Acme Home Services');
  assert.deepEqual(merged.managers, [DANA, MIKE]);
  assert.deepEqual(checkSettings(merged), []);
});

test('rebase: managers go one by one: this tab\'s change, addition and removal land on the saved list', () => {
  const base = withChange({ managers: [DANA, MIKE] });
  const pat = { name: 'Pat Doe', aliases: [], email: 'pat@acme.test' };
  const fresh = withChange({ managers: [DANA, MIKE, pat] });                     // another tab added Pat
  const next = withChange({ managers: [Object.assign({}, DANA, { email: 'dana.wu@acme.test' })] }); // this tab changed Dana, removed Mike
  assert.deepEqual(uiStore.rebase(base, next, fresh).managers, [Object.assign({}, DANA, { email: 'dana.wu@acme.test' }), pat]);
});

test('rebase: nothing saved elsewhere means this tab\'s settings, unchanged; a value changed in both, this tab wins', () => {
  const base = withChange({});
  const next = withChange({ rules: { lookAheadDays: 5 } });
  assert.deepEqual(uiStore.rebase(base, next, base), next);
  const fresh = withChange({ rules: { lookAheadDays: 9, oldFileNoteDays: 6 } });
  const merged = uiStore.rebase(base, next, fresh);
  assert.equal(merged.rules.lookAheadDays, 5);
  assert.equal(merged.rules.oldFileNoteDays, 6);
});

// ---------- the sending record (revision 2) ----------

const { sendLog } = require('../src/send-log.js');

test('the sending record is saved under its own key and read back', () => {
  const storage = fakeStorage();
  assert.deepEqual(uiStore.loadSendLog(storage), { log: { runs: {} }, problem: '' });
  const run = { id: 'f1|2026-11-30', fileName: 'export.csv', asOf: '2026-11-30', readAt: '2026-11-30T10:40' };
  const log = sendLog.markSent(sendLog.emptyLog(), run, { manager: 'Dana Wu', email: 'd@x.com', isNoManager: false }, '2026-11-30T10:42');
  assert.deepEqual(uiStore.saveSendLog(storage, log), { ok: true, problem: '' });
  assert.ok('stuckTool.sendLog.v1' in storage.data);
  assert.ok(!('stuckTool.settings.v1' in storage.data), 'the settings are not touched');
  assert.deepEqual(uiStore.loadSendLog(storage), { log, problem: '' });
});

test('a sending record that can\'t be read starts empty, and she is told', () => {
  const broken = fakeStorage({ 'stuckTool.sendLog.v1': '{not json' });
  assert.deepEqual(quietly(() => uiStore.loadSendLog(broken)), { log: { runs: {} }, problem: messages.ui.sendLogUnreadable() });
  const wrongShape = fakeStorage({ 'stuckTool.sendLog.v1': '{"runs":[1,2]}' });
  assert.equal(quietly(() => uiStore.loadSendLog(wrongShape)).problem, messages.ui.sendLogUnreadable());
});

test('blocked or full storage: the ticks still work for now, and she is told they won\'t be kept', () => {
  assert.equal(quietly(() => uiStore.loadSendLog(throwingStorage())).problem, messages.ui.sendLogNotSaved());
  assert.deepEqual(quietly(() => uiStore.saveSendLog(throwingStorage(), sendLog.emptyLog())), { ok: false, problem: messages.ui.sendLogNotSaved() });
  assert.equal(uiStore.loadSendLog(null).problem, messages.ui.sendLogNotSaved());
  assert.equal(uiStore.saveSendLog(null, sendLog.emptyLog()).ok, false);
  assert.match(messages.ui.sendLogNotSaved(), /download the report or the spreadsheet/);
});

test('R2-16: details with nothing typed save nothing', () => {
  assert.deepEqual(uiStore.applyYourDetails(defaults, { name: ' ', email: '', company: '' }), { empty: true });
  assert.deepEqual(uiStore.applyYourDetails(defaults, {}), { empty: true });
  assert.ok(uiStore.applyYourDetails(defaults, { name: 'Pat' }).settings);
  assert.equal(require('../src/messages.js').messages.ui.setupEmpty(), 'Type your details first, or press Skip for now.');
});
