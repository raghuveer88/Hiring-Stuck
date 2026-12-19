'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { sendView } = require('../ui/send.js');
const { uiLayout } = require('../ui/layout.js');
const { uiHtml } = require('../ui/html.js');
const { uiStore } = require('../ui/store.js');
const { engine, runSample } = require('../fixtures/run-sample.js');
const { messages } = require('../src/messages.js');
const { mergeSettings } = require('../src/settings-tools.js');
// The mockups' company and office manager: the standard settings leave them empty (QA-15).
const defaults = require('../src/settings-tools.js').mergeSettings(require('../settings.js'), { company: { name: 'Sample Home Services', officeManagerName: 'Office Manager', officeManagerEmail: 'office@example.com' } });

const withEmails = mergeSettings(defaults, { managers: [
  { name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' },
  { name: 'Mike Torres', aliases: [], email: 'mike.torres@example.com' }
] });

function sample(settings) {
  return runSample(settings || withEmails);
}

// The sending record for lists at these places in the sample: { [listKey]: { name, to, at } }.
const { sendLog } = require('../src/send-log.js');
function sentAt(indexes, at, settings) {
  const r = sample(settings);
  const sent = {};
  indexes.forEach((i) => {
    const l = r.lists[i];
    sent[sendLog.listKey(l)] = { name: l.isNoManager ? 'No manager' : l.manager, to: l.email || '', at: at || '2026-11-30T10:42' };
  });
  return sent;
}

// The Send screen for the sample, showing list `showing`, with anything else in `extra`.
function screen(settings, showing, extra) {
  const r = (extra && extra.result) || sample(settings);
  const s = Object.assign({ result: r, settings: settings, dates: engine, sent: {}, showing: showing, status: null, toView: {}, backupTip: false }, extra || {});
  if (!('email' in (extra || {}))) s.email = engine.buildEmail(r.lists[showing], r, settings);
  return sendView.sendScreen(s);
}

// Fixed screen wording keeps its apostrophes; text through esc() gets &#39;.
function has(html, text) {
  return html.includes(text) || html.includes(uiHtml.esc(text));
}

// ---------- the cards ----------

test('one card per manager with the counts and addresses', () => {
  const cards = sendView.cards(sample(), withEmails, {}, 0);
  assert.deepEqual(cards.map((c) => [c.title, c.address, c.chips.map((x) => x.text), c.showing]), [
    ['Dana Wu', 'dana.wu@example.com', ['12 stuck', '5 coming up', '2 need a check'], true],
    ['Mike Torres', 'mike.torres@example.com', ['5 stuck', '4 coming up', '2 need a check'], false],
    ['No manager', 'To you: office@example.com', ['6 stuck', '2 coming up', '1 needs a check'], false]
  ]);
});

test('a manager with no email yet says so on the card, highlighted', () => {
  const cards = sendView.cards(sample(defaults), defaults, {}, 0);
  assert.equal(cards[0].address, 'No email yet');
  assert.equal(cards[0].noEmail, true);
  assert.equal(cards[2].noEmail, false);
  const html = screen(defaults, 0);
  assert.match(html, /<div class="list-card-address is-missing"><svg[^>]*>[\s\S]*?<\/svg>No email yet<\/div>/);
});

test('the No manager card goes to her own address, or says her email is not set', () => {
  const noOffice = mergeSettings(withEmails, { company: { officeManagerEmail: '' } });
  const cards = sendView.cards(sample(noOffice), noOffice, {}, 0);
  assert.equal(cards[2].address, "Your email isn't set yet");
  assert.equal(cards[2].noEmail, true);
});

test('the Sent tick reads "Mark as sent", then "Sent at 10:42" once ticked', () => {
  const html = screen(withEmails, 0, { sent: sentAt([1]), today: '2026-11-30' });
  assert.match(html, /<div class="sent-tick"><input id="sent-0" type="checkbox" data-sent="0"><label for="sent-0">Mark as sent<\/label><\/div>/);
  assert.match(html, /<div class="sent-tick is-sent"><input id="sent-1" type="checkbox" data-sent="1" checked><label for="sent-1">Sent at 10:42<\/label><\/div>/);
  assert.match(html, /<div class="list-card is-sent" data-action="show-list" data-index="1">/);
  assert.match(html, /<div class="list-card is-showing" data-action="show-list" data-index="0">[\s\S]*?<span class="showing-tag">Showing<\/span>/);
});

// ---------- the progress line ----------

test('the progress line: "0 of 3 lists sent", then "1 of 3", then "All 3 lists sent"', () => {
  const r = sample();
  const at = (sent) => sendView.progress(sendView.cards(r, withEmails, sent, 0));
  assert.deepEqual(at({}), { done: 0, total: 3, allDone: false, percent: 0, text: '0 of 3 lists sent' });
  assert.deepEqual(at(sentAt([1])), { done: 1, total: 3, allDone: false, percent: 33, text: '1 of 3 lists sent' });
  assert.equal(at(sentAt([0, 2])).text, '2 of 3 lists sent');
  assert.equal(at(sentAt([0, 2])).percent, 67);
  assert.deepEqual(at(sentAt([0, 1, 2])), { done: 3, total: 3, allDone: true, percent: 100, text: 'All 3 lists sent' });
});

test('the progress line with one list says "list", not "lists"', () => {
  assert.equal(sendView.progress([{ sent: false }]).text, '0 of 1 list sent');
  assert.equal(sendView.progress([{ sent: true }]).text, '1 of 1 list sent');
  assert.equal(sendView.progress([{ sent: true }]).allDone, true);
});

test('the progress bar shows the share sent and tells screen readers the numbers', () => {
  const html = screen(withEmails, 0, { sent: sentAt([0, 2]) });
  assert.match(html, /<div class="send-progress-text">2 of 3 lists sent<\/div>/);
  assert.match(html, /role="progressbar" aria-label="Lists sent" aria-valuemin="0" aria-valuemax="3" aria-valuenow="2"><span class="progress-fill" style="width: 67%"><\/span>/);
  const done = screen(withEmails, 0, { sent: sentAt([0, 1, 2]) });
  assert.match(done, /<div class="send-progress is-done">/);
  assert.match(done, /All 3 lists sent/);
});

test('zero counts get no chip, and managers with nothing to report are left out when skipEmpty is on', () => {
  const r = sample();
  r.lists[1].counts = { stuck: 0, comingUp: 0, needsCheck: 0 };
  assert.equal(sendView.cards(r, withEmails, {}, 0).length, 2);
  assert.equal(sendView.skippedText(r, withEmails), '1 manager has nothing to report, so there is no email for them.');
  const keepAll = mergeSettings(withEmails, { email: { skipEmpty: false } });
  const cards = sendView.cards(r, keepAll, {}, 0);
  assert.equal(cards.length, 3);
  assert.deepEqual(cards[1].chips, []);
  assert.equal(sendView.firstShowing(r, withEmails, 1), 0, 'a skipped list is never shown');
  assert.equal(sendView.firstShowing(r, withEmails, 2), 2);
});

// ---------- the To line ----------

test('To line, address missing: an email box "Type Dana\'s email" with Save', () => {
  const r = sample(defaults);
  assert.deepEqual(sendView.toLine(r.lists[0], {}), { kind: 'missing', address: '', first: 'Dana', typed: '', problem: '' });
  const html = screen(defaults, 0);
  assert.match(html, /<label class="meta-label" for="to-email">To<\/label>/);
  assert.match(html, /<input id="to-email" type="email" class="input" autocomplete="off" placeholder="Type Dana&#39;s email" value="" aria-describedby="to-hint">/);
  assert.match(html, /data-action="to-save">Save<\/button>/);
  assert.doesNotMatch(html, /to-cancel/, 'nothing to cancel back to');
  assert.match(html, /id="to-hint">No address for Dana yet\. Type it here and it is saved for next time\.</);
});

test('To line, address known: the address with a small Change link', () => {
  const r = sample();
  assert.deepEqual(sendView.toLine(r.lists[0], {}), { kind: 'known', address: 'dana.wu@example.com', first: 'Dana' });
  const html = screen(withEmails, 0);
  assert.match(html, /<span class="meta-label">To<\/span><span class="meta-value">dana\.wu@example\.com<button type="button" class="link meta-link" data-action="to-change">Change<span class="visually-hidden"> Dana's email<\/span><\/button>/);
  assert.doesNotMatch(html, /id="to-email"/);
});

test('To line, Change: the same box, filled in, with Save and Cancel', () => {
  const r = sample();
  assert.equal(sendView.toLine(r.lists[0], { editing: true }).typed, 'dana.wu@example.com');
  const html = screen(withEmails, 0, { toView: { editing: true } });
  assert.match(html, /<input id="to-email"[^>]*value="dana\.wu@example\.com"/);
  assert.match(html, /data-action="to-save">Save</);
  assert.match(html, /data-action="to-cancel">Cancel</);
  assert.match(html, /The new address is saved for next time\./);
});

test('To line, a bad address: its sentence under the box, and what she typed is kept', () => {
  const problem = uiStore.checkEmail('dana at work').problem;
  assert.equal(problem, messages.ui.emailLooksWrong('dana at work'));
  const html = screen(defaults, 0, { toView: { typed: 'dana at work', problem: problem } });
  assert.match(html, /value="dana at work" aria-describedby="to-problem" aria-invalid="true">/);
  assert.ok(html.includes('<div class="field-problem" id="to-problem" role="alert">' + uiHtml.esc(problem) + '</div>'));
  assert.doesNotMatch(html, /id="to-hint"/);
  assert.doesNotMatch(html, /Saved in this browser/, 'nothing was saved');
});

test('after saving, the saved line shows; a saving problem shows instead', () => {
  const saved = screen(withEmails, 0, { toView: { saved: true } });
  assert.ok(saved.includes(uiLayout.savedLine()));
  const failed = screen(withEmails, 0, { toView: { saved: false, saveProblem: messages.ui.storageFailed() } });
  assert.ok(failed.includes('<div class="field-problem" role="alert">' + uiHtml.esc(messages.ui.storageFailed()) + '</div>'));
  assert.doesNotMatch(failed, /Saved in this browser/);
  assert.doesNotMatch(screen(withEmails, 0), /Saved in this browser/);
});

test('after the first saved email, the backup tip with its two buttons', () => {
  const html = screen(withEmails, 0, { toView: { saved: true }, backupTip: true });
  assert.ok(has(html, messages.ui.backupSuggested()));
  assert.match(html, /data-action="backup-download">[\s\S]*?Download a backup<\/button>/);
  assert.match(html, /data-action="backup-tip-close">Not now<\/button>/);
  assert.doesNotMatch(screen(withEmails, 0, { toView: { saved: true } }), /backup-download/);
});

test('saving an address keeps the same list showing after the re-run', () => {
  const before = sample(defaults);
  const saved = uiStore.applyFixFirst(defaults, { emails: { 'Dana Wu': 'dana.wu@example.com' } });
  const after = sample(saved);
  const index = sendView.findList(after, 'Dana Wu');
  assert.equal(index, sendView.findList(before, 'Dana Wu'));
  assert.equal(sendView.toLine(after.lists[index], {}).kind, 'known');
  assert.equal(sendView.findList(after, 'Nobody'), -1);
});

test('the No manager list goes to her own address, with a link to change it in Settings', () => {
  const r = sample();
  assert.deepEqual(sendView.toLine(r.lists[2], {}), { kind: 'you', address: 'office@example.com' });
  const html = screen(withEmails, 2);
  assert.match(html, /<span class="meta-value">office@example\.com <span class="muted">\(you\)<\/span><button type="button" class="link meta-link" data-action="go" data-screen="settings">Change in Settings<\/button>/);
  assert.doesNotMatch(html, /id="to-email"/, 'her own address is changed in Settings');
});

test('the No manager list with her email blank points to Settings', () => {
  const noOffice = mergeSettings(withEmails, { company: { officeManagerEmail: '' } });
  const html = screen(noOffice, 2);
  assert.ok(has(html, "Your email isn't set yet."));
  assert.match(html, /data-screen="settings">Add it in Settings<\/button>/);
  assert.ok(has(html, "There's no address yet, so the email will open without one. Add your email in Settings, or type it in your email app."));
});

// ---------- the buttons and their help ----------

test('the three buttons, each with one line of help', () => {
  assert.deepEqual(sendView.buttons().map((b) => [b.label, b.help]), [
    ['Copy and open email', 'Copies the list and opens a new email in your email app. Paste it with Ctrl+V.'],
    ['Copy email', 'Copies the list, to paste into any email.'],
    ['Download draft', 'A file Outlook opens as a draft, ready to send.']
  ]);
  const html = screen(withEmails, 0);
  for (const b of sendView.buttons()) {
    assert.match(html, new RegExp('data-action="' + b.action + '" aria-describedby="help-' + b.action + '">'));
    assert.ok(html.includes('<p class="send-help" id="help-' + b.action + '">' + b.help + '</p>'));
  }
  assert.match(html, /class="btn btn-primary" data-action="copy-open"/);
});

test('with no address, the screen says the email will open without one', () => {
  const r = sample(defaults);
  assert.equal(sendView.noAddressText(r.lists[0]), "There's no address yet, so the email will open without one. Type Dana's email above, or add it in your email app.");
  assert.equal(sendView.noAddressText(sample().lists[0]), '');
  assert.match(screen(defaults, 0), /class="notice notice-warn"/);
  assert.doesNotMatch(screen(withEmails, 0), /notice-warn/);
});

test('what each button says when it is done', () => {
  const dana = sample().lists[0];
  const noAddress = sample(defaults).lists[0];
  assert.equal(sendView.doneText('copied-open', dana), 'Copied. Paste it into the email that just opened with Ctrl+V.');
  assert.equal(sendView.doneText('copied-open', noAddress), 'Copied. Paste it into the email that just opened with Ctrl+V, and add the address.');
  assert.equal(sendView.doneText('copied', dana), 'Copied. Paste it into a new email with Ctrl+V.');
  assert.equal(sendView.doneText('draft', dana), 'The draft is downloading. Open it from your downloads in Outlook, look it over, and press Send.');
  assert.equal(sendView.doneText('spreadsheet'), 'The spreadsheet is downloading. Open it from your downloads in Excel to see every row.');
  assert.equal(sendView.doneText('report'), 'The report is downloading. Open it from your downloads and print it from there.');
});

test('a message shows where it belongs: under the email buttons, or in Keep a record', () => {
  const email = screen(withEmails, 0, { status: { kind: 'good', text: 'Copied.' } });
  assert.match(email, /<div id="send-status"><div class="saved-note" role="status">.*Copied\.<\/div><\/div>/);
  assert.match(email, /<div id="record-status"><\/div>/);
  const record = screen(withEmails, 0, { status: { kind: 'problem', where: 'record', text: messages.ui.spreadsheetMissing() } });
  assert.ok(record.includes('<div id="record-status"><div class="field-problem" role="alert">' + uiHtml.esc(messages.ui.spreadsheetMissing()) + '</div></div>'));
  assert.match(record, /<div id="send-status"><\/div>/);
});

test('when copying is blocked, the message offers to open the email anyway', () => {
  const html = sendView.statusHtml({ kind: 'problem', text: messages.ui.copyBlocked(), mailto: 'mailto:dana.wu@example.com?subject=Hi' });
  assert.match(html, /role="alert">.*<a href="mailto:dana\.wu@example\.com\?subject=Hi">Open the email<\/a><\/div>/);
  assert.equal(sendView.statusHtml(null), '');
});

// ---------- the rest of the screen ----------

test('the email panel: heading, date, Subject and the unchanged email under Preview', () => {
  const r = sample();
  const email = engine.buildEmail(r.lists[0], r, withEmails);
  const html = screen(withEmails, 0, { result: r, email: email });
  assert.match(html, /<h1>Send each manager their list<\/h1>/);
  assert.match(html, /Nothing is sent for you\. Open each email, look it over, and press send in your own email app\./);
  assert.match(html, /Days counted up to <strong>Mon 30 Nov 2026<\/strong>/);
  assert.match(html, /<span class="meta-label">Subject<\/span><strong class="meta-value ink">Candidates waiting on a next step \(as of Mon 30 Nov\)<\/strong>/);
  assert.ok(html.includes('<div class="email-frame-label">Preview</div><div class="email-body" id="email-body">' + email.html + '</div>'), 'the email itself is unchanged');
  assert.match(html, /aria-label="Email to Dana Wu"/);
});

test('Keep a record: the two links, each explained in a few words', () => {
  const html = screen(withEmails, 0);
  assert.match(html, /<h2 id="record-title" class="record-title">Keep a record<\/h2>/);
  assert.match(html, /data-action="download-spreadsheet">[\s\S]*?Download spreadsheet \(all 47 rows\)<\/button><div class="record-help">Every row and what happened to it\.<\/div>/);
  assert.match(html, /data-action="print-report">[\s\S]*?Download report to print<\/button><div class="record-help">The totals and every problem found, as a page to print\.<\/div>/);
});

test('Send is locked with a plain message when the totals do not add up', () => {
  const r = sample();
  r.totals.balanced = false;
  const html = screen(withEmails, 0, { result: r, email: null });
  assert.match(html, /<h2 class="locked-title">Sending is locked<\/h2>/);
  assert.ok(has(html, messages.ui.sendLocked()));
  assert.match(html, /You can still download the spreadsheet under Keep a record to see every row\./);
  assert.match(html, /data-action="go" data-screen="check">[\s\S]*?Back to the check<\/button>/);
  assert.doesNotMatch(html, /Copy and open email/);
  assert.doesNotMatch(html, /list-card/);
  assert.match(html, /Download spreadsheet/, 'the record can still be kept, to find the missing row');
});

test('with nobody to email, an empty state says so', () => {
  const r = sample();
  r.lists.forEach((l) => { l.counts = { stuck: 0, comingUp: 0, needsCheck: 0 }; });
  const html = screen(withEmails, -1, { result: r, email: null });
  assert.match(html, /No emails this week/);
  assert.match(html, /Nobody has anything to report, so there are no emails to send\./);
  assert.doesNotMatch(html, /progressbar/);
});

test('file names are safe and say what they are', () => {
  assert.equal(sendView.draftFileName({ manager: 'Dana Wu' }, '2026-11-30'), 'Dana Wu - stuck candidates 2026-11-30.eml');
  assert.equal(sendView.draftFileName({ manager: 'A/B: "C"?' }, '2026-11-30'), 'A B C - stuck candidates 2026-11-30.eml');
  assert.equal(sendView.draftFileName({ isNoManager: true, manager: '' }, '2026-11-30'), 'No manager - stuck candidates 2026-11-30.eml');
  assert.equal(sendView.spreadsheetFileName('2026-11-30'), 'Stuck candidates 2026-11-30 (all rows).xlsx');
});

test('names, typed text and messages are escaped everywhere', () => {
  const r = sample(defaults);
  r.lists[0].manager = '<b>Dana</b> "D"';
  const html = screen(defaults, 0, {
    result: r,
    toView: { typed: '"><script>x</script>', problem: 'Bad <i>one</i>' },
    status: { kind: 'good', text: '<img src=x>' }
  });
  assert.match(html, /&lt;b&gt;Dana&lt;\/b&gt; &quot;D&quot;<\/button>/, 'the card name');
  assert.match(html, /aria-label="Email to &lt;b&gt;Dana&lt;\/b&gt; &quot;D&quot;"/);
  assert.match(html, /placeholder="Type &lt;b&gt;Dana&lt;\/b&gt;&#39;s email"/);
  assert.match(html, /value="&quot;&gt;&lt;script&gt;x&lt;\/script&gt;"/);
  assert.match(html, /Bad &lt;i&gt;one&lt;\/i&gt;/);
  assert.match(html, /&lt;img src=x&gt;/);
  assert.doesNotMatch(html, /<b>Dana|<script>|<i>one|<img src=x>/);
});

test('an old file is said again on Send, with a way back to change the date; a recent one is not', () => {
  const old = screen(withEmails, 0, { result: runSample(withEmails, '2026-12-16'), asOfIsToday: true });
  const head = old.slice(0, old.indexOf('send-layout'));
  assert.match(head, /<div class="notice notice-warn" role="status">[^]*This file may be an old export\.[^]*data-action="go" data-screen="check">Change the date on the Check screen<\/button>/);
  assert.doesNotMatch(screen(withEmails, 0, { asOfIsToday: true }), /old export/);
  assert.doesNotMatch(screen(withEmails, 0, { result: runSample(withEmails, '2026-12-16'), asOfIsToday: false }), /old export/, 'a date she picked is not questioned again');
});

test('unsentCount: the lists in an email that aren\'t ticked "Mark as sent" yet (QA-10)', () => {
  const result = sample(withEmails);
  const total = result.lists.length;
  assert.equal(sendView.unsentCount(result, withEmails, {}), total);
  assert.equal(sendView.unsentCount(result, withEmails, sentAt([0])), total - 1);
  assert.equal(sendView.unsentCount(result, withEmails, sentAt(result.lists.map((l, i) => i))), 0);
});

test('with "Coming up" left out of the emails, the cards count only what is in them (QA-6)', () => {
  const noComing = mergeSettings(withEmails, { email: { includeComingUp: false } });
  const result = sample(noComing);
  const dana = sendView.cards(result, noComing, {}, 0).find((c) => c.title === 'Dana Wu');
  assert.deepEqual(dana.chips.map((c) => c.text), ['12 stuck', '2 need a check']);
  assert.deepEqual(sendView.inEmail({ stuck: 1, comingUp: 4, needsCheck: 0 }, noComing), { stuck: 1, comingUp: 0, needsCheck: 0 });
  assert.deepEqual(sendView.inEmail({ stuck: 1, comingUp: 4, needsCheck: 0 }, withEmails), { stuck: 1, comingUp: 4, needsCheck: 0 });
});

// ---------- the sending record (revision 2) ----------

test('the card says when: "Sent at 10:42" on the day, "Sent Mon 30 Nov, 10:42" on a later day', () => {
  const sent = sentAt([1]);
  assert.match(screen(withEmails, 0, { sent, today: '2026-11-30' }), /<label for="sent-1">Sent at 10:42<\/label>/);
  assert.match(screen(withEmails, 0, { sent, today: '2026-12-01' }), /<label for="sent-1">Sent Mon 30 Nov, 10:42<\/label>/);
  assert.match(screen(withEmails, 0, { sent }), /<label for="sent-1">Sent Mon 30 Nov 2026, 10:42<\/label>/, 'with no today, the full date');
});

test('a second "Mark as sent" sits under the send buttons, with its help line', () => {
  const html = screen(withEmails, 0, { today: '2026-11-30' });
  const panel = html.slice(html.indexOf('id="email-panel"'));
  assert.ok(panel.indexOf('data-action="download-draft"') < panel.indexOf('id="sent-panel"'), 'after the buttons');
  assert.ok(panel.indexOf('id="sent-panel"') < panel.indexOf('class="email-frame"'), 'before the preview');
  assert.match(panel, /<div class="panel-sent"><div class="sent-tick"><input id="sent-panel" type="checkbox" data-sent="0" aria-describedby="sent-panel-help"><label for="sent-panel">Mark as sent<\/label><\/div><p class="send-help" id="sent-panel-help">Tick it once you&#39;ve pressed Send in your email app\. It&#39;s the same tick as on the card\.<\/p><\/div>/);
});

test('ticked, the panel says when and to whom, in step with the card', () => {
  const html = screen(withEmails, 0, { sent: sentAt([0]), today: '2026-11-30' });
  assert.match(html, /<input id="sent-0" type="checkbox" data-sent="0" checked><label for="sent-0">Sent at 10:42<\/label>/);
  assert.match(html, /<div class="panel-sent is-sent"><div class="sent-tick is-sent"><input id="sent-panel" type="checkbox" data-sent="0" aria-describedby="sent-panel-help" checked><label for="sent-panel">Sent at 10:42 to dana\.wu@example\.com<\/label>/);
  assert.match(html, /Kept in this browser, so it&#39;s still here if you close the page and drop the same file again\./);
});

test('the ticks follow the manager, not the place, so a re-run that reorders the lists keeps them', () => {
  const sent = sentAt([0]);
  const r = sample();
  const reordered = Object.assign({}, r, { lists: r.lists.slice().reverse() });
  const cards = sendView.cards(reordered, withEmails, sent, 0);
  assert.deepEqual(cards.filter((c) => c.sent).map((c) => c.title), ['Dana Wu']);
  assert.equal(sendView.unsentCount(reordered, withEmails, sent), 2);
});

test('when every list is sent, she is told to download the record now', () => {
  const html = screen(withEmails, 0, { sent: sentAt([0, 1, 2]) });
  assert.match(html, /<p class="send-progress-tip">Download the spreadsheet or the report now to keep a record of what went out\.<\/p>/);
  assert.doesNotMatch(screen(withEmails, 0, { sent: sentAt([0, 1]) }), /send-progress-tip/);
});

// What sendLog.earlierRelated gives: runs of another file for this date, or of this file for another date.
const danaAt = (at) => ({ key: 'manager:dana wu', name: 'Dana Wu', to: 'dana.wu@example.com', at });
const mikeAt = (at) => ({ key: 'manager:mike torres', name: 'Mike Torres', to: '', at });
const otherFile = (sent, name) => ({ fileName: name || 'export.csv', readAt: '2026-11-30T10:40', asOf: '2026-11-30', sameFile: false, sent });
const otherDate = (sent) => ({ fileName: 'export.csv', readAt: '2026-11-30T10:40', asOf: '2026-11-30', sameFile: true, sent });

test('another file for the same date: a yellow note names who was already sent, and when', () => {
  const earlier = [otherFile([danaAt('2026-11-30T10:42'), mikeAt('2026-11-30T10:45')])];
  const html = screen(withEmails, 0, { earlier, today: '2026-11-30' });
  const head = html.slice(0, html.indexOf('send-layout'));
  assert.match(head, /<div class="notice notice-warn" role="status">[^]*<strong>Some lists were already sent for this date, from another file\.<\/strong> From &quot;export\.csv&quot; you marked Dana Wu \(10:42\) and Mike Torres \(10:45\) as sent\. Check your sent emails before sending them again\. Tick a list here only if you send it again\./);
  assert.doesNotMatch(head, /Change the date/, 'the date is already the same');
  assert.match(html, /<label for="sent-0">Mark as sent<\/label>/, 'nothing is ticked for her');
  const one = screen(withEmails, 0, { earlier: [otherFile([danaAt('2026-11-30T10:42')], 'a.csv')], today: '2026-12-01' });
  assert.match(one, /A list was already sent for this date, from another file\.<\/strong> From &quot;a\.csv&quot; you marked Dana Wu \(Mon 30 Nov, 10:42\) as sent\. Check your sent emails before sending it again\. Tick it here only if you send it again\./);
  assert.doesNotMatch(screen(withEmails, 0, { earlier: [] }), /already sent for this date/);
});

test('this same file counted up to another date: the note says so, and how to get the ticks back', () => {
  const html = screen(withEmails, 0, { earlier: [otherDate([danaAt('2026-11-30T10:42')])], today: '2026-12-01' });
  const head = html.slice(0, html.indexOf('send-layout'));
  assert.match(head, /<strong>A list was already sent from this file, with another date\.<\/strong> With days counted up to Mon 30 Nov 2026, you marked Dana Wu \(Mon 30 Nov, 10:42\) as sent\. Check your sent emails before sending it again\. To carry on with those ticks, change the date to Mon 30 Nov 2026\. <button type="button" class="link" data-action="go" data-screen="check">Change the date on the Check screen<\/button>/);
  const both = screen(withEmails, 0, { earlier: [otherDate([danaAt('2026-11-30T10:42')]), otherFile([mikeAt('2026-11-30T10:45')], 'b.csv')], today: '2026-11-30' });
  assert.match(both, /<strong>Some lists were already marked as sent\.<\/strong> From this same file, with days counted up to Mon 30 Nov 2026, you marked Dana Wu \(10:42\) as sent\. From &quot;b\.csv&quot; you marked Mike Torres \(10:45\) as sent\./);
});

test('a list sent from an earlier file says so on its card and by the buttons, and is not ticked', () => {
  const earlier = [otherFile([danaAt('2026-11-30T10:42')])];
  const html = screen(withEmails, 0, { earlier, today: '2026-11-30' });
  assert.match(html, /<div class="list-card-earlier">Already sent at 10:42, from another file\.<\/div><div class="sent-tick"><input id="sent-0" type="checkbox" data-sent="0"><label for="sent-0">Mark as sent<\/label>/);
  assert.equal((html.match(/list-card-earlier/g) || []).length, 1, 'only on Dana\'s card');
  assert.match(html, /<p class="send-help" id="sent-panel-help">Already sent at 10:42, from &quot;export\.csv&quot;\. Tick it only if you send it again\.<\/p>/);
  const later = screen(withEmails, 0, { earlier: [otherDate([danaAt('2026-11-30T10:42')])], today: '2026-12-01' });
  assert.match(later, /<div class="list-card-earlier">Already sent Mon 30 Nov, 10:42, with another date\.<\/div>/);
  assert.match(later, /Already sent Mon 30 Nov, 10:42, from this file, counted up to Mon 30 Nov 2026\. Tick it only if you send it again\./);
  const ticked = screen(withEmails, 0, { earlier, sent: sentAt([0], '2026-11-30T11:00'), today: '2026-11-30' });
  assert.doesNotMatch(ticked, /list-card-earlier/, 'ticked for this file: the tick says it all');
  assert.match(ticked, /Kept in this browser/);
});

test('Send opens on the first list not sent yet, from this file or an earlier one', () => {
  const r = sample();
  assert.equal(sendView.firstShowing(r, withEmails, -1, {}, []), 0);
  assert.equal(sendView.firstShowing(r, withEmails, -1, sentAt([0]), []), 1);
  assert.equal(sendView.firstShowing(r, withEmails, -1, sentAt([0]), [otherFile([mikeAt('2026-11-30T10:45')])]), 2);
  assert.equal(sendView.firstShowing(r, withEmails, -1, sentAt([0, 1, 2]), []), 0, 'all sent: the first');
  assert.equal(sendView.firstShowing(r, withEmails, 0, sentAt([0]), []), 0, 'the list she picked stays showing');
});

test('when the browser can\'t keep the ticks, Send says so at the top', () => {
  const html = screen(withEmails, 0, { sendLogProblem: messages.ui.sendLogNotSaved() });
  assert.match(html.slice(0, html.indexOf('send-layout')), /This browser can&#39;t save the Sent ticks, so they&#39;ll be gone if you close the page\./);
  assert.doesNotMatch(screen(withEmails, 0, {}), /can&#39;t save the Sent ticks/);
});

test('closing the page asks first only while lists are unsent and the ticks can\'t be kept', () => {
  assert.equal(sendView.shouldWarnOnLeave(2, true), false, 'kept: nothing is lost by leaving');
  assert.equal(sendView.shouldWarnOnLeave(2, false), true);
  assert.equal(sendView.shouldWarnOnLeave(0, false), false);
});

test('Check says how many lists of this file are already marked as sent', () => {
  const r = sample();
  assert.equal(sendView.sentSoFarText(r, withEmails, {}), '');
  assert.equal(sendView.sentSoFarText(r, withEmails, sentAt([0, 1])), 'You\'ve already marked 2 of 3 lists as sent for this file and date. The Send screen shows who\'s left.');
  assert.equal(sendView.sentSoFarText(r, withEmails, sentAt([0, 1, 2])), 'You\'ve already marked all 3 lists as sent for this file and date.');
});

test('Check says when lists were sent from another file for this date, or from this file for another date', () => {
  const r = sample();
  assert.equal(sendView.sentSoFarText(r, withEmails, {}, [otherFile([danaAt('2026-11-30T10:42'), mikeAt('2026-11-30T10:45')])]),
    '2 of 3 lists were already marked as sent for this date, from another file. The Send screen shows which, and when, so nobody gets theirs twice.');
  assert.equal(sendView.sentSoFarText(r, withEmails, {}, [otherDate([danaAt('2026-11-30T10:42')])]),
    '1 of 3 lists was already marked as sent from this same file, with days counted up to Mon 30 Nov 2026. To carry on with those ticks, press Change date above and pick Mon 30 Nov 2026.');
  assert.equal(sendView.sentSoFarText(r, withEmails, sentAt([0]), [otherFile([mikeAt('2026-11-30T10:45')])]),
    'You\'ve already marked 1 of 3 lists as sent for this file and date. 1 more was already marked as sent for this date, from another file. The Send screen shows who\'s left.',
    'ticking one list never hides what went out from another file');
  assert.equal(sendView.sentSoFarText(r, withEmails, sentAt([0, 2]), [otherFile([mikeAt('2026-11-30T10:45')])]),
    'You\'ve already marked 2 of 3 lists as sent for this file and date. 1 more was already marked as sent for this date, from another file.', 'nobody is left to send');
  assert.equal(sendView.sentSoFarText(r, withEmails, sentAt([0]), [otherFile([danaAt('2026-11-30T10:42')])]),
    'You\'ve already marked 1 of 3 lists as sent for this file and date. The Send screen shows who\'s left.', 'a list ticked again is counted once');
  assert.equal(sendView.sentSoFarText(r, withEmails, {}, []), '');
});

test('the same file sent with two other dates, then checked with a third: Check names both dates (the owner\'s case)', () => {
  const r = sample();
  const on = (asOf, sent) => ({ fileName: 'export.csv', readAt: asOf + 'T09:00', asOf, sameFile: true, sent });
  const earlier = [on('2026-12-18', [danaAt('2026-12-18T23:13')]), on('2026-12-19', [mikeAt('2026-12-19T00:20')])];
  assert.equal(sendView.sentSoFarText(r, withEmails, {}, earlier),
    '2 of 3 lists were already marked as sent from this same file, with days counted up to Fri 18 Dec 2026 and Sat 19 Dec 2026. The Send screen shows which, and when, so nobody gets theirs twice.');
  const html = screen(withEmails, 0, { earlier, today: '2026-12-19' });
  assert.match(html, /<strong>Some lists were already sent from this file, with other dates\.<\/strong> With days counted up to Fri 18 Dec 2026, you marked Dana Wu \(Fri 18 Dec, 23:13\) as sent\. With days counted up to Sat 19 Dec 2026, you marked Mike Torres \(00:20\) as sent\. Check your sent emails before sending them again\. Tick a list here only if you send it again\./);
  assert.doesNotMatch(html, /Change the date on the Check screen/, 'no one date to go back to');
});

test('two other files for this date: "other files"', () => {
  const r = sample();
  const earlier = [otherFile([danaAt('2026-11-30T10:42')], 'a.csv'), otherFile([mikeAt('2026-11-30T10:45')], 'b.csv')];
  assert.equal(sendView.sentSoFarText(r, withEmails, {}, earlier),
    '2 of 3 lists were already marked as sent for this date, from other files. The Send screen shows which, and when, so nobody gets theirs twice.');
  assert.match(screen(withEmails, 0, { earlier, today: '2026-11-30' }), /<strong>Some lists were already sent for this date, from other files\.<\/strong>/);
});

test('the yellow note drops a list once it is ticked again for this date, and stops pointing back to the old date', () => {
  const earlier = [otherDate([danaAt('2026-11-30T10:42'), mikeAt('2026-11-30T10:45')])];
  const one = screen(withEmails, 2, { earlier, sent: sentAt([0], '2026-12-01T09:00'), today: '2026-12-01' });
  const head = one.slice(0, one.indexOf('send-layout'));
  assert.match(head, /<strong>A list was already sent from this file, with another date\.<\/strong> With days counted up to Mon 30 Nov 2026, you marked Mike Torres \(Mon 30 Nov, 10:45\) as sent\. Check your sent emails before sending it again\. Tick it here only if you send it again\./);
  assert.doesNotMatch(head, /Dana Wu|Change the date/, 'she has chosen this date: no going back');
  const all = screen(withEmails, 2, { earlier, sent: sentAt([0, 1, 2], '2026-12-01T09:00'), today: '2026-12-01' });
  assert.doesNotMatch(all.slice(0, all.indexOf('send-layout')), /already sent/, 'every list ticked: nothing left to warn about');
});

// ---------- what went out, and what changed since (QA round 2) ----------

const fs = require('fs');
const path = require('path');
const { runFile } = require('../fixtures/run-sample.js');
const SECOND = fs.readFileSync(path.join(__dirname, '..', 'docs', 'qa', 'round-2', 'files', 'second-export-3-new-for-dana.csv'));
const runAt = { id: 'f1|2026-11-30', fileName: 'discovered-sample.csv', asOf: '2026-11-30', readAt: '2026-11-30T02:39' };
function realTick(result, settings, at) {
  const log = sendLog.markSent(sendLog.emptyLog(), runAt, result.lists[0], at || '2026-11-30T02:40', settings);
  return { log, sent: sendLog.sentFor(log, runAt.id) };
}

test('R2-1 A: a list sent from another file that has grown since says so on its card and by the buttons', () => {
  const t = realTick(sample(), withEmails);
  const second = runFile(SECOND, 'second.csv', withEmails, '2026-11-30');
  const earlier = sendLog.earlierRelated(t.log, { id: 'f2|2026-11-30', fileName: 'second.csv', asOf: '2026-11-30', readAt: '2026-11-30T03:00' });
  const html = screen(withEmails, 0, { result: second, earlier, today: '2026-11-30' });
  assert.ok(html.includes('Already sent at 02:40, from another file.'));
  assert.ok(html.includes('Changed since it was sent: 3 new candidates.'), 'the card says the list grew');
  assert.ok(html.includes('Since then, the list has changed: 3 new candidates.'), 'and so does the help by the buttons');
  assert.doesNotMatch(html, /data-action="sent-again"/, 'not ticked for this file: the tick itself marks the list as it is now');
});

test('R2-1 B and C: a ticked list that changed says how, with the old address, and offers to mark it as it is now', () => {
  const t = realTick(sample(), withEmails, '2026-11-30T03:38');
  const now = sample();
  now.lists[0].email = 'dana.new@example.com';
  const html = screen(withEmails, 0, { result: now, sent: t.sent, today: '2026-11-30' });
  assert.ok(html.includes('Sent at 03:38 to dana.wu@example.com'), 'the panel names the address it went to');
  assert.ok(html.includes('The list has changed since it was sent: the email address changed. It went to dana.wu@example.com. ' +
    'To send it as it is now, send the email again, then press &quot;Mark the list as it is now as sent&quot;.'));
  assert.match(html, /data-action="sent-again" data-index="0">Mark the list as it is now as sent<\/button>/);
  const same = screen(withEmails, 0, { sent: t.sent, today: '2026-11-30' });
  assert.doesNotMatch(same, /Changed since|sent-again/, 'the list as it was sent: nothing to say');
});

test('R2-1: a send with another date is never compared with this date\'s list', () => {
  const t = realTick(sample(), withEmails);
  const tuesday = { id: 'f1|2026-12-01', fileName: 'discovered-sample.csv', asOf: '2026-12-01', readAt: '2026-12-01T09:00' };
  const result = runSample(withEmails, '2026-12-01');
  const html = screen(withEmails, 0, { result, earlier: sendLog.earlierRelated(t.log, tuesday), today: '2026-12-01' });
  assert.ok(html.includes('Already sent Mon 30 Nov, 02:40, with another date.'));
  assert.doesNotMatch(html, /Changed since|Since then/);
});

test('R2-6: when this browser can\'t save the ticks, the line under the tick says so', () => {
  const sent = sentAt([0]);
  assert.ok(screen(withEmails, 0, { sent, today: '2026-11-30', sendLogKept: false }).includes(uiHtml.esc(messages.ui.markedNotKeptHelp())));
  const kept = screen(withEmails, 0, { sent, today: '2026-11-30', sendLogKept: true });
  assert.ok(kept.includes(uiHtml.esc(messages.ui.markedSentHelp())));
  assert.ok(!kept.includes(uiHtml.esc(messages.ui.markedNotKeptHelp())));
  assert.equal(messages.ui.markedNotKeptHelp(), 'This browser can\'t save, so this tick is lost when you close the page. Download the report before you close it.');
});

test('R2-1: Check says how many lists changed since they were sent', () => {
  const t = realTick(sample(), withEmails);
  const second = runFile(SECOND, 'second.csv', withEmails, '2026-11-30');
  assert.equal(sendView.sentSoFarText(second, withEmails, t.sent, []),
    'You\'ve already marked 1 of 3 lists as sent for this file and date. 1 list has changed since it was sent: the Send screen shows how. The Send screen shows who\'s left.');
  assert.equal(sendView.sentSoFarText(sample(), withEmails, t.sent, []),
    'You\'ve already marked 1 of 3 lists as sent for this file and date. The Send screen shows who\'s left.');
});

test('R2-5: the question before a tick is taken off', () => {
  assert.equal(messages.ui.untickQuestion('Dana Wu', false), 'Untick Dana Wu\'s list? The record will say it wasn\'t sent. Do this only if the email didn\'t go out.');
  assert.match(messages.ui.untickQuestion('', true), /^Untick your own list \(No manager\)\?/);
});
