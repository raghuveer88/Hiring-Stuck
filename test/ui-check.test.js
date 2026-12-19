'use strict';
// The Check screen: the head, the six totals, "Who gets which list", new statuses,
// the action bar and the screen as a whole, run against the real sample.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { checkView } = require('../ui/check.js');
const { engine, runSample, runMessy, runRowsWith } = require('../fixtures/run-sample.js');
// The mockups' company and office manager: the standard settings leave them empty (QA-15).
const settings = require('../src/settings-tools.js').mergeSettings(require('../settings.js'), { company: { name: 'Sample Home Services', officeManagerName: 'Office Manager', officeManagerEmail: 'office@example.com' } });

const SAMPLE_TABLE = engine.readFile('export-30-nov.csv', fs.readFileSync(path.join(__dirname, '..', 'samples', 'discovered-sample.csv')), settings).table;

function withSettings(patch) {
  return Object.assign(JSON.parse(JSON.stringify(settings)), patch);
}

function screen(extra) {
  const c = Object.assign({ result: runSample(settings), settings: settings, dates: engine, table: SAMPLE_TABLE, asOfIsToday: true }, extra);
  return checkView.checkScreen(c);
}

// ---------- the head ----------

test('the head says what was read, the date counted to, and that every row is accounted for', () => {
  const html = screen();
  assert.match(html, /<h1>Here's what the file shows<\/h1>/);
  assert.match(html, /47 rows read from <strong>export-30-nov\.csv<\/strong>/);
  assert.match(html, /Days counted up to <strong>Mon 30 Nov 2026<\/strong> \(today\)/);
  assert.match(html, /<span class="balance-ok" role="status">[^]*?All 47 rows accounted for<\/span>/);
  assert.match(screen({ asOfIsToday: false }), /Mon 30 Nov 2026<\/strong> \(a date you picked\)/);
  assert.equal(checkView.accountedFor(runSample(settings).totals), 47);
});

test('the head has a Change date link; an old file gets a warning at the top with a Change date button', () => {
  assert.match(screen(), /Days counted up to <strong>Mon 30 Nov 2026<\/strong> \(today\)<\/span><button type="button" class="link" data-action="date-edit">Change date<\/button>/);
  assert.doesNotMatch(screen(), /old export/);
  const old = screen({ result: runSample(settings, '2026-12-16') });
  const head = old.slice(0, old.indexOf('totals-wrap'));
  assert.match(head, /<div class="notice notice-warn" role="status">[^]*<strong>This file may be an old export\.<\/strong> Its latest status change is Mon 30 Nov, 16 days before Wed 16 Dec\.[^]*data-action="date-edit">[^]*Change date<\/button>/);
  assert.equal(old.split('old export').length - 1, 1, 'the warning is shown once, not again under Things to know');
  assert.doesNotMatch(screen({ result: runSample(settings, '2026-12-16'), asOfIsToday: false }), /old export/, 'a date she picked is not questioned again');
});

test('while she changes the date, the box starts at the file\'s latest change if the file looks old, else at the date counted to', () => {
  const html = screen({ result: runSample(settings, '2026-12-16'), editingDate: true });
  const head = html.slice(0, html.indexOf('totals-wrap'));
  assert.match(head, /<div class="check-date"><div class="date-line">[^]*<input type="date" id="as-of-input" class="input date-input" value="2026-11-30" required>/);
  assert.match(head, /<p class="date-hint">The box starts at the latest status change in the file, Mon 30 Nov 2026\. If you exported it on another day, pick that day\.<\/p>/);
  assert.match(screen({ result: runSample(settings, '2026-12-02'), editingDate: true }), /id="as-of-input" class="input date-input" value="2026-12-02"/);
  assert.match(head, /data-action="date-cancel">Cancel<\/button>[^]*data-action="date-use">Use this date<\/button>/);
  assert.doesNotMatch(head, /data-action="date-edit"/);
  assert.doesNotMatch(head, /old export/);
});

test('when the totals do not add up, a problem box says so and the bar says sending is locked', () => {
  const r = runSample(settings);
  r.totals.balanced = false;
  r.totals.stuck = 22;
  assert.deepEqual(checkView.balance(r), {
    ok: false,
    text: "The totals don't add up: 47 rows were read but 46 are accounted for.",
    detail: 'Sending is locked so nothing goes out with a candidate missing. Please send the file to whoever set up this tool.'
  });
  const html = screen({ result: r });
  assert.match(html, /class="notice notice-problem" role="alert">[^]*<strong>The totals don&#39;t add up: 47 rows were read but 46 are accounted for\.<\/strong> Sending is locked/);
  assert.doesNotMatch(html, /balance-ok/);
  assert.match(html, /<span class="action-bar-note">Sending is locked because the totals don&#39;t add up\./);
});

// ---------- the six totals ----------

test('the six totals and their sub-lines', () => {
  const list = checkView.totals(runSample(settings), settings).map((t) => [t.label, t.count, t.sub, t.filter]);
  assert.deepEqual(list, [
    ['Stuck', 23, "on this week's lists", 'stuck'],
    ['Coming up', 11, 'stuck in the next 7 days', 'comingUp'],
    ['Needs a check', 5, 'status date missing', 'needsCheck'],
    ['Fine for now', 1, 'not stuck yet, not emailed', 'fine'],
    ['Closed', 4, 'hired or rejected', 'closed'],
    ['Duplicate', 3, '1 exact copy, 2 records for the same job', 'setAside']
  ]);
});

test('the sub-lines change with the file', () => {
  const subs = (r) => checkView.totals(r, settings).map((t) => t.sub);
  assert.equal(subs(runMessy('bad-dates.csv', settings))[2], 'see below');
  assert.equal(subs(runMessy('unknown-status.csv', settings))[2], 'status not recognized');
  assert.equal(subs(runMessy('exact-copies.csv', settings))[5], '2 exact copies');
  assert.equal(subs(runMessy('conflicts.csv', settings))[5], '4 records for the same job');
  assert.deepEqual(subs(runMessy('two-jobs.csv', settings)).filter((s, i) => i === 2 || i === 5), ['none', 'none']);
  const oneDay = withSettings({ rules: Object.assign({}, settings.rules, { lookAheadDays: 1 }) });
  assert.equal(checkView.totals(runSample(oneDay), oneDay)[1].sub, 'stuck by tomorrow');
});

test('the totals are buttons that filter the table, in step with its chips', () => {
  let html = screen();
  assert.equal((html.match(/data-from="total"/g) || []).length, 6);
  assert.match(html, /<button type="button" class="total total-stuck" aria-pressed="false" data-action="check-filter" data-filter="stuck" data-from="total">/);
  assert.match(html, /Choose a total to see its rows in the Candidates table below\./);
  html = screen({ view: { filter: 'needsCheck' } });
  assert.match(html, /class="total total-check" aria-pressed="true" data-action="check-filter" data-filter="needsCheck" data-from="total"/);
  assert.match(html, /class="filter-chip chip-for-check" aria-pressed="true" data-action="check-filter" data-filter="needsCheck" data-from="chip"/);
  assert.equal((html.match(/aria-pressed="true"/g) || []).length, 2);
  assert.match(html, /Showing 1–5 of 5 rows under Needs a check\./);
  assert.match(screen({ view: { filter: 'nonsense' } }), /data-filter="all" data-from="chip">All/);
});

// ---------- who gets which list ----------

test('every list is shown, with what is on it and its email', () => {
  const people = checkView.whoGetsWhat(runSample(settings));
  assert.deepEqual(people.map((p) => [p.manager, p.isYou, p.email, p.chips.map((c) => c.text)]), [
    ['Dana Wu', false, '', ['12 stuck', '5 coming up', '2 need a check']],
    ['Mike Torres', false, '', ['5 stuck', '4 coming up', '2 need a check']],
    ['', true, 'office@example.com', ['6 stuck', '2 coming up', '1 needs a check']]
  ]);
  assert.equal(checkView.whyLine(people[2]), 'These Electrician candidates have no hiring manager in the file, so they come to you.');
  assert.equal(checkView.whyLine(people[0]), '');
});

test('missing emails are highlighted, and the No manager list says it comes to you', () => {
  const html = screen();
  assert.match(html, /<h2 id="who-title">[^]*Who gets which list<\/h2><p class="card-sub">Each person below gets one email with their own list\. 2 managers&#39; emails are missing\. Add them and save, and they are remembered next time\.<\/p>/);
  assert.match(html, /<li class="who-row who-row-missing"><div class="who-main"><div class="who-name">Dana Wu<\/div><div class="chips who-chips"><span class="chip chip-stuck">12 stuck<\/span>/);
  assert.match(html, /<label for="list-email-0" class="field-label">Email<span class="visually-hidden"> for Dana Wu<\/span><\/label>/);
  assert.match(html, /<input id="list-email-0" type="email" class="input who-input who-input-missing" placeholder="name@company.com"[^>]*data-list-email="Dana Wu" value="" aria-describedby="list-email-0-missing">/);
  assert.match(html, /<div class="who-missing" id="list-email-0-missing">[^]*?No email yet<\/div>/);
  assert.match(html, /<div class="who-name">You <span class="who-address">\(office@example\.com\)<\/span><\/div>/);
  assert.match(html, /These Electrician candidates have no hiring manager in the file, so they come to you\./);
  assert.match(html, /data-action="go" data-screen="settings">Change your email in Settings<\/button>/);
  assert.match(html, /data-action="check-save-emails">Save emails<\/button>/);
  assert.equal((html.match(/data-list-email=/g) || []).length, 2, 'no email box for her own list');
});

test('a known email is filled in with a tick; the sub-line counts what is still missing', () => {
  const known = withSettings({ managers: [{ name: 'Dana Wu', aliases: [], email: 'dana@example.com' }] });
  let html = screen({ result: runSample(known), settings: known });
  assert.match(html, /<input id="list-email-0" type="email" class="input who-input"[^>]*data-list-email="Dana Wu" value="dana@example\.com">/);
  assert.match(html, /<span class="who-tick">[^]*?Saved address<\/span>/);
  assert.match(html, /1 manager&#39;s email is missing\. Add it and save, and it is remembered next time\./);
  const all = withSettings({ managers: [{ name: 'Dana Wu', aliases: [], email: 'dana@example.com' }, { name: 'Mike Torres', aliases: [], email: 'mike@example.com' }] });
  html = screen({ result: runSample(all), settings: all });
  assert.match(html, /Each person below gets one email with their own list\. Every email address is filled in\./);
  assert.doesNotMatch(html, /No email yet/);
});

test('what she typed stays after a redraw, and a changed email loses its tick', () => {
  const known = withSettings({ managers: [{ name: 'Dana Wu', aliases: [], email: 'dana@example.com' }] });
  const html = screen({ result: runSample(known), settings: known, view: { typed: { emails: { 'Dana Wu': 'dana.wu@example.com', 'Mike Torres': 'mi' } } } });
  assert.match(html, /data-list-email="Dana Wu" value="dana\.wu@example\.com">/);
  assert.match(html, /data-list-email="Mike Torres" value="mi" aria-describedby/);
  assert.doesNotMatch(html, /who-tick/);
});

test('a wrong email shows its sentence under its box', () => {
  const html = screen({ view: { typed: { emails: { 'Dana Wu': 'dana.example.com' } }, problems: { emails: { 'Dana Wu': '"dana.example.com" doesn\'t look like an email address. Check it and try again.' } } } });
  assert.match(html, /value="dana\.example\.com" aria-invalid="true" aria-describedby="list-email-0-problem">/);
  assert.match(html, /<div class="field-problem" id="list-email-0-problem">&quot;dana\.example\.com&quot; doesn&#39;t look like an email address\. Check it and try again\.<\/div>/);
});

test('after saving: the saved line, then the backup tip; or the problem if saving failed', () => {
  let html = screen({ view: { emailsSaved: true }, backupTip: true });
  assert.match(html, /<div class="card-foot-note"><div class="saved-line" role="status">[^]*Saved in this browser on this computer\.[^]*How saving works/);
  assert.match(html, /Tip: download a backup of your settings, so you can get them back if this browser is ever cleared\./);
  assert.match(html, /data-action="backup-download">[^]*Download a backup<\/button>/);
  assert.match(html, /data-action="backup-tip-close">Not now<\/button>/);
  assert.doesNotMatch(screen({ view: { emailsSaved: true } }), /backup-tip-close/);
  html = screen({ view: { emailsSaved: false, emailsProblem: 'Your settings couldn\'t be saved just now.' } });
  assert.match(html, /<div class="field-problem" role="alert">Your settings couldn&#39;t be saved just now\.<\/div>/);
});

test('a list with nothing to act on says so; per-job lists say which jobs they also get', () => {
  const perJob = withSettings({ noManager: { sendTo: 'perJob', perJob: { Electrician: 'Dana Wu' } } });
  const people = checkView.whoGetsWhat(runSample(perJob));
  assert.deepEqual(people.map((p) => p.manager), ['Dana Wu', 'Mike Torres']);
  assert.equal(checkView.whyLine(people[0]), 'Also gets the Electrician candidates, because that job has no hiring manager in the file.');
  const r = runRowsWith([['Ann Fox', 'ann@example.com', 'Plumber', 'Mike Torres', 'Hired', '2026-11-28']], settings);
  assert.match(checkView.checkScreen({ result: r, settings: settings, dates: engine }), /<span class="chip chip-plain">Nothing on their list<\/span>/);
});

// ---------- new statuses ----------

test('new statuses get a stage picker each, and the card is hidden when there are none', () => {
  assert.doesNotMatch(screen(), /New statuses in this file/);
  const r = runMessy('unknown-status.csv', settings);
  const html = checkView.checkScreen({ result: r, settings: settings, dates: engine, view: { typed: { stages: { 'Background Check': 'onHold' } } } });
  assert.match(html, /New statuses in this file<\/h2><p class="card-sub">The tool doesn&#39;t know this status yet, so its candidates are under &quot;Needs a check&quot;\. Pick the stage it belongs to, then save\. It is remembered next time\.<\/p>/);
  assert.match(html, /<label for="new-status-0" class="field-label">Background Check <span class="muted medium">\(Rows 2 and 3\)<\/span><\/label>/);
  assert.match(html, /<select id="new-status-0" class="input" data-new-status="Background Check"><option value="">Pick a stage<\/option><option value="new">New application \(New candidate, New, Applied\) · 7 days<\/option>/);
  assert.match(html, /<option value="onHold" selected>/);
  assert.match(html, /data-action="check-save-stages">Save stages<\/button>/);
  assert.match(html, /The status &quot;Background Check&quot; is new to the tool\./, 'its note stays under Things to know, with its rows');
});

test('two new statuses: the words are for more than one', () => {
  const r = runMessy('unknown-status.csv', settings);
  r.unknownStatuses.push({ status: 'Phone Screen', rows: [9, 4] });
  const html = checkView.checkScreen({ result: r, settings: settings, dates: engine });
  assert.match(html, /The tool doesn&#39;t know these statuses yet, so their candidates are under &quot;Needs a check&quot;\. Pick the stage each one belongs to, then save\. They are remembered next time\./);
  assert.match(html, /<label for="new-status-1" class="field-label">Phone Screen <span class="muted medium">\(Rows 4 and 9\)<\/span>/);
});

test('after the stages are saved, the card says every status has a stage', () => {
  const html = screen({ view: { stagesSaved: true } });
  assert.match(html, /New statuses in this file<\/h2><p class="card-sub">Every status in this file has a stage now\.<\/p>/);
  assert.match(html, /status-card[^]*Saved in this browser on this computer/);
  assert.doesNotMatch(html, /check-save-stages/);
});

// ---------- the whole screen ----------

test('the screen comes in order: head, totals, lists, things to know, candidates, then the action bar', () => {
  const html = screen();
  const order = ['<h1>', 'class="totals"', 'id="who-title"', 'id="know-title"', 'id="cand-title"', 'class="action-bar"'].map((s) => html.indexOf(s));
  assert.ok(order.every((at) => at >= 0), 'every part is there');
  assert.deepEqual(order.slice().sort((a, b) => a - b), order);
  assert.match(html, /<div class="action-bar"><span class="action-bar-note is-quiet">Nothing is sent yet\. Next you&#39;ll see each manager&#39;s email and send it yourself\.<\/span>/);
  assert.match(html, /data-action="check-start-over">Start over<\/button><button type="button" class="btn btn-primary" data-action="check-next">Next: the emails<svg/);
});

test('the old words are gone from the screen: no "Set aside", no "Fix first", no "Show the emails"', () => {
  // The notes' own sentences come from src/messages.js (main's file), so they are left out here.
  const html = (screen() + checkView.checkScreen({ result: runMessy('unknown-status.csv', settings), settings: settings, dates: engine }))
    .replace(/<span class="know-text">[^<]*<\/span>/g, '');
  assert.doesNotMatch(html, /Set aside|Fix first|Show the emails|Saved for next time/);
});

test('Things to know shows a card for each note, except the missing emails asked for above', () => {
  const html = screen({ view: { openCards: { 'alsoApplied-0': true } } });
  const cards = [...html.matchAll(/data-card="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(cards, ['noManager-0', 'missingDates-0', 'scoreButNotDone-0', 'conflicts-0', 'exactCopy-0', 'alsoApplied-0']);
  assert.match(html, /<details class="know-card" data-card="alsoApplied-0" open>/);
  assert.doesNotMatch(html, /have no email address yet/);
});

test('text from the file is escaped on the whole screen', () => {
  const bad = '<img src=x onerror=alert(1)>';
  const r = runRowsWith([
    [bad, 'a@example.com', bad, bad, bad, '2026-11-28'],
    ['Ann Fox', 'ann@example.com', 'Plumber', 'Mike "Q" Torres', 'New candidate', '2026-11-20']
  ], settings);
  r.fileName = bad + '.csv';
  const html = checkView.checkScreen({ result: r, settings: settings, dates: engine, view: { typed: { emails: { [bad]: bad } } } });
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /read from <strong>&lt;img src=x onerror=alert\(1\)&gt;\.csv<\/strong>/);
  assert.match(html, /data-list-email="&lt;img src=x onerror=alert\(1\)&gt;" value="&lt;img src=x onerror=alert\(1\)&gt;"/);
  assert.match(html, /data-new-status="&lt;img src=x onerror=alert\(1\)&gt;"/);
  assert.match(html, /data-list-email="Mike &quot;Q&quot; Torres"/);
});

test('a new status card says what to do when no stage fits, and links to Settings', () => {
  const html = screen({ result: runMessy('unknown-status.csv', settings), table: null });
  assert.match(html, /If no stage fits, add a new one in Settings, under Hiring stages, and put this status name on it\. <button type="button" class="link" data-action="check-open-stages">Open Hiring stages in Settings<\/button>/);
  assert.match(html, /<option value="offerOut">Offer out \(Offer Sent, Offer Made\) · 7 days<\/option>/);
  assert.match(html, /<option value="hired">Hired \(Hired\) · closed<\/option>/);
  assert.equal(checkView.stageOption({ label: 'Phone screen', statusNames: [], limitDays: 3 }), 'Phone screen · 3 days');
  assert.equal(checkView.stageOption({ label: 'New', statusNames: ['A', 'B', 'C', 'D'], limitDays: 1 }), 'New (A, B, C, …) · 1 day');
  assert.equal(checkView.stageOption({ label: 'Same day', statusNames: [], limitDays: 0 }), 'Same day · 0 days');
  assert.doesNotMatch(screen(), /If no stage fits/);
});

test('a typed address that is not saved yet says so under its box', () => {
  assert.equal(checkView.missingHint(''), 'No email yet');
  assert.equal(checkView.missingHint('  '), 'No email yet');
  assert.equal(checkView.missingHint('dana@acme.com'), 'Not saved yet. Save emails or Next will save it.');
  const html = screen({ view: { typed: { emails: { 'Dana Wu': 'dana@acme.com' } } } });
  assert.match(html, /value="dana@acme\.com"[^]*?<div class="who-missing" id="list-email-0-missing">[^]*?Not saved yet\. Save emails or Next will save it\.<\/div>/);
});

test('when her own email is not set, the sub-line says so too', () => {
  const people = [{ manager: 'Dana Wu', isYou: false, email: 'dana@acme.com' }, { manager: '', isYou: true, email: '' }];
  assert.equal(checkView.whoSub(people), 'Each person below gets one email with their own list. Your own email isn\'t set yet: add it in Settings.');
  people[0].email = '';
  assert.equal(checkView.whoSub(people), 'Each person below gets one email with their own list. 1 manager\'s email is missing. Add it and save, and it is remembered next time. Your own email isn\'t set yet: add it in Settings.');
});

// ---------- QA round: dates and files ----------

const freshView = require('../ui/check-actions.js').uiCheckActions.freshView;
const DAY_FIRST_ROWS = [
  ['Ann Ames', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '25/11/2026'],
  ['Bo Bell', 'bo@example.com', 'Plumber', 'Mike Torres', 'New candidate', '05/11/2026'],
  ['Cy Cole', 'cy@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-20']
];

test('a file that plainly writes dates day first gets a card at the top with one button; nothing switches by itself (QA-2)', () => {
  const result = runRowsWith(DAY_FIRST_ROWS, settings);
  assert.deepEqual(result.dateOrderHint, { order: 'dayFirst', example: '25/11/2026', count: 1 });
  assert.equal(result.records.find((r) => r.name === 'Bo Bell').statusDate, '2026-05-11');
  const html = screen({ result: result, table: null, view: freshView() });
  const head = html.slice(0, html.indexOf('class="totals')).replace(/&quot;/g, '"');
  assert.match(head, /This file seems to write dates day first, for example 25\/11\/2026\./);
  assert.match(head, /Right now they are read month first, so 1 date is under "Needs a check" and other days may be counted wrong\. Read the dates day first\?/);
  assert.match(head, /data-action="date-order-switch" data-order="dayFirst">[^]*Read dates day first<\/button>/);
  assert.doesNotMatch(html.slice(html.indexOf('id="know-title"')), /seems to write dates/);
});

test('after "Read dates day first" the card is gone and a line says what changed (QA-2)', () => {
  const dayFirst = withSettings({ dateOrder: 'dayFirst' });
  const after = runRowsWith(DAY_FIRST_ROWS, dayFirst);
  assert.equal(after.dateOrderHint, null);
  assert.equal(after.records.find((r) => r.name === 'Bo Bell').statusDate, '2026-11-05');
  const view = Object.assign(freshView(), { dateOrderSwitched: 'dayFirst' });
  const html = screen({ result: after, settings: dayFirst, table: null, view: view });
  assert.match(html, /id="date-order-note" tabindex="-1"><div class="notice notice-good"[^]*Dates are now read day first\. You can change this on the Upload screen\./);
  assert.doesNotMatch(html, /date-order-switch/);
  assert.doesNotMatch(screen({ result: after, settings: dayFirst, table: null, view: freshView() }), /date-order-note/);
});

test('the date label: today, a date she picked, or the day she dropped the file when the page stayed open (QA-3)', () => {
  assert.match(screen({ asOfIsToday: false, datePicked: false }), /Mon 30 Nov 2026<\/strong> \(the day you dropped the file\)/);
  assert.match(screen({ asOfIsToday: false, datePicked: true }), /Mon 30 Nov 2026<\/strong> \(a date you picked\)/);
  // Left open past midnight, the old-file warning still shows: she didn't pick the date.
  const old = runSample(settings, '2026-12-16');
  assert.match(screen({ result: old, asOfIsToday: false, datePicked: false }), /old export/);
  assert.doesNotMatch(screen({ result: old, asOfIsToday: false, datePicked: true }), /old export/);
});

test('a picked date over a year after the file asks if it is the date she meant (QA-20)', () => {
  const result = runSample(settings, '2099-01-01');
  const days = engine.daysBetween(result.newestDate, '2099-01-01').toLocaleString('en-US');
  const html = screen({ result: result, asOfIsToday: false, datePicked: true });
  assert.match(html, new RegExp('Is Thu 1 Jan 2099 the date you meant\\?</strong> It is ' + days + ' days after the latest status change in the file, ' + engine.formatLong(result.newestDate)));
  assert.match(html, /the date you meant[^]*data-action="date-edit"/);
  assert.doesNotMatch(screen({ result: runSample(settings, '2027-06-30'), asOfIsToday: false, datePicked: true }), /the date you meant/);
});

test('the date box on Check shows its problem too, and two dropped files get a line (QA-20, QA-26)', () => {
  assert.match(screen({ editingDate: true, dateProblem: 'The date box was empty. Pick a date, or press Cancel to keep the date you had.' }), /id="as-of-problem" role="alert">The date box was empty\. Pick a date/);
  const html = screen({ fileNote: 'Drop one file at a time. Only export-30-nov.csv was read.' });
  assert.match(html.slice(0, html.indexOf('class="totals')), /notice-info" role="status">[^]*Drop one file at a time\. Only export-30-nov\.csv was read\./);
});

test('the date order card comes before the old-file warning, which is wrong until the order is right', () => {
  const html = screen({ result: runRowsWith(DAY_FIRST_ROWS, settings, '2026-12-17'), table: null, view: freshView() });
  assert.ok(html.indexOf('seems to write dates') > 0 && html.indexOf('old export') > html.indexOf('seems to write dates'));
});

test('"Who gets which list" leaves out Coming up when the emails do (QA-6)', () => {
  const noComing = withSettings({ email: Object.assign({}, settings.email, { includeComingUp: false }) });
  const dana = checkView.whoGetsWhat(runSample(noComing), noComing).find((p) => p.manager === 'Dana Wu');
  assert.deepEqual(dana.chips.map((c) => c.text), ['12 stuck', '2 need a check']);
  assert.ok(checkView.whoGetsWhat(runSample(settings), settings).find((p) => p.manager === 'Dana Wu').chips.some((c) => /coming up/.test(c.text)));
});

test('while a typed address is refused, the line above says so instead of "Every email address is filled in" (QA-29)', () => {
  const people = [{ manager: 'Lee Park', email: 'lee@acme.test', isYou: false }, { manager: '', email: 'me@acme.test', isYou: true }];
  assert.match(checkView.whoSub(people, {}), /Every email address is filled in\./);
  const refused = checkView.whoSub(people, { 'Lee Park': '"lee@acme.test?bcc=x@y.test" doesn\'t look like an email address.' });
  assert.equal(refused, 'Each person below gets one email with their own list. 1 address needs fixing before it can be saved: see the message under the box.');
});

test('when the browser blocks saving, a known address is "in use for now, not saved" (QA-31b)', () => {
  const withDana = withSettings({ managers: [{ name: 'Dana Wu', aliases: [], email: 'dana@acme.test' }] });
  const result = runSample(withDana);
  assert.match(screen({ result: result, settings: withDana }), /<span class="visually-hidden">Saved address<\/span>/);
  const blocked = screen({ result: result, settings: withDana, storageProblem: 'Settings can\'t be saved on this computer.' });
  assert.match(blocked, /<span class="visually-hidden">Address in use for now, not saved<\/span>/);
  assert.doesNotMatch(blocked, /Saved address/);
});

test('a file with lists already marked as sent says so at the top of Check (revision 2)', () => {
  const text = 'You\'ve already marked 2 of 3 lists as sent for this file and date. The Send screen shows who\'s left.';
  const html = screen({ sentSoFar: text });
  const head = html.slice(0, html.indexOf('</div><section') > 0 ? html.indexOf('</div><section') : html.length);
  assert.match(head, /<div class="notice notice-info" role="status">[^]*You&#39;ve already marked 2 of 3 lists as sent for this file and date\. The Send screen shows who&#39;s left\./);
  assert.doesNotMatch(screen({}), /already marked/);
  assert.match(html, /<span class="action-bar-note is-quiet">Next you&#39;ll see each manager&#39;s email, and which lists were already marked as sent\.<\/span>/, 'the bar no longer says nothing is sent');
  assert.match(screen({}), /<span class="action-bar-note is-quiet">Nothing is sent yet\./);
});
