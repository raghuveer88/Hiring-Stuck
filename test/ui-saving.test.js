'use strict';
// Saving settings on the page (ui/app-saving.js), run in Node with a fake browser storage.
const test = require('node:test');
const assert = require('node:assert/strict');

const engine = require('../src/index.js');
const { uiStore } = require('../ui/store.js');
const { uiSaving } = require('../ui/app-saving.js');

const ns = Object.assign({}, engine, { uiStore });

// The page logs each failed save to the console, for whoever looks into it.
// Here that would print stack traces into the test output, so it is kept instead.
const logged = [];
const realError = console.error;
test.before(() => { console.error = function () { logged.push(Array.from(arguments)); }; });
test.after(() => {
  console.error = realError;
  assert.ok(logged.length > 0, 'the failed saves were logged, not dropped');
});

// A storage that reads, and can be made full: setItem then throws, as a full browser does.
// removeItem still works when full, as in a real browser.
function fakeStorage() {
  const data = {};
  const s = {
    full: false,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { if (s.full) throw new Error('QuotaExceededError'); data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
    data
  };
  return s;
}

function page(storage) {
  const saved = uiStore.load(storage);
  const settings = uiStore.combine(engine.defaultSettings, saved.overrides);
  const state = { overrides: saved.overrides, settings, savedSettings: settings, prefs: {}, storageProblem: saved.problem };
  const saving = uiSaving.install({ ns, state, storage, root: {}, render() {}, rerun() {} });
  return { state, saving };
}

test('R2-2: with storage full, her details are kept, and the page never says Saved', () => {
  const storage = fakeStorage();
  storage.full = true;
  const { state, saving } = page(storage);
  const first = saving.saveYourDetails({ name: 'Pat Office', email: 'pat@acme-homes.test', company: 'Acme Home Services' });
  assert.equal(first.ok, false, 'the set-up card could not be saved');
  assert.equal(state.settings.company.officeManagerName, 'Pat Office', 'but works until the page is closed');
  const next = JSON.parse(JSON.stringify(state.settings));
  next.company.officeManagerEmail = 'pat.office@acme-homes.test';
  const outcome = saving.applySettings(next);
  assert.equal(outcome.ok, false, 'a failed save is never "Saved"');
  assert.equal(outcome.problem, engine.messages.ui.storageFailed());
  assert.equal(state.settings.company.officeManagerName, 'Pat Office', 'her name is not blanked');
  assert.equal(state.settings.company.name, 'Acme Home Services');
  assert.equal(state.settings.company.officeManagerEmail, 'pat.office@acme-homes.test');
  assert.ok(Object.keys(state.overrides).length, 'her changes are still changes, so Settings says they aren\'t saved');
});

test('R2-2: "Save emails" with storage full keeps her set-up details too', () => {
  const storage = fakeStorage();
  storage.full = true;
  const { state, saving } = page(storage);
  saving.saveYourDetails({ name: 'Pat Office', email: 'pat@acme-homes.test', company: 'Acme Home Services' });
  const out = saving.saveFixes({ emails: { 'Dana Wu': 'dana.wu@acme-homes.test' }, stages: {} });
  assert.equal(out.ok, false);
  assert.equal(state.settings.company.officeManagerName, 'Pat Office');
  assert.equal(state.settings.managers.find((m) => m.name === 'Dana Wu').email, 'dana.wu@acme-homes.test');
});

test('two tabs still work: what another tab saved is kept, with this tab\'s change on top (QA-5)', () => {
  const storage = fakeStorage();
  const a = page(storage);
  const b = page(storage);
  a.saving.saveFixes({ emails: { 'Dana Wu': 'dana.wu@acme-homes.test' }, stages: {} });
  const next = JSON.parse(JSON.stringify(b.state.settings));
  next.rules.considerClosingAfterDays = 20;
  assert.equal(b.saving.applySettings(next).ok, true);
  assert.equal(b.state.settings.managers.find((m) => m.name === 'Dana Wu').email, 'dana.wu@acme-homes.test', 'tab A\'s email survives');
  assert.equal(b.state.settings.rules.considerClosingAfterDays, 20);
});

test('R2-16: Save on an empty set-up card saves nothing, and set-up is not marked done', () => {
  const storage = fakeStorage();
  const { state, saving } = page(storage);
  const before = JSON.stringify(state.settings);
  assert.deepEqual(saving.saveYourDetails({ name: '', email: '  ', company: '' }), { ok: false, empty: true });
  assert.equal(JSON.stringify(state.settings), before);
  assert.notEqual((state.prefs || {}).setupDone, true);
});
