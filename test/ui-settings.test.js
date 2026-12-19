'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { settingsView } = require('../ui/settings.js');
const { uiStages } = require('../ui/stages.js');
const { advancedView } = require('../ui/advanced.js');
const { uiStore } = require('../ui/store.js');
const { mergeSettings, checkSettings } = require('../src/settings-tools.js');
const defaults = require('../settings.js');

const withManagers = mergeSettings(defaults, { managers: [
  { name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' },
  { name: 'Mike Torres', aliases: ['Mike T'], email: 'mike.torres@example.com' }
] });

function copy(x) { return JSON.parse(JSON.stringify(x)); }
function screen(draft, more) {
  return settingsView.settingsScreen(Object.assign({ draft: draft, hasOverrides: false, stagesHtml: uiStages.stagesSection(draft, {}) }, more));
}
function includesAll(html, texts) {
  for (const text of texts) assert.ok(html.includes(text) || html.includes(text.replace(/'/g, '&#39;')), 'missing: ' + text);
}

// ---------- form helpers ----------

test('list boxes split on commas and tidy each name', () => {
  assert.deepEqual(settingsView.splitList(' New,  Applied ,, '), ['New', 'Applied']);
  assert.deepEqual(settingsView.splitList(''), []);
  assert.equal(settingsView.joinList(['Status', 'Stage']), 'Status, Stage');
});

test('setPath and getPath reach into the settings', () => {
  const s = copy(defaults);
  settingsView.setPath(s, 'rules.oldFileNoteDays', 5);
  assert.equal(settingsView.getPath(s, 'rules.oldFileNoteDays'), 5);
  assert.equal(settingsView.getPath(s, 'email.nothing.here'), undefined);
});

test('readValue: anything but a whole number is null, so the check before saving names the box (QA-11)', () => {
  assert.equal(settingsView.readValue('limit', '', 7), null);
  assert.equal(settingsView.readValue('limit', '-3', 7), null);
  assert.equal(settingsView.readValue('limit', '1.5', 7), null);
  assert.equal(settingsView.readValue('limit', ' 3 ', 7), 3);
  assert.equal(settingsView.readValue('number', '', 45), null);
  assert.equal(settingsView.readValue('number', '-2', 45), null);
  assert.equal(settingsView.readValue('number', '2.5', 45), null);
  assert.equal(settingsView.readValue('number', '0', 45), 0);
  assert.equal(settingsView.readValue('bool', true), true);
  assert.deepEqual(settingsView.readValue('list', 'a, b'), ['a', 'b']);
});

test('"Count Saturdays and Sundays": ticked is calendar days, not ticked is working days', () => {
  assert.equal(settingsView.readValue('weekends', true), 'calendar');
  assert.equal(settingsView.readValue('weekends', false), 'working');
});

test('a blank day limit typed in a tile is caught by the check before saving', () => {
  const s = uiStages.setStageField(defaults, 'assessmentDone', 'limitDays', settingsView.readValue('limit', '', 2));
  assert.deepEqual(checkSettings(s), ['The stage "Assessment done" needs a day limit: a whole number of days, from 0 to 365.']);
});

test('blank new manager rows are not saved, and the new-row mark never is', () => {
  const tidy = settingsView.tidyManagers([
    { name: 'Dana Wu', aliases: [], email: 'd@x.com' },
    { name: '', aliases: [], email: '', isNew: true },
    { name: 'Ann Lee', aliases: [], email: '', isNew: true }
  ]);
  assert.deepEqual(tidy, [{ name: 'Dana Wu', aliases: [], email: 'd@x.com' }, { name: 'Ann Lee', aliases: [], email: '' }]);
});

// ---------- saving ----------

test('saving with nothing changed saves nothing, so the page still says "standard settings"', () => {
  const done = settingsView.finishDraft(copy(defaults), advancedView.jobRowsFor(defaults, []));
  assert.deepEqual(uiStore.diffSettings(defaults, done), {});
  assert.deepEqual(checkSettings(done), []);
});

test('saving tidies what was typed: stage names and wording, status names, lists, jobs', () => {
  const d = copy(defaults);
  d.stages[0].label = '  New   application ';
  d.stages[0].reason = ' Nobody has looked at it ';
  d.statuses[0].reason = '   ';
  d.statuses[1].action = ' Phone them ';
  d.columns.status = 'Status,  Stage ';
  d.managers = [{ name: ' Dana Wu ', aliases: 'Dana W, D Wu', email: ' dana@example.com ' }];
  const done = settingsView.finishDraft(d, [{ job: ' Electrician ', sendTo: 'Dana Wu' }, { job: 'Plumber', sendTo: '' }]);
  assert.equal(done.stages[0].label, 'New application');
  assert.equal(done.stages[0].reason, 'Nobody has looked at it');
  assert.equal('reason' in done.statuses[0], false, 'blank own wording is dropped, so the stage\'s is used');
  assert.equal(done.statuses[1].action, 'Phone them');
  assert.deepEqual(done.columns.status, ['Status', 'Stage']);
  assert.deepEqual(done.managers, [{ name: 'Dana Wu', aliases: ['Dana W', 'D Wu'], email: 'dana@example.com' }]);
  assert.deepEqual(done.noManager.perJob, { Electrician: 'Dana Wu' });
});

test('every email box is checked before saving, and a good one is tidied', () => {
  const s = copy(withManagers);
  s.managers[0].email = 'Dana <DANA.WU@example.com>';
  s.managers[1].email = 'mike at example';
  s.company.officeManagerEmail = 'office@example';
  const problems = settingsView.emailProblems(s);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /"mike at example" doesn't look like an email address/);
  assert.equal(s.managers[0].email, 'dana.wu@example.com');
});

test('the saved-settings line says where the settings come from, in plain words', () => {
  assert.equal(settingsView.savedStatusText(false), 'Using the <strong>standard settings</strong>. You haven\'t saved any changes yet.');
  assert.match(settingsView.savedStatusText(true), /your changes<\/strong>, saved in this browser/);
  assert.doesNotMatch(settingsView.savedStatusText(false) + settingsView.savedStatusText(true), /settings\.js/);
});

// ---------- the Settings screen ----------

test('Settings has its sections in order: your details, managers, hiring stages, emails, advanced', () => {
  const html = screen(withManagers);
  const order = ['id="details"', 'id="managers"', 'id="stages"', 'id="emails"', 'id="advanced"', 'data-action="settings-save"'].map((t) => html.indexOf(t));
  assert.ok(order.every((n) => n > 0), 'every section is there');
  assert.deepEqual(order, order.slice().sort((a, b) => a - b), 'in this order');
  const nav = html.slice(html.indexOf('class="side-nav"'), html.indexOf('</nav>'));
  assert.deepEqual([...nav.matchAll(/data-target="(\w+)"/g)].map((m) => m[1]), ['details', 'managers', 'stages', 'emails']);
  assert.match(nav, /data-screen="advanced">Advanced \(for setup\)</);
  assert.doesNotMatch(html, /Day limits|Company&#39;s turn|Candidate&#39;s turn/);
});

test('Your details: company, your name and your email, each saying what it is used for', () => {
  const html = screen(defaults);
  includesAll(html, [
    'Your details', 'Company name', 'Your name', 'Your email',
    'Each email ends by asking managers to reply to you by name.',
    'Email drafts are from this address, and the list of candidates with no hiring manager comes to it.'
  ]);
  // Empty to start with, and grey hints show what goes in: nothing made up looks like hers (QA-15).
  assert.match(html, /type="email" data-bind="company.officeManagerEmail" data-kind="text" id="om-email" placeholder="you@company.com" aria-describedby="om-email-hint" value=""/);
  assert.match(html, /data-bind="company.officeManagerName" data-kind="text" id="om-name" placeholder="For example: Nora Diaz" aria-describedby="om-name-hint" value=""/);
  assert.match(html, /data-bind="company.name" data-kind="text" id="co-name" placeholder="For example: Acme Home Services" aria-describedby="co-name-hint" value=""/);
  const mine = screen(mergeSettings(defaults, { company: { officeManagerName: 'Nora Diaz', officeManagerEmail: 'nora@acmehome.test' } }));
  assert.match(mine, /id="om-email" placeholder="you@company.com" aria-describedby="om-email-hint" value="nora@acmehome.test"/);
});

test('Managers: a row each with other spellings and email, then where "No manager" goes', () => {
  const html = screen(withManagers);
  includesAll(html, ['Write each name the way it appears in the Hiring Manager column of your file.', 'Rows with no hiring manager',
    'Goes to you: add your email under Your details', 'Add a manager']);
  assert.match(screen(mergeSettings(withManagers, { company: { officeManagerEmail: 'nora@acmehome.test' } })), /Goes to you: nora@acmehome\.test/);
  assert.match(html, /<span class="mgr-name-text">Dana Wu<\/span>/);
  assert.match(html, /aria-label="Other spellings for Mike Torres" placeholder="None" value="Mike T"/);
  assert.match(html, /aria-label="Email for Dana Wu" placeholder="name@company.com" value="dana.wu@example.com"/);
  const perJob = mergeSettings(withManagers, { noManager: { sendTo: 'perJob' } });
  assert.match(screen(perJob), /Goes to the person chosen for each job \(see Advanced\), or to you: add your email under Your details/);
});

test('Managers with none yet says how to add them', () => {
  includesAll(screen(defaults), ['No managers yet', 'Add them here, or type their emails on the Check screen after you upload a file.']);
  const s = copy(defaults);
  s.managers.push({ name: '', aliases: [], email: '', isNew: true });
  assert.match(screen(s), /data-bind="managers.0.name" data-kind="text" aria-label="Name in your file" placeholder="Name as in your file"/);
});

test('Emails: the template words explained, and each option in plain words', () => {
  const html = screen(defaults);
  includesAll(html, ['is the manager\'s first name', 'is the date the days are counted to', 'is your name',
    'What each email includes', '"Coming up this week"</strong>: candidates who will be stuck soon', 'How far ahead',
    '"Needs a check"</strong>: rows the tool couldn\'t judge, such as a missing date',
    'Skip managers with nothing to report</strong>, so nobody gets an empty email', 'Open advanced settings']);
  assert.match(html, /data-bind="email.subject" data-kind="text" id="subject" value="Candidates waiting on a next step \(as of \{as_of_date\}\)"/);
  assert.match(html, /data-bind="rules.lookAheadDays" data-kind="number" id="ahead" min="1" max="365" value="7"/);
});

test('the Hiring stages tiles sit between Managers and Emails', () => {
  const html = screen(defaults);
  assert.ok(html.indexOf('id="managers"') < html.indexOf('class="stage-flow"'));
  assert.ok(html.indexOf('class="stage-flow"') < html.indexOf('id="emails"'));
});

test('the save bar: "not saved yet" while typing, the saved line after saving', () => {
  assert.match(screen(defaults, { dirty: true }), /data-settings-note="dirty">.*Changes not saved yet\./s);
  const saved = screen(defaults, { saved: true });
  assert.match(saved, /data-settings-note="saved"><div class="saved-line" role="status">.*Saved in this browser on this computer\./s);
  assert.match(saved, /How saving works/);
  assert.match(screen(defaults), /data-settings-note=""><\/div><button type="button" class="btn btn-primary" data-action="settings-save">Save changes/);
  assert.equal(settingsView.noteMode({ saved: true, dirty: true }), 'saved');
});

test('Settings shows save problems in plain words above the bar', () => {
  const html = screen(defaults, { problems: ['The stage "Offer out" needs a day limit: a whole number of days, from 0 to 365.'], problemIntro: "These settings weren't saved yet. Please fix:" });
  assert.match(html, /role="alert"><div>These settings weren&#39;t saved yet\. Please fix:<\/div><ul><li>The stage &quot;Offer out&quot; needs a day limit: a whole number of days, from 0 to 365\.<\/li><\/ul>/);
});

test('Settings tells her when settings cannot be saved on this computer', () => {
  const html = screen(defaults, { storageProblem: 'Settings can\'t be saved on this computer.' });
  assert.match(html, /role="alert">.*Settings can&#39;t be saved on this computer\./s);
});

test('the top bar always explains saving, and says when a backup is downloading', () => {
  const plain = screen(defaults, {});
  assert.match(plain, /class="saved-bar"[\s\S]*<summary>How saving works<\/summary>/);
  assert.doesNotMatch(plain, /backup-done/);
  assert.match(screen(defaults, { backupDone: true }), /class="backup-done" role="status">The backup is downloading\./);
});

test('a backup that could not be read is shown beside the backup links', () => {
  assert.match(screen(defaults, { backupProblem: '"x.json" isn\'t a settings backup' }), /class="field-problem" role="alert">&quot;x\.json&quot; isn&#39;t a settings backup/);
});

// ---------- Advanced ----------

test('Advanced has only what is left, in five numbered sections', () => {
  const html = advancedView.advancedScreen({ draft: withManagers, jobRows: [] });
  const titles = [...html.matchAll(/<h2 id="[\w-]+">([^<]+)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(titles, ['1. Reading the file', '2. Matching people and records', '3. Special rules', '4. Candidates with no hiring manager', '5. Always on']);
  assert.doesNotMatch(html, /Company name|Statuses and stages|Add a status|data-bind="company\./);
  includesAll(html, ['Advanced settings', 'Changes here affect every run.', 'Cancel', 'Save changes',
    'Every row is counted. If the totals don\'t add up, Send is locked.']);
});

test('Advanced: the old-file warning is one plain sentence with its number', () => {
  const html = advancedView.advancedScreen({ draft: defaults, jobRows: [] });
  const sentence = html.slice(html.indexOf('<label class="inline-sentence"'), html.indexOf('</label>', html.indexOf('inline-sentence')))
    .replace(/<input[^>]*value="(\d+)"[^>]*>/, '[$1]').replace(/<[^>]+>/g, '');
  assert.equal(sentence, 'Warn me when the file looks old: when nothing in it changed in the last[3]days.');
  assert.match(html, /data-bind="rules.oldFileNoteDays" data-kind="number" id="oldfile" min="1" max="365" value="3"/);
});

test('Advanced: reading the file, column names and date order', () => {
  const html = advancedView.advancedScreen({ draft: defaults, jobRows: [] });
  includesAll(html, ['The tool finds each column by its name, so the columns can be in any order.', 'How to read a date like 11/12/2026',
    'Month first</strong>: 12 November, as usual in the US']);
  assert.match(html, /aria-label="Column names for Status" value="Status, Stage, Current Status"/);
  assert.match(html, /id="d-us" type="radio" name="dates" data-bind="dateOrder" data-kind="raw" value="monthFirst" checked/);
  assert.deepEqual(advancedView.FIELDS.map((f) => f.key), Object.keys(defaults.columns));
});

test('R2-14: Advanced marks Status date "Required", and Always on names its column', () => {
  const html = advancedView.advancedScreen({ draft: defaults, jobRows: [] });
  const statusDate = html.slice(html.indexOf('>Status date<'), html.indexOf('</div>', html.indexOf('>Status date<')));
  assert.match(statusDate, /<span class="badge badge-stuck">Required<\/span>/);
  assert.ok(html.includes('A file needs a Status column, a Status date column, and a name or an email column.'));
});

test('Advanced: matching is a plain sentence, and "further along" points to the stage order', () => {
  const html = advancedView.advancedScreen({ draft: defaults, jobRows: [] });
  includesAll(html, ['Rows with the same email address are the same person. Rows with no email are merged only when they are exact copies: two people can share a name, so the same name and job keeps both records, and the Check screen names them.',
    'The one further along the hiring stages, in their order on the Settings screen']);
  assert.doesNotMatch(html, /<select id="match"/, 'the menu with one choice is gone');
  assert.match(html, /id="c-far" type="radio" name="conflict" data-bind="matching.conflictKeep" data-kind="raw" value="furtherAlong" checked/);
  assert.ok(html.indexOf('id="c-far"') < html.indexOf('id="c-new"'), 'the standard choice comes first');
});

test('Advanced: the score rule names the stages it uses, by their names on the tiles', () => {
  const s = uiStages.renameStage(defaults, 'assessmentDone', 'Test finished');
  const html = advancedView.advancedScreen({ draft: s, jobRows: [] });
  assert.match(html, /whose stage is still "Assessment sent" is treated as "Test finished"/);
});

test('Advanced: jobs for "a chosen person" show only with that choice', () => {
  const rows = [{ job: 'Electrician', sendTo: '' }];
  assert.doesNotMatch(advancedView.advancedScreen({ draft: withManagers, jobRows: rows }), /data-job-send/);
  const perJob = mergeSettings(withManagers, { noManager: { sendTo: 'perJob' } });
  const html = advancedView.advancedScreen({ draft: perJob, jobRows: rows });
  assert.match(html, /<span class="medium">Electrician<\/span><select class="f" data-job-send="0"/);
  assert.match(html, /<option value="Dana Wu">Dana Wu<\/option>/);
  assert.match(html, /value="perJob" checked data-redraw>/);
});

test('jobRowsFor: jobs with no manager in the file, plus any already given a person, A to Z', () => {
  const s = mergeSettings(defaults, { noManager: { perJob: { Roofer: 'Dana Wu' } } });
  const records = [{ manager: '', job: 'Electrician' }, { manager: 'Dana Wu', job: 'Plumber' }, { manager: '', job: 'Electrician' }];
  assert.deepEqual(advancedView.jobRowsFor(s, records), [{ job: 'Electrician', sendTo: '' }, { job: 'Roofer', sendTo: 'Dana Wu' }]);
});

test('when saving fails, the saved line says the changes last until the page is closed (QA-27)', () => {
  assert.equal(settingsView.savedStatusText(true, true),
    'Using <strong>your changes</strong> until this page is closed. They aren\'t saved in this browser.');
  assert.match(settingsView.savedStatusText(true, false), /saved in this browser, and the standard settings/);
  assert.match(settingsView.savedStatusText(false, true), /standard settings/);
});
