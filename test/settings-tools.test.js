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
  assert.deepEqual(checkSettings(mergeSettings(defaults, { stages })), ['The stage "Offer out" needs a day limit.']);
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
