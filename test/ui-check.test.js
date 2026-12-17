'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { checkView } = require('../ui/check.js');
const { uiPreview } = require('../ui/preview.js');
const fixtures = require('../fixtures/result-sample.js');
const normalize = require('../src/normalize.js');
const settings = require('../settings.js');

// The date stand-ins (UTC only) until src/dates.js is merged in.
const dates = uiPreview.makeEngine(Object.assign({ fixtures: fixtures }, normalize));

function sample() {
  return dates.run({ fileName: 'export-30-nov.csv', table: [], asOf: '2026-11-30', settings: settings });
}

test('the six tiles match the mockup', () => {
  const tiles = checkView.tiles(sample(), settings).map((t) => [t.label, t.count, t.sub]);
  assert.deepEqual(tiles, [
    ['Stuck', 22, "on managers' lists"],
    ['Coming up', 11, 'stuck within 7 days'],
    ['Needs a check', 5, 'status date missing'],
    ['Fine for now', 2, 'counted only'],
    ['Closed', 4, 'rejected'],
    ['Set aside', 3, '1 copy, 2 older records']
  ]);
});

test('tile subtitles change with the file', () => {
  const r = sample();
  r.records.find((x) => x.group === 'closed').stage = 'hired';
  r.records.find((x) => x.group === 'needsCheck').checkReason = 'no status';
  r.setAside = r.setAside.filter((s) => s.reason === 'exact-copy');
  const subs = checkView.tiles(r, settings).map((t) => t.sub);
  assert.equal(subs[2], 'see Things to know');
  assert.equal(subs[4], '1 hired, 3 rejected');
  assert.equal(subs[5], '1 copy');
});

test('the totals add up to the rows read, and the badge says so', () => {
  const r = sample();
  assert.equal(checkView.accountedFor(r.totals), r.rowsRead);
  assert.deepEqual(checkView.balance(r), { ok: true, text: 'All 47 rows accounted for' });
});

test('when the totals do not add up the badge says so in plain words', () => {
  const r = sample();
  r.totals.balanced = false;
  r.totals.stuck = 21;
  const b = checkView.balance(r);
  assert.equal(b.ok, false);
  assert.equal(b.text, "The totals don't add up: 47 rows were read but 46 are accounted for.");
  assert.match(checkView.checkScreen({ result: r, settings: settings, dates: dates }), /badge-bad/);
});

test('the Electrician rows table matches the mockup line for line', () => {
  const r = sample();
  const note = r.notes.find((n) => n.kind === 'noManager');
  const rows = checkView.noteRows(note, r, dates).map((x) => [x.row, x.name, x.status, x.where]);
  assert.deepEqual(rows, [
    [8, 'Rosa Smith', 'Offer Sent, 29 Nov', 'Coming up: stuck from Mon 7 Dec'],
    [10, 'Hana Smith', 'Assessment Completed, 21 Nov', 'Stuck: 9 days'],
    [18, 'Eli Garcia', 'Assessment Completed, 22 Nov', 'Stuck: 8 days'],
    [21, 'Lena Lee', 'Interview Scheduled, 20 Nov', 'Stuck: 10 days'],
    [22, 'Ben Kim', 'New candidate, 18 Nov', 'Stuck: 12 days'],
    [28, 'Pia Lopez', 'Interview Scheduled, 30 Nov', 'Fine for now'],
    [32, 'Hana Nguyen', 'New candidate, 15 Nov', 'Stuck: 15 days'],
    [35, 'Pia Lee', 'Assessment Completed, 30 Nov', 'Coming up: stuck from Thu 3 Dec'],
    [40, 'Ana Smith', 'Send Assessment, 26 Nov, score 72', 'Stuck: 4 days, status not updated'],
    [45, 'Eli Kim', 'Offer Sent, no date', 'Needs a check: status date missing']
  ]);
});

test('set-aside rows appear in the tables with where they went', () => {
  const r = sample();
  const conflicts = r.notes.find((n) => n.kind === 'conflicts');
  const rows = checkView.noteRows(conflicts, r, dates);
  assert.deepEqual(rows.map((x) => x.row), [6, 24, 25, 48]);
  assert.equal(rows[0].where, 'Set aside: older record, row 48 kept');
  assert.equal(rows[0].status, 'Interview Scheduled, 2026-11-17');
  const copy = checkView.noteRows(r.notes.find((n) => n.kind === 'exactCopy'), r, dates);
  assert.equal(copy.find((x) => x.row === 47).where, 'Set aside: exact copy of row 5');
});

test('a row that is neither kept nor set aside is a skipped blank line', () => {
  const rows = checkView.noteRows({ rows: [99] }, sample(), dates);
  assert.deepEqual(rows, [{ row: 99, name: '', status: '', where: 'Blank line, skipped' }]);
});

test('an unreadable date is shown as written, a missing name falls back to the email', () => {
  const r = sample();
  const rec = r.records[0];
  rec.statusDate = null; rec.statusDateText = '13/45/2026'; rec.name = ''; rec.group = 'needsCheck';
  rec.checkReason = 'status date "13/45/2026" can\'t be read';
  const [row] = checkView.noteRows({ rows: [rec.row] }, r, dates);
  assert.equal(row.name, rec.email);
  assert.equal(row.status, 'Interview Scheduled, "13/45/2026"');
  assert.equal(row.where, 'Needs a check: status date "13/45/2026" can\'t be read');
});

test('Things to know lists the mockup notes, without the "no email yet" note while Fix first asks', () => {
  const kinds = checkView.visibleNotes(sample()).map((n) => n.kind);
  assert.deepEqual(kinds, ['noManager', 'missingDates', 'scoreButNotDone', 'conflicts', 'exactCopy', 'alsoApplied']);
  const r = sample();
  r.unknownManagers = [];
  assert.ok(checkView.visibleNotes(r).some((n) => n.kind === 'unknownManager'));
});

test('Fix first asks for the two managers, as in the mockup', () => {
  const fix = checkView.fixFirst(sample(), settings);
  assert.equal(fix.intro, "Two managers have no email address yet. Add them once; they're saved for next time.");
  assert.deepEqual(fix.managers, ['Dana Wu', 'Mike Torres']);
  assert.equal(fix.button, 'Save emails');
  const html = checkView.checkScreen({ result: sample(), settings: settings, dates: dates });
  assert.match(html, /Dana Wu's email/);
  assert.match(html, /Mike Torres's email/);
  assert.match(html, /No unknown statuses in this file\./);
  assert.match(html, /placeholder="name@company.com"/);
});

test('Fix first offers a stage for each unknown status, and hides when nothing needs fixing', () => {
  const r = sample();
  r.unknownManagers = ['Mike Torres'];
  r.unknownStatuses = [{ status: 'Phone Screen', rows: [9, 4] }];
  const fix = checkView.fixFirst(r, settings);
  assert.equal(fix.intro, "One manager has no email address yet. Add it once; it's saved for next time.");
  assert.equal(fix.button, 'Save');
  assert.equal(fix.statuses[0].rowsText, 'Rows 4 and 9');
  const html = checkView.checkScreen({ result: r, settings: settings, dates: dates, fixView: { typed: { emails: {}, stages: { 'Phone Screen': 'new' } } } });
  assert.match(html, /New status "Phone Screen"/);
  assert.match(html, /<option value="new" selected>New application<\/option>/);
  assert.doesNotMatch(html, /No unknown statuses/);
  r.unknownManagers = []; r.unknownStatuses = [];
  assert.equal(checkView.fixFirst(r, settings), null);
  assert.doesNotMatch(checkView.checkScreen({ result: r, settings: settings, dates: dates }), /id="fix-title"/);
});

test('a wrong email is shown under its box and the typed text is kept', () => {
  const html = checkView.checkScreen({
    result: sample(), settings: settings, dates: dates,
    fixView: { typed: { emails: { 'Dana Wu': 'dana.example.com' }, stages: {} }, problems: { emails: { 'Dana Wu': 'bad' } } }
  });
  assert.match(html, /value="dana.example.com" aria-invalid="true"/);
  assert.match(html, /<div class="field-problem" id="fix-email-0-problem">bad<\/div>/);
});

test('the Check screen header line and buttons match the mockup', () => {
  const html = checkView.checkScreen({ result: sample(), settings: settings, dates: dates, asOfIsToday: false });
  assert.match(html, /Here&#39;s what the file shows|Here's what the file shows/);
  assert.match(html, /Read 47 rows from export-30-nov.csv/);
  assert.match(html, /Counting days up to <strong>Mon 30 Nov 2026<\/strong> \(you changed the date\)/);
  assert.match(html, /All 47 rows accounted for/);
  assert.match(html, /Things to know/);
  assert.match(html, /Show rows<\/span><span class="when-open">Hide rows/);
  assert.match(html, /data-action="start-over">Start over/);
  assert.match(html, /data-screen="send">Show the emails/);
});

test('a note opened before stays open after the screen is redrawn', () => {
  const html = checkView.checkScreen({ result: sample(), settings: settings, dates: dates, openNotes: { noManager: true } });
  assert.match(html, /<details class="note" data-note="noManager" open>/);
  assert.match(html, /<details class="note" data-note="missingDates">/);
});

test('names from the file are escaped in the tables', () => {
  const r = sample();
  r.records.find((x) => x.row === 8).name = '<img src=x onerror=alert(1)>';
  const html = checkView.checkScreen({ result: r, settings: settings, dates: dates });
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('after Fix first is saved and nothing is left to fix, a short line says it was saved', () => {
  const r = sample();
  r.unknownManagers = [];
  const html = checkView.checkScreen({ result: r, settings: settings, dates: dates, fixView: { saved: true } });
  assert.match(html, /role="status">.*Saved for next time\.<\/div>/);
  const failed = checkView.checkScreen({ result: r, settings: settings, dates: dates, fixView: { saved: false, saveProblem: 'Could not save.' } });
  assert.match(failed, /role="alert">Could not save\.<\/div>/);
});
