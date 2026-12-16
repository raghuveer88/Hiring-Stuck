'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { uploadView } = require('../ui/upload.js');
const { uiHtml } = require('../ui/html.js');
const { uiPreview } = require('../ui/preview.js');
const fixtures = require('../fixtures/result-sample.js');
const normalize = require('../src/normalize.js');
const { messages } = require('../src/messages.js');
const defaultSettings = require('../settings.js');

function previewEngine() {
  return uiPreview.makeEngine(Object.assign({ fixtures: fixtures }, normalize));
}

test('esc makes file text safe to put in the page', () => {
  assert.equal(uiHtml.esc('<b>"O\'Brien" & co</b>'), '&lt;b&gt;&quot;O&#39;Brien&quot; &amp; co&lt;/b&gt;');
  assert.equal(uiHtml.esc(null), '');
  assert.equal(uiHtml.esc(47), '47');
});

test('header: the current step is marked, earlier steps can be clicked, later ones cannot', () => {
  const html = uploadView.header({ companyName: 'Sample Home Services', current: 2 });
  assert.match(html, /aria-current="step"><span class="step-dot">2<\/span>Check/);
  assert.match(html, /data-action="go" data-screen="upload"/);
  assert.doesNotMatch(html, /data-screen="send"/);
  assert.match(html, /Sample Home Services/);
  assert.match(html, /Settings<\/button>/);
});

test('header on the Settings screens has a way back instead of the steps', () => {
  assert.match(uploadView.header({ companyName: 'X', back: 'steps' }), /Back to the steps/);
  assert.match(uploadView.header({ companyName: 'X', back: 'settings' }), /Back to Settings/);
  assert.doesNotMatch(uploadView.header({ companyName: 'X', back: 'steps' }), /aria-label="Steps"/);
});

test('header escapes the company name', () => {
  assert.match(uploadView.header({ companyName: 'A & <B>', current: 1 }), /A &amp; &lt;B&gt;/);
});

test('upload screen matches the mockup wording', () => {
  const html = uploadView.uploadScreen({ asOf: '2026-12-16', asOfLabel: 'Wed 16 Dec 2026', isToday: true, editing: false, busyText: '' });
  for (const text of [
    "Find this week's stuck candidates",
    "Drop this week's Discovered export here",
    'CSV or Excel file',
    'Choose a file',
    'Counting days up to <strong>Wed 16 Dec 2026</strong> <span class="muted">(today)</span>',
    'Change date',
    'Your file is read on this computer. Nothing is uploaded.',
    '1. Upload', '2. Check', '3. Send',
    "Copy each manager's list into an email and send it."
  ]) assert.ok(html.includes(text.replace(/'/g, "'")), 'missing: ' + text);
  assert.match(html, /accept="\.csv,\.xlsx,\.xls,text\/csv"/);
});

test('date line says when the date was changed, and offers a date box while changing it', () => {
  const changed = uploadView.dateLine({ asOf: '2026-11-30', asOfLabel: 'Mon 30 Nov 2026', isToday: false });
  assert.match(changed, /\(you changed the date\)/);
  const editing = uploadView.dateLine({ asOf: '2026-11-30', editing: true });
  assert.match(editing, /<input type="date" id="as-of-input" value="2026-11-30"/);
  assert.match(editing, /Use this date/);
});

test('while reading, the drop zone shows the row count message instead of the button', () => {
  const html = uploadView.uploadScreen({ asOf: '2026-12-16', asOfLabel: 'x', isToday: true, busyText: 'Reading 100,000 rows...' });
  assert.match(html, /role="status"/);
  assert.match(html, /Reading 100,000 rows\.\.\./);
  assert.doesNotMatch(html, /Choose a file/);
});

test('error screen for a file with no Status column matches the mockup', () => {
  const fatal = fixtures.fatalSample.fatal;
  const html = uploadView.errorScreen({ fatal: fatal, fileName: 'export-14-dec.csv' });
  for (const text of [
    "This file can&#39;t be used yet",
    'Nothing has been checked or sent. Fix the file and try again.',
    'The file has no Status column',
    'Without each candidate&#39;s status, the tool can&#39;t tell who is stuck.',
    'Columns found in export-14-dec.csv',
    'Candidate Name, Email, Job Title, Hiring Manager, Status Date, Assessment Score',
    'Names the tool looked for',
    'Status, Stage, Current Status',
    '<li>Export again from Discovered, with the Status column included.</li>',
    'Try another file', 'Open Settings',
    'The tool also stops, with its own message, when'
  ]) assert.ok(html.includes(text), 'missing: ' + text);
});

test('error screen without column lists (an empty file) leaves the two boxes out', () => {
  const html = uploadView.errorScreen({ fatal: messages.fatal.empty('week.csv'), fileName: 'week.csv' });
  assert.match(html, /The file is empty/);
  assert.doesNotMatch(html, /Columns found in/);
});

test('an unexpected problem shows plain words, never error details', () => {
  const html = uploadView.errorScreen({ fatal: messages.fatal.unexpected('week.csv'), fileName: 'week.csv', unexpected: true });
  assert.match(html, /Something went wrong while checking the file/);
  assert.match(html, /send the file to whoever set up this tool/);
  assert.doesNotMatch(html, /The tool also stops/);
  assert.doesNotMatch(html, /Error:|TypeError|\bat \S+:\d+|undefined|null/);
});

test('preview: any file shows the sample, a *nostatus* file shows the Status column problem', () => {
  const engine = previewEngine();
  const settings = defaultSettings;
  const read = engine.readFile('anything.csv');
  assert.equal(read.fatal, null);
  assert.equal(read.table.length - 1, 47);
  const result = engine.run({ fileName: 'anything.csv', table: read.table, asOf: '2026-12-16', settings: settings });
  assert.equal(result.rowsRead, 47);
  assert.equal(result.totals.balanced, true);
  assert.equal(result.lists[0].actNow[0].records[0], result.records.find((r) => r.row === result.lists[0].actNow[0].records[0].row));
  const fatal = engine.run({ fileName: 'export-NoStatus.csv', table: [], asOf: '2026-12-16', settings: settings });
  assert.equal(fatal.fatal.problem, 'The file has no Status column');
});

test('preview: saved manager emails reach the lists, as a re-run would', () => {
  const engine = previewEngine();
  const settings = Object.assign({}, defaultSettings, { managers: [{ name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' }] });
  const result = engine.run({ fileName: 'a.csv', table: [], asOf: '2026-11-30', settings: settings });
  const dana = result.lists.find((l) => l.manager === 'Dana Wu');
  assert.equal(dana.email, 'dana.wu@example.com');
  assert.equal(dana.noEmailYet, false);
  assert.deepEqual(result.unknownManagers, ['Mike Torres']);
});

test('preview date stand-ins use UTC maths', () => {
  const engine = previewEngine();
  assert.equal(engine.formatLong('2026-12-16'), 'Wed 16 Dec 2026');
  assert.equal(engine.formatShort('2026-11-30'), 'Mon 30 Nov');
  assert.equal(engine.formatDayMonth('2026-11-29'), '29 Nov');
  assert.match(engine.todayIso(), /^\d{4}-\d{2}-\d{2}$/);
});
