'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { uploadView } = require('../ui/upload.js');
const { uiHtml } = require('../ui/html.js');
const { uiLayout } = require('../ui/layout.js');
const { runSample, runMessy } = require('../fixtures/run-sample.js');
const { messages } = require('../src/messages.js');
const defaultSettings = require('../settings.js');

const TODAY = { asOf: '2026-12-16', asOfLabel: 'Wed 16 Dec 2026', isToday: true, editing: false, busyText: '' };

function screen(extra) {
  return uploadView.uploadScreen(Object.assign({}, TODAY, extra || {}));
}

// Text from messages.js goes through esc() (an apostrophe becomes &#39;); fixed
// screen wording is written straight into the markup. Either form is fine.
function shown(text) {
  return uiHtml.esc(text);
}
function has(html, text) {
  return html.includes(text) || html.includes(shown(text));
}

test('esc makes file text safe to put in the page', () => {
  assert.equal(uiHtml.esc('<b>"O\'Brien" & co</b>'), '&lt;b&gt;&quot;O&#39;Brien&quot; &amp; co&lt;/b&gt;');
  assert.equal(uiHtml.esc(null), '');
  assert.equal(uiHtml.esc(47), '47');
});

test('upload screen: the heading, the drop zone and the privacy line', () => {
  const html = screen();
  for (const text of [
    "Find this week's stuck candidates",
    "Drop the export from Discovered. You'll see the results and fix anything flagged before any email goes out.",
    "Drop this week's Discovered export here",
    'CSV or Excel file',
    'Choose a file',
    'Change date',
    'Your file is read on this computer. Nothing is uploaded.'
  ]) assert.ok(has(html, text), 'missing: ' + text);
  assert.match(html, /accept="\.csv,\.xlsx,\.xls,text\/csv"/);
});

test('the whole drop zone opens the file picker, and the file input sits outside it', () => {
  const html = screen();
  assert.match(html, /<div class="dropzone" data-dropzone data-action="choose-file">/);
  const zoneEnds = html.indexOf('Choose a file</button></div>');
  assert.ok(zoneEnds > 0);
  assert.ok(html.indexOf('id="file-input"') > zoneEnds, 'a click on the input must not bubble into the zone');
});

test('date line: today in plain words, or the date she picked', () => {
  assert.equal(uploadView.dateText(TODAY), 'Days are counted up to today, Wed 16 Dec 2026.');
  const picked = { asOf: '2026-11-30', asOfLabel: 'Mon 30 Nov 2026', isToday: false };
  assert.equal(uploadView.dateText(picked), 'Days are counted up to Mon 30 Nov 2026 (a date you picked).');
  assert.match(uploadView.dateLine(TODAY), /Days are counted up to today, <strong>Wed 16 Dec 2026<\/strong>\./);
  assert.match(uploadView.dateLine(picked), /up to <strong>Mon 30 Nov 2026<\/strong> \(a date you picked\)\./);
  assert.match(uploadView.dateLine(picked), /data-action="date-edit">Change date</);
});

test('date line: while changing it, a date box with Cancel and Use this date', () => {
  const editing = uploadView.dateLine({ asOf: '2026-11-30', editing: true });
  assert.match(editing, /<label class="date-edit" for="as-of-input">/);
  assert.match(editing, /<input type="date" id="as-of-input" class="input date-input" value="2026-11-30"/);
  assert.match(editing, /data-action="date-cancel">Cancel</);
  assert.match(editing, /data-action="date-use">Use this date</);
});

test('while reading, the drop zone shows the row count message instead of the button', () => {
  const html = screen({ busyText: 'Reading 47 rows...' });
  assert.match(html, /role="status"/);
  assert.match(html, /Reading 47 rows\.\.\./);
  assert.match(html, /This can take a few seconds for a big file\./);
  assert.doesNotMatch(html, /Choose a file/);
});

test('how it works: three steps with the same numbers and names as the step bar', () => {
  const steps = uploadView.howSteps();
  assert.deepEqual(steps.map((s) => [s.number, s.title]), uiLayout.STEPS.map((s) => [s.number, s.label]));
  assert.deepEqual(steps.map((s) => s.text), [
    'Drop the export. The tool reads every row.',
    'See the totals and fix anything flagged.',
    "Copy each manager's list into an email and send it."
  ]);
  const html = screen();
  assert.match(html, /<h2 id="how-title" class="how-heading">How it works<\/h2>/);
  assert.match(html, /<span class="how-dot">1<\/span>[\s\S]*<span class="how-dot">2<\/span>[\s\S]*<span class="how-dot">3<\/span>/);
  assert.equal((html.match(/<svg/g) || []).length >= 6, true, 'each step has an icon');
});

// ---------- Set up once ----------

test('the setup card is left out when setup is null', () => {
  const html = screen({ setup: null });
  assert.doesNotMatch(html, /Set up once/);
  assert.doesNotMatch(html, /setup-email/);
});

test('the setup card: three boxes, why it matters, Save and Skip for now', () => {
  const html = screen({ setup: {} });
  assert.match(html, /<h2 id="setup-title">Set up once<\/h2>/);
  assert.ok(has(html, "Each manager's email is signed with your name, and candidates with no hiring manager come to your email."));
  assert.match(html, /You can change these later in Settings\./);
  for (const [id, label] of [['setup-name', 'Your name'], ['setup-email', 'Your email'], ['setup-company', 'Company name']]) {
    assert.match(html, new RegExp('<label class="field-label" for="' + id + '">' + label + '</label><input id="' + id + '"'));
  }
  assert.match(html, /id="setup-email" type="email"/);
  assert.match(html, /data-action="setup-save">Save</);
  assert.match(html, /data-action="setup-skip">Skip for now</);
  assert.ok(html.indexOf('Set up once') < html.indexOf('data-dropzone'), 'the card comes above the drop zone');
  assert.doesNotMatch(html, /aria-invalid/);
});

test('the setup card keeps what she typed, safely, and shows a bad email under its box', () => {
  const problem = messages.ui.emailLooksWrong('maria at work');
  const html = screen({ setup: { typed: { name: 'Maria "M" <Lopez>', email: 'maria at work', company: 'A & B' }, problems: { email: problem } } });
  assert.match(html, /id="setup-name" type="text" class="input" autocomplete="name" value="Maria &quot;M&quot; &lt;Lopez&gt;"/);
  assert.match(html, /value="A &amp; B"/);
  assert.match(html, /id="setup-email" type="email" class="input" autocomplete="email" value="maria at work" placeholder="you@company.com" aria-invalid="true" aria-describedby="setup-email-problem">/);
  assert.ok(html.includes('<div class="field-problem" id="setup-email-problem">' + shown(problem) + '</div>'));
  assert.equal((html.match(/aria-invalid/g) || []).length, 1, 'only the email box is marked');
});

test('the setup card shows a saving problem as an alert', () => {
  const html = screen({ setup: { problem: messages.ui.storageFailed() } });
  assert.ok(html.includes('role="alert">' + shown(messages.ui.storageFailed())));
});

test('after the setup is saved, the card is replaced by the saved line', () => {
  const html = screen({ setup: null, setupSaved: { done: true, ok: true, problem: '' } });
  assert.doesNotMatch(html, /Set up once/);
  assert.ok(html.includes(uiLayout.savedLine()));
  assert.match(html, /Saved in this browser on this computer\./);
  assert.match(html, /How saving works/);
});

test('if the setup could not be saved, the problem shows once, never twice', () => {
  const failed = messages.ui.storageFailed();
  const alone = screen({ setupSaved: { done: true, ok: false, problem: failed } });
  assert.equal(alone.split(shown(failed)).length - 1, 1);
  assert.doesNotMatch(alone, /Saved in this browser/);
  const blocked = messages.ui.storageUnavailable();
  const twice = screen({ settingsProblem: blocked, setupSaved: { done: true, ok: false, problem: blocked } });
  assert.equal(twice.split(shown(blocked)).length - 1, 1, 'the saved-settings warning already says it');
});

test('a saved-settings problem is shown on the Upload screen, and nothing extra shows without one', () => {
  const problem = messages.ui.storageUnreadable();
  const withProblem = screen({ settingsProblem: problem });
  assert.match(withProblem, /class="notice notice-problem" role="alert"/);
  assert.ok(withProblem.includes(shown(problem)));
  assert.doesNotMatch(screen(), /role="alert"/);
});

// ---------- This file can't be used yet ----------

test('error screen for a file with no Status column: the problem, the columns, what to do', () => {
  const fatal = runMessy('no-status-column.csv', defaultSettings).fatal;
  const html = uploadView.errorScreen({ fatal: fatal, fileName: 'export-14-dec.csv' });
  for (const text of [
    "This file can't be used yet",
    'Nothing has been checked or sent. Fix the file and try again.',
    'The file has no Status column',
    "Without each candidate's status, the tool can't tell who is stuck.",
    'Columns found in export-14-dec.csv',
    'Names the tool looked for',
    'What to do',
    'The tool also stops, with its own message, when'
  ]) assert.ok(has(html, text), 'missing: ' + text);
  for (const name of ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status Date']) {
    assert.ok(html.includes('<li class="fatal-name">' + name + '</li>'), 'missing column ' + name);
  }
  for (const name of ['Status', 'Stage', 'Current Status']) assert.ok(html.includes('<li class="fatal-name">' + name + '</li>'));
  assert.match(html, /<span class="fatal-step-num" aria-hidden="true">1<\/span><span>Export again from Discovered, with the Status column included\.<\/span>/);
  assert.match(html, /<span class="fatal-step-num" aria-hidden="true">2<\/span>/);
  assert.match(html, /role="alert"/);
});

test('R2-14: the "also stops" list names a missing Status date column', () => {
  const html = uploadView.errorScreen({ fatal: messages.fatal.empty('week.csv'), fileName: 'week.csv' });
  assert.ok(html.includes('it has no Status date column'));
});

test('error screen buttons: Try another file always, Open Settings when a column is missing', () => {
  const columns = uploadView.errorScreen({ fatal: runMessy('no-status-column.csv', defaultSettings).fatal, fileName: 'a.csv' });
  assert.match(columns, /data-action="start-over">[\s\S]*?Try another file<\/button>/);
  assert.match(columns, /data-action="go" data-screen="settings">[\s\S]*?Open Settings<\/button>/);
  const empty = uploadView.errorScreen({ fatal: messages.fatal.empty('week.csv'), fileName: 'week.csv' });
  assert.match(empty, /Try another file/);
  assert.doesNotMatch(empty, /Open Settings/, 'Settings cannot fix an empty file');
});

test('error screen without column lists (an empty file) leaves the two boxes out', () => {
  const html = uploadView.errorScreen({ fatal: messages.fatal.empty('week.csv'), fileName: 'week.csv' });
  assert.match(html, /The file is empty/);
  assert.doesNotMatch(html, /Columns found in/);
});

test('error screen escapes the file name and the column names', () => {
  const fatal = messages.fatal.noStatusColumn(['<b>Name</b>', 'E&mail'], ['Status']);
  const html = uploadView.errorScreen({ fatal: fatal, fileName: '<img src=x>.csv' });
  assert.match(html, /Columns found in &lt;img src=x&gt;\.csv/);
  assert.match(html, /<li class="fatal-name">&lt;b&gt;Name&lt;\/b&gt;<\/li>/);
  assert.match(html, /<li class="fatal-name">E&amp;mail<\/li>/);
  assert.doesNotMatch(html, /<img|<b>/);
});

test('an unexpected problem shows plain words, never error details', () => {
  const html = uploadView.errorScreen({ fatal: messages.fatal.unexpected('week.csv'), fileName: 'week.csv', unexpected: true });
  assert.match(html, /Something went wrong while checking the file/);
  assert.match(html, /send the file to whoever set up this tool/);
  assert.match(html, /Try another file/);
  assert.doesNotMatch(html, /Open Settings/);
  assert.doesNotMatch(html, /The tool also stops/);
  assert.doesNotMatch(html, /Error:|TypeError|\bat \S+:\d+|undefined|null/);
});

// ---------- the page path ----------

test('the page path: the real sample reads and checks as the Check screen expects', () => {
  const result = runSample(defaultSettings);
  assert.equal(result.fatal, null);
  assert.equal(result.rowsRead, 47);
  assert.equal(result.totals.balanced, true);
  assert.equal(result.lists[0].actNow[0].records[0], result.records.find((r) => r.row === result.lists[0].actNow[0].records[0].row));
});

test('the page path: a file with no Status column gives the plain problem', () => {
  const result = runMessy('no-status-column.csv', defaultSettings);
  assert.equal(result.fatal.problem, 'The file has no Status column');
});

test('the page path: saved manager emails reach the lists on a re-run', () => {
  const settings = Object.assign({}, defaultSettings, { managers: [{ name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' }] });
  const result = runSample(settings);
  const dana = result.lists.find((l) => l.manager === 'Dana Wu');
  assert.equal(dana.email, 'dana.wu@example.com');
  assert.equal(dana.noEmailYet, false);
  assert.deepEqual(result.unknownManagers, ['Mike Torres']);
});

// ---------- QA round ----------

test('Upload: "Dates in my file are written", month first unless she chose day first (QA-2)', () => {
  const html = screen();
  assert.match(html, /<span class="date-order-label" id="date-order-label">Dates in my file are written<\/span>/);
  assert.match(html, /id="date-order-month" name="date-order" value="monthFirst" checked>/);
  assert.match(html, /id="date-order-day" name="date-order" value="dayFirst">/);
  assert.match(html, /Month first <span class="date-order-example">11\/25\/2026<\/span>/);
  assert.match(html, /Day first <span class="date-order-example">25\/11\/2026<\/span>/);
  assert.match(html, /The tool remembers your choice\./);
  assert.match(screen({ dateOrder: 'dayFirst' }), /value="dayFirst" checked>/);
  assert.doesNotMatch(screen({ dateOrder: 'dayFirst' }), /value="monthFirst" checked>/);
  assert.match(screen({ dateOrderProblem: 'It could not be saved.' }), /notice-problem[^]*It could not be saved\./);
  // The choice sits in the upload card, just under the date line.
  assert.ok(html.indexOf('class="date-line"') < html.indexOf('class="date-order"'));
  assert.ok(html.indexOf('class="date-order"') < html.indexOf('class="privacy"'));
});

test('Upload: an empty date box stays open and says what to do (QA-20)', () => {
  const html = screen({ editing: true, dateProblem: messages.ui.emptyDate() });
  assert.match(html, /id="as-of-input"[^>]*aria-invalid="true" aria-describedby="as-of-problem"/);
  assert.match(html, /id="as-of-problem" role="alert">The date box was empty\. Pick a date, or press Cancel to keep the date you had\.</);
  assert.doesNotMatch(screen({ editing: true }), /as-of-problem/);
});
