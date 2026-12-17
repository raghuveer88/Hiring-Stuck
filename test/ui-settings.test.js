'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { settingsView } = require('../ui/settings.js');
const { advancedView } = require('../ui/advanced.js');
const { mergeSettings, checkSettings } = require('../src/settings-tools.js');
const defaults = require('../settings.js');

const withManagers = mergeSettings(defaults, { managers: [
  { name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' },
  { name: 'Mike Torres', aliases: [], email: 'mike.torres@example.com' }
] });

function copy(x) { return JSON.parse(JSON.stringify(x)); }

test('list boxes split on commas and tidy each name', () => {
  assert.deepEqual(settingsView.splitList(' New,  Applied ,, '), ['New', 'Applied']);
  assert.deepEqual(settingsView.splitList(''), []);
  assert.equal(settingsView.joinList(['Status', 'Stage']), 'Status, Stage');
});

test('setPath and getPath reach into the settings', () => {
  const s = copy(defaults);
  settingsView.setPath(s, 'stages.2.limitDays', 3);
  assert.equal(settingsView.getPath(s, 'stages.2.limitDays'), 3);
  assert.equal(settingsView.getPath(s, 'email.nothing.here'), undefined);
});

test('readValue: a blank day limit is null (so the check names it), a bad number keeps the old one', () => {
  assert.equal(settingsView.readValue('limit', '', 7), null);
  assert.equal(settingsView.readValue('limit', '3', 7), 3);
  assert.equal(settingsView.readValue('number', '', 45), 45);
  assert.equal(settingsView.readValue('number', '-2', 45), 45);
  assert.equal(settingsView.readValue('number', '2.5', 45), 45);
  assert.equal(settingsView.readValue('bool', true), true);
  assert.deepEqual(settingsView.readValue('list', 'a, b'), ['a', 'b']);
});

test('a blank day limit is caught by the check before saving', () => {
  const s = copy(defaults);
  s.stages[settingsView.stageIndex(s, 'assessmentDone')].limitDays = settingsView.readValue('limit', '', 2);
  assert.deepEqual(checkSettings(s), ['The stage "Assessment done" needs a day limit.']);
});

test('blank new manager rows are not saved, and the new-row mark never is', () => {
  const tidy = settingsView.tidyManagers([
    { name: 'Dana Wu', aliases: [], email: 'd@x.com' },
    { name: '', aliases: [], email: '', isNew: true },
    { name: 'Ann Lee', aliases: [], email: '', isNew: true }
  ]);
  assert.deepEqual(tidy, [{ name: 'Dana Wu', aliases: [], email: 'd@x.com' }, { name: 'Ann Lee', aliases: [], email: '' }]);
});

test('the saved-settings line says where the settings come from', () => {
  assert.equal(settingsView.savedStatusText(false), 'Using <strong>settings from the file</strong> (settings.js). No changes saved yet.');
  assert.match(settingsView.savedStatusText(true), /your saved changes/);
});

test('Settings screen matches the mockup sections and wording', () => {
  const html = settingsView.settingsScreen({ draft: withManagers, hasOverrides: false });
  for (const text of [
    '<h1 class="h1-tight">Settings</h1>',
    'Changes are saved on this computer and used every time you run the tool.',
    'Download a backup', 'Load from a file', 'Reset to the file',
    'The name must match the export. Other spellings catch variants like "Mike T".',
    'Rows with a blank manager', 'Goes to you: office@example.com', 'Add a manager',
    'A candidate is stuck when they&#39;ve been in a status for more than this many days.',
    'Count weekends: <strong>Yes</strong> (calendar days)', 'Consider closing after: <strong>45 days</strong>',
    'Words in braces are filled in for each manager.',
    'Include "Coming up this week"', 'Include "Needs a check"', 'Skip managers with nothing to report',
    'Open advanced settings', 'Save changes'
  ]) assert.ok(html.includes(text) || html.includes(text.replace(/&#39;/g, "'")), 'missing: ' + text);
  assert.match(html, /aria-label="Email for Dana Wu" placeholder="name@company.com" value="dana.wu@example.com"/);
  assert.match(html, /data-bind="email.subject" data-kind="text" id="subject" value="Candidates waiting on a next step \(as of \{as_of_date\}\)"/);
});

test('Day limits: one row per status, the limit box edits its stage, closed ones are never stuck', () => {
  const html = settingsView.settingsScreen({ draft: defaults, hasOverrides: false });
  const doneIndex = settingsView.stageIndex(defaults, 'assessmentDone');
  assert.match(html, new RegExp('<th scope="row" class="medium">Assessment Completed</th><td>Assessment done</td><td><div class="days"><input class="f f-days" type="number" data-bind="stages.' + doneIndex + '.limitDays" data-kind="limit" aria-label="Day limit for Assessment Completed" min="0" value="2">'));
  assert.match(html, /<th scope="row" class="medium">Hired<\/th><td>Closed<\/td><td><span class="muted">Never stuck<\/span>/);
  assert.equal((html.match(/data-kind="limit"/g) || []).length, 6);
});

test('Settings shows save problems in plain words above the button', () => {
  const html = settingsView.settingsScreen({ draft: defaults, problems: ['The stage "Offer out" needs a day limit.'], problemIntro: "These settings weren't saved yet. Please fix:" });
  assert.match(html, /role="alert"><div>These settings weren&#39;t saved yet\. Please fix:<\/div><ul><li>The stage &quot;Offer out&quot; needs a day limit\.<\/li><\/ul>/);
});

test('Settings tells her when settings cannot be saved on this computer', () => {
  const html = settingsView.settingsScreen({ draft: defaults, storageProblem: 'Settings can\'t be saved on this computer.' });
  assert.match(html, /role="alert">Settings can&#39;t be saved on this computer\.<\/div>/);
});

test('Advanced screen has the six numbered sections and Always on', () => {
  const html = advancedView.advancedScreen({ draft: withManagers, jobRows: [{ job: 'Electrician', sendTo: '' }] });
  for (const text of [
    'Advanced settings', 'Changes here affect every run.',
    '1. Company', '2. Statuses and stages', '3. Reading the file', '4. Matching people and records', '5. Special rules',
    '6. Candidates with no hiring manager', 'Always on', 'Add a status', 'Cancel', 'Save changes',
    'A new status found in a file can also be added from the Check screen.',
    'Every row is counted. If the totals don&#39;t add up, Send is locked.'
  ]) assert.ok(html.includes(text) || html.includes(text.replace(/&#39;/g, "'")), 'missing: ' + text);
  assert.match(html, /value="Sample Home Services"/);
  assert.match(html, /aria-label="Names for Status" value="Status, Stage, Current Status"/);
  assert.match(html, /<span class="chip chip-turn-onPurpose">On hold \(stuck after 30 days\)<\/span>/);
  assert.match(html, /id="d-us" type="radio" name="dates" data-bind="dateOrder" data-kind="raw" value="monthFirst" checked/);
  assert.match(html, /<th scope="row" class="medium">Electrician<\/th>/);
  assert.match(html, /<option value="Dana Wu">Dana Wu<\/option>/);
});

test('Advanced: Hired has no spellings, Rejected keeps its "Withdrawn" spelling visible', () => {
  const html = advancedView.advancedScreen({ draft: defaults, jobRows: [] });
  assert.match(html, /<div class="status-name">Hired<\/div><span class="muted small-13">No other spellings<\/span>/);
  assert.match(html, /aria-label="Other spellings for Rejected" placeholder="None" value="Withdrawn"/);
});

test('Advanced: a new status row asks for its name, and a stage change redraws the row', () => {
  const s = copy(defaults);
  s.statuses.push({ name: '', aliases: [], stage: 'new', reason: '', action: '', isNew: true });
  const html = advancedView.advancedScreen({ draft: s, jobRows: [] });
  assert.match(html, new RegExp('data-bind="statuses.' + (s.statuses.length - 1) + '.name"'));
  assert.match(html, /aria-label="Stage for New candidate" data-redraw>/);
});

test('Advanced lists every field the tool reads', () => {
  assert.deepEqual(advancedView.FIELDS.map((f) => f.key), Object.keys(defaults.columns));
});
