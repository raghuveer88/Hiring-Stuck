'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { buildReport } = require('../src/report.js');
const { resultSample, fatalSample } = require('../fixtures/result-sample.js');
const defaultSettings = require('../settings.js');

function fresh() { return JSON.parse(JSON.stringify(resultSample)); }
function escapeForCheck(text) { return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;'); }
// Text of a table row, with the tags removed: "<td>22</td><td>x</td>" -> "22|x"
function rowTexts(html) {
  return (html.match(/<tr[^>]*>.*?<\/tr>/g) || []).map((tr) => tr.replace(/<\/t[dh]><t[dh][^>]*>/g, '|').replace(/<[^>]+>/g, ''));
}

test('the report is a whole page with print styles and no outside links', () => {
  const html = buildReport(fresh(), defaultSettings);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /@media print\{/);
  assert.doesNotMatch(html, /https?:|<link|<script src|@import|url\(/);
});

test('it shows the date used, the file and the rows read', () => {
  const html = buildReport(fresh(), defaultSettings);
  assert.ok(html.includes('<title>Stuck candidates report, Mon 30 Nov 2026</title>'));
  // The standard settings have no company name (QA-15): the line starts with the date.
  assert.ok(html.includes('<p class="sub">Counted up to Mon 30 Nov 2026</p>'));
  const named = buildReport(fresh(), Object.assign({}, defaultSettings, { company: { name: 'Sample Home Services' } }));
  assert.ok(named.includes('Sample Home Services · Counted up to Mon 30 Nov 2026'));
  assert.ok(html.includes('File: export-30-nov.csv · 47 rows read'));
});

test('it shows the totals and that every row is accounted for', () => {
  const html = buildReport(fresh(), defaultSettings);
  assert.ok(html.includes('All 47 rows are accounted for.'));
  const rows = rowTexts(html);
  ['Stuck|23', 'Coming up this week|11', 'Needs a check|5', 'Fine for now|1', 'Closed (hired or rejected)|4',
    'Duplicate (exact copies, and second records for the same job)|3', 'Blank lines skipped|0', 'Rows read|47'].forEach((r) => {
    assert.ok(rows.includes(r), 'missing totals row ' + r);
  });
});

test('it shows each list with its counts', () => {
  const rows = rowTexts(buildReport(fresh(), defaultSettings));
  assert.ok(rows.includes('Dana Wu|No email address yet|12|5|2'));
  assert.ok(rows.includes('Mike Torres|No email address yet|5|4|2'));
  assert.ok(rows.includes('No manager (your own list)|No email address yet|6|2|1'));
});

test('every note is there, with its rows', () => {
  const result = fresh();
  const html = buildReport(result, defaultSettings);
  result.notes.forEach((n) => {
    assert.ok(html.includes(escapeForCheck(n.headline)), 'missing note: ' + n.headline);
    assert.ok(html.includes(escapeForCheck(n.text)), 'missing note text: ' + n.text);
  });
  // The no-manager note's text does not list its rows, so the report adds them.
  assert.ok(html.includes('Rows 8, 10, 18, 21, 22, 28, 32, 35, 40 and 45.'));
  // A note whose text already lists its rows does not list them twice.
  assert.equal(html.split('Rows 3, 4, 20, 45 and 46.').length - 1, 1);
});

test('every needs-check row and every set-aside row is listed', () => {
  const result = fresh();
  const rows = rowTexts(buildReport(result, defaultSettings));
  assert.ok(rows.includes('3|Lena Lee|HVAC Technician|Mike Torres|Interview Requested||status date missing'));
  assert.ok(rows.includes('45|Eli Kim|Electrician|No manager|Offer Sent||status date missing'));
  const checkRows = rows.filter((r) => /\|status date missing$/.test(r)).map((r) => Number(r.split('|')[0]));
  assert.deepEqual(checkRows, result.records.filter((r) => r.group === 'needsCheck').map((r) => r.row));
  assert.ok(rows.includes('48|Rosa Lopez|Plumber|' + result.setAside.find((s) => s.row === 48).status + '|' +
    result.setAside.find((s) => s.row === 48).statusDateText + '|Earlier stage, row 6 kept'));
  assert.ok(rows.some((r) => r.startsWith('24|Tara Reyes|') && r.endsWith('|Earlier stage, row 25 kept')));
  assert.ok(rows.some((r) => r.startsWith('47|Hana Lee|HVAC Technician|') && r.endsWith('|Exact copy of row 5')));
});

test('totals that do not add up are shown as a warning', () => {
  const result = fresh();
  result.totals.balanced = false;
  result.totals.stuck = 22;
  const html = buildReport(result, defaultSettings);
  assert.ok(html.includes("The totals don&#39;t add up: 47 rows were read but 46 are accounted for."));
  assert.ok(html.includes('class="box bad"'));
  assert.doesNotMatch(html, /are accounted for\.<\/p>/);
});

test('names are escaped', () => {
  const result = fresh();
  result.records.find((r) => r.row === 3).name = '<script>alert(1)</script> & "Lee"';
  const html = buildReport(result, defaultSettings);
  assert.doesNotMatch(html, /<script>alert/);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Lee&quot;'));
});

test('a file that could not be used shows the problem and what to do', () => {
  const html = buildReport(fatalSample, defaultSettings);
  assert.ok(html.includes("This file can&#39;t be used yet: The file has no Status column"));
  assert.ok(html.includes('Export again from Discovered, with the Status column included.'));
  assert.ok(html.includes('Columns in the file: Candidate Name, Email, Job Title, Hiring Manager, Status Date, Assessment Score'));
  assert.ok(html.includes('File: export-14-dec.csv · 0 rows read'));
});

// ---------- the sending record (revision 2) ----------

test('the Lists table says "Email address", not "Sent to", and has no Sent column without the record', () => {
  const html = buildReport(fresh(), defaultSettings);
  assert.ok(rowTexts(html).includes('List|Email address|Stuck|Coming up|Needs a check'));
  assert.doesNotMatch(html, /Sent to|marked as sent/);
});

test('from the page, each list says when it was sent, to which address and what it held, with a summary line', () => {
  const { sendLog } = require('../src/send-log.js');
  const result = fresh();
  const mike = result.lists.find((l) => l.manager === 'Mike Torres');
  const r = { id: 'f|2026-11-30', fileName: 'x.csv', asOf: '2026-11-30', readAt: '2026-11-30T10:40' };
  let log = sendLog.markSent(sendLog.emptyLog(), r, result.lists.find((l) => l.manager === 'Dana Wu'), '2026-11-30T10:42', defaultSettings);
  log = sendLog.markSent(log, r, Object.assign({}, mike, { email: 'old@x.com' }), '2026-12-01T08:05', defaultSettings);
  const html = buildReport(result, defaultSettings, { sent: sendLog.sentFor(log, r.id) });
  const rows = rowTexts(html);
  assert.ok(rows.includes('List|Email address|Stuck|Coming up|Needs a check|Sent'));
  assert.ok(rows.includes('Dana Wu|No email address yet|12|5|2|Mon 30 Nov 2026, 10:42: 12 stuck, 5 coming up, 2 need a check.'));
  assert.ok(rows.includes('Mike Torres|No email address yet|5|4|2|Tue 1 Dec 2026, 08:05, to old@x.com: 5 stuck, 4 coming up, 2 need a check. ' +
    'Changed since: the email address changed.'), 'the address it went to is kept');
  assert.ok(rows.includes('No manager (your own list)|No email address yet|6|2|1|Not marked as sent'));
  assert.ok(html.includes('<p class="sub">2 of 3 lists marked as sent. 1 of them has changed since it was sent.</p>'));
});

test('R2-10: with Coming up left out of the emails, the report leaves its count out too', () => {
  const off = Object.assign({}, defaultSettings, { email: Object.assign({}, defaultSettings.email, { includeComingUp: false }) });
  const rows = rowTexts(buildReport(fresh(), off, { sent: {} }));
  assert.ok(rows.includes('List|Email address|Stuck|Needs a check|Sent'));
  assert.ok(rows.includes('Dana Wu|No email address yet|12|2|Not marked as sent'));
});

test('a list with no email this week says so, and is not counted as unsent', () => {
  const result = fresh();
  result.lists[2].counts = { stuck: 0, comingUp: 0, needsCheck: 0 };
  const skip = Object.assign({}, defaultSettings, { email: Object.assign({}, defaultSettings.email, { skipEmpty: true }) });
  const all = { 'manager:dana wu': { name: 'Dana Wu', to: '', at: '2026-11-30T10:42' }, 'manager:mike torres': { name: 'Mike Torres', to: '', at: '2026-11-30T10:45' } };
  const html = buildReport(result, skip, { sent: all });
  assert.ok(rowTexts(html).includes('No manager (your own list)|No email address yet|0|0|0|No email this week'));
  assert.ok(html.includes('All 2 lists marked as sent.'));
});

// What sendLog.earlierRelated gives for another file counted up to this date, and for this file counted up to another.
const otherFile = { fileName: 'export.csv', readAt: '2026-11-30T09:00', asOf: '2026-11-30', sameFile: false,
  sent: [{ key: 'manager:dana wu', name: 'Dana Wu', to: '', at: '2026-11-30T09:05' }] };
const otherDate = { fileName: 'export-30-nov.csv', readAt: '2026-11-27T09:00', asOf: '2026-11-27', sameFile: true,
  sent: [{ key: 'manager:mike torres', name: 'Mike Torres', to: '', at: '2026-11-27T09:10' }] };

test('a list sent from another file for this same date is shown as sent, with that file', () => {
  const html = buildReport(fresh(), defaultSettings, { sent: {}, earlier: [otherFile] });
  assert.ok(rowTexts(html).includes('Dana Wu|No email address yet|12|5|2|Mon 30 Nov 2026, 09:05, from &quot;export.csv&quot;.'));
  assert.ok(html.includes('<p class="sub">0 of 3 lists marked as sent for this file. 1 more was marked as sent from another file for this same date: see when and from which file.</p>'));
});

test('sends of this same file for another date are named above the table, never shown as this date\'s', () => {
  const ticked = { 'no-manager': { name: 'No manager', to: '', at: '2026-11-30T10:50' } };
  const html = buildReport(fresh(), defaultSettings, { sent: ticked, earlier: [otherDate] });
  const rows = rowTexts(html);
  assert.ok(rows.includes('Mike Torres|No email address yet|5|4|2|Not marked as sent'), 'the 27 Nov list is not this list');
  assert.ok(rows.includes('No manager (your own list)|No email address yet|6|2|1|Mon 30 Nov 2026, 10:50.'), 'ticked for this date: its own time');
  assert.ok(html.includes('<p class="sub">1 of 3 lists marked as sent with days counted up to Mon 30 Nov 2026.</p><p class="sub">A list from this same file, with days counted up to Fri 27 Nov 2026, was marked as sent: ' +
    'Mike Torres (Fri 27 Nov 2026, 09:10). That list had different days and groups, so this record shows only what was marked as sent with days counted up to Mon 30 Nov 2026.</p>'));
  assert.doesNotMatch(buildReport(fresh(), defaultSettings, { sent: ticked, earlier: [otherFile] }), /different days and groups/);
});
