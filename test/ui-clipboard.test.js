'use strict';
// Copying an email: HTML and text, then text only, then selecting it on screen.
// Moved here from ui-send.test.js; the behaviour is unchanged.
const test = require('node:test');
const assert = require('node:assert/strict');

const { uiClipboard } = require('../ui/clipboard.js');

const EMAIL = { html: '<p>Hi</p>', text: 'Hi' };

function FakeItem(parts) { this.parts = parts; }
function FakeBlob(parts, opts) { this.parts = parts; this.type = opts.type; }

function quietly(fn) {
  const original = console.error;
  console.error = () => {};
  return Promise.resolve().then(fn).finally(() => { console.error = original; });
}

test('copy puts HTML and text on the clipboard when the browser allows it', async () => {
  const written = [];
  const env = { clipboard: { write: async (items) => written.push(items) }, ClipboardItem: FakeItem, Blob: FakeBlob, selectText: () => assert.fail('no select') };
  assert.equal(await uiClipboard.copyEmail(EMAIL, env), 'rich');
  assert.deepEqual(Object.keys(written[0][0].parts), ['text/html', 'text/plain']);
  assert.equal(written[0][0].parts['text/html'].parts[0], '<p>Hi</p>');
  assert.equal(written[0][0].parts['text/plain'].parts[0], 'Hi');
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

test('copy falls back to text only when the browser has no rich copy at all', () => quietly(async () => {
  let text = '';
  const env = { clipboard: { writeText: async (t) => { text = t; } }, Blob: FakeBlob, selectText: () => assert.fail('no select') };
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
  assert.ok(logged.every((line) => line.startsWith('Stuck candidates: ')));
});
