'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { sendView } = require('../ui/send.js');
const { uiClipboard } = require('../ui/clipboard.js');
const { uiPreview } = require('../ui/preview.js');
const fixtures = require('../fixtures/result-sample.js');
const normalize = require('../src/normalize.js');
const { messages } = require('../src/messages.js');
const { mergeSettings } = require('../src/settings-tools.js');
const defaults = require('../settings.js');

const engine = uiPreview.makeEngine(Object.assign({ fixtures: fixtures }, normalize));
const withEmails = mergeSettings(defaults, { managers: [
  { name: 'Dana Wu', aliases: [], email: 'dana.wu@example.com' },
  { name: 'Mike Torres', aliases: [], email: 'mike.torres@example.com' }
] });

function sample(settings) {
  return engine.run({ fileName: 'export-30-nov.csv', table: [], asOf: '2026-11-30', settings: settings || withEmails });
}

function quietly(fn) {
  const original = console.error;
  console.error = () => {};
  return Promise.resolve().then(fn).finally(() => { console.error = original; });
}

test('one card per manager with the mockup counts and addresses', () => {
  const cards = sendView.cards(sample(), withEmails, {}, 0);
  assert.deepEqual(cards.map((c) => [c.title, c.address, c.chips.map((x) => x.text), c.showing]), [
    ['Dana Wu', 'dana.wu@example.com', ['12 stuck', '5 coming up', '2 need a check'], true],
    ['Mike Torres', 'mike.torres@example.com', ['4 stuck', '4 coming up', '2 need a check'], false],
    ['No manager', 'To you: office@example.com', ['6 stuck', '2 coming up', '1 needs a check'], false]
  ]);
});

test('a manager with no email yet says so on the card', () => {
  const cards = sendView.cards(sample(defaults), defaults, {}, 0);
  assert.equal(cards[0].address, messages.ui.noEmailYet());
  assert.equal(cards[0].noEmail, true);
  assert.equal(cards[2].noEmail, false);
});

test('the Sent ticks are counted: "0 of 3 sent", then "1 of 3"', () => {
  const r = sample();
  assert.deepEqual(sendView.sentText(sendView.cards(r, withEmails, {}, 0)), { done: 0, total: 3 });
  assert.deepEqual(sendView.sentText(sendView.cards(r, withEmails, { 1: true }, 0)), { done: 1, total: 3 });
  assert.match(sendView.sendScreen({ result: r, settings: withEmails, dates: engine, sent: {}, showing: 0, email: engine.buildEmail(r.lists[0], r, withEmails) }),
    /<strong>0 of 3<\/strong> sent<\/span><span>Mon 30 Nov 2026<\/span>/);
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

test('the email panel has To, Subject and the three buttons', () => {
  const r = sample();
  const email = engine.buildEmail(r.lists[0], r, withEmails);
  const html = sendView.sendScreen({ result: r, settings: withEmails, dates: engine, sent: {}, showing: 0, email: email });
  assert.match(html, /Send each manager their list/);
  assert.match(html, /Nothing is sent for you\. Open each email, look it over, and press send in your own email app\./);
  assert.match(html, /<span class="muted">To<\/span> dana.wu@example.com/);
  assert.match(html, /<strong class="ink">Candidates waiting on a next step \(as of Mon 30 Nov\)<\/strong>/);
  for (const label of ['Copy and open email', 'Copy email', 'Download draft', 'Download spreadsheet (all 47 rows)', 'Print report', 'Keep a record']) {
    assert.ok(html.includes(label), 'missing ' + label);
  }
  assert.match(html, /<span class="showing-tag">Showing<\/span>/);
  assert.match(html, /aria-label="Email to Dana Wu"/);
});

test('with no email yet, the To line says so', () => {
  const r = sample(defaults);
  const email = engine.buildEmail(r.lists[0], r, defaults);
  const html = sendView.sendScreen({ result: r, settings: defaults, dates: engine, sent: {}, showing: 0, email: email });
  assert.match(html, /<span class="muted">To<\/span> <span class="is-missing">No email address yet\. Add it on the Check screen\.<\/span>/);
});

test('Send is locked with a plain message when the totals do not add up', () => {
  const r = sample();
  r.totals.balanced = false;
  const html = sendView.sendScreen({ result: r, settings: withEmails, dates: engine, sent: {}, showing: 0, email: null });
  assert.ok(html.includes(messages.ui.sendLocked().replace(/'/g, '&#39;')));
  assert.doesNotMatch(html, /Copy and open email/);
  assert.doesNotMatch(html, /list-card/);
  assert.match(html, /Download spreadsheet/, 'the record can still be kept, to find the missing row');
});

test('the copy result message shows under the buttons', () => {
  const r = sample();
  const email = engine.buildEmail(r.lists[0], r, withEmails);
  const html = sendView.sendScreen({ result: r, settings: withEmails, dates: engine, sent: {}, showing: 0, email: email, status: { kind: 'good', text: 'Copied.' } });
  assert.match(html, /role="status">.*Copied\.<\/div>/);
});

test('file names are safe and say what they are', () => {
  assert.equal(sendView.draftFileName({ manager: 'Dana Wu' }, '2026-11-30'), 'Dana Wu - stuck candidates 2026-11-30.eml');
  assert.equal(sendView.draftFileName({ manager: 'A/B: "C"?' }, '2026-11-30'), 'A B C - stuck candidates 2026-11-30.eml');
  assert.equal(sendView.draftFileName({ isNoManager: true, manager: '' }, '2026-11-30'), 'No manager - stuck candidates 2026-11-30.eml');
  assert.equal(sendView.spreadsheetFileName('2026-11-30'), 'Stuck candidates 2026-11-30 (all rows).xlsx');
});

test('names on the cards are escaped', () => {
  const r = sample();
  r.lists[0].manager = '<b>Dana</b>';
  const html = sendView.sendScreen({ result: r, settings: withEmails, dates: engine, sent: {}, showing: 1, email: engine.buildEmail(r.lists[1], r, withEmails) });
  assert.match(html, /&lt;b&gt;Dana&lt;\/b&gt;/);
});

// ---------- clipboard ----------

const EMAIL = { html: '<p>Hi</p>', text: 'Hi' };

function FakeItem(parts) { this.parts = parts; }
function FakeBlob(parts, opts) { this.parts = parts; this.type = opts.type; }

test('copy puts HTML and text on the clipboard when the browser allows it', async () => {
  const written = [];
  const env = { clipboard: { write: async (items) => written.push(items) }, ClipboardItem: FakeItem, Blob: FakeBlob, selectText: () => assert.fail('no select') };
  assert.equal(await uiClipboard.copyEmail(EMAIL, env), 'rich');
  assert.deepEqual(Object.keys(written[0][0].parts), ['text/html', 'text/plain']);
  assert.equal(written[0][0].parts['text/html'].parts[0], '<p>Hi</p>');
});

test('copy falls back to text only', () => quietly(async () => {
  let text = '';
  const env = {
    clipboard: { write: async () => { throw new Error('NotAllowedError'); }, writeText: async (t) => { text = t; } },
    ClipboardItem: FakeItem, Blob: FakeBlob, selectText: () => assert.fail('no select')
  };
  assert.equal(await uiClipboard.copyEmail(EMAIL, env), 'text');
  assert.equal(text, 'Hi');
}));

test('copy falls back to selecting the email when there is no clipboard at all', () => quietly(async () => {
  let selected = false;
  assert.equal(await uiClipboard.copyEmail(EMAIL, { selectText: () => { selected = true; } }), 'selected');
  assert.ok(selected);
}));

test('copy selects the email when both clipboard ways are refused', () => quietly(async () => {
  let selected = false;
  const refuse = async () => { throw new Error('NotAllowedError'); };
  const env = { clipboard: { write: refuse, writeText: refuse }, ClipboardItem: FakeItem, Blob: FakeBlob, selectText: () => { selected = true; } };
  assert.equal(await uiClipboard.copyEmail(EMAIL, env), 'selected');
  assert.ok(selected);
}));

test('each clipboard step that fails is logged for whoever sets the tool up', async () => {
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args[0]);
  try {
    await uiClipboard.copyEmail(EMAIL, { selectText: () => {} });
  } finally { console.error = original; }
  assert.equal(logged.length, 2);
});
