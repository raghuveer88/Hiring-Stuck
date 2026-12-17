'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { uiStore } = require('../ui/store.js');
const { mergeSettings, checkSettings } = require('../src/settings-tools.js');
const { messages } = require('../src/messages.js');
const defaults = require('../settings.js');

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

test('a stage picked for an unknown status saves a new status with that stage\'s wording', () => {
  const next = uiStore.applyFixFirst(defaults, { stages: { 'Phone Screen': 'new', 'Not picked': '' } });
  const added = next.statuses.filter((s) => s.name === 'Phone Screen');
  assert.deepEqual(added, [{
    name: 'Phone Screen', aliases: [], stage: 'new',
    reason: 'Nobody has reviewed this application', action: 'Review: send the assessment or reject'
  }]);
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
