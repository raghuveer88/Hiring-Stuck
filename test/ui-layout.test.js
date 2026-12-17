'use strict';
// The pieces every screen shares (ui/layout.js, ui/html.js): header, saved line, result badges, tables.
const test = require('node:test');
const assert = require('node:assert/strict');
const { uiLayout } = require('../ui/layout.js');
const { uiHtml } = require('../ui/html.js');
const { messages } = require('../src/messages.js');
const { engine, runSample } = require('../fixtures/run-sample.js');

test('header: the current step is marked, earlier steps can be clicked, later ones cannot', () => {
  const html = uiLayout.header({ companyName: 'Sample Home Services', current: 2 });
  assert.match(html, /<nav aria-label="Steps" class="stepper"><ol>/);
  assert.match(html, /aria-current="step"><span class="stepper-dot">2<\/span><span class="stepper-label">Check<\/span>/);
  assert.match(html, /<button type="button" class="stepper-step" data-action="go" data-screen="upload">/);
  assert.doesNotMatch(html, /data-screen="send"/);
  assert.match(html, /Sample Home Services/);
  assert.match(html, /Settings<\/button>/);
});

test('header on the Settings screens has a way back instead of the steps', () => {
  assert.match(uiLayout.header({ companyName: 'X', back: 'steps' }), /data-action="leave-settings"/);
  assert.match(uiLayout.header({ companyName: 'X', back: 'steps' }), /Back to the steps/);
  assert.match(uiLayout.header({ companyName: 'X', back: 'settings' }), /Back to Settings/);
  assert.doesNotMatch(uiLayout.header({ companyName: 'X', back: 'steps' }), /aria-label="Steps"/);
});

test('header escapes the company name', () => {
  assert.match(uiLayout.header({ companyName: 'A & <B>', current: 1 }), /A &amp; &lt;B&gt;/);
});

test('the saved line says where it is saved and explains saving in three sentences', () => {
  const html = uiLayout.savedLine();
  assert.match(html, /role="status"/);
  assert.ok(html.includes(messages.ui.savedHere()));
  assert.match(html, /<details class="how-saving"><summary>How saving works<\/summary>/);
  assert.equal((html.match(/<li>/g) || []).length, 3);
});

test('result words: every kept record and set-aside row of the sample gets a badge', () => {
  const r = runSample();
  const byRow = Object.fromEntries(r.records.map(x => [x.row, x]));
  const kai = r.records.find(x => x.name === 'Kai Lopez');
  assert.deepEqual(uiLayout.resultInfo(kai, engine), { kind: 'stuck', label: 'Stuck', text: 'Stuck · 20 days' });
  const coming = r.records.find(x => x.group === 'comingUp');
  assert.match(uiLayout.resultInfo(coming, engine).text, /^Coming up · stuck from \w{3} \d+ \w{3}$/);
  assert.equal(uiLayout.resultInfo(byRow[3], engine).text, 'Needs a check · status date missing');
  const closed = r.records.filter(x => x.group === 'closed').map(x => uiLayout.resultInfo(x, engine));
  assert.ok(closed.every(c => c.kind === 'closed' && /^Closed · (hired|rejected or withdrawn)$/.test(c.text)));
  const fine = r.records.filter(x => x.group === 'fine').map(x => uiLayout.resultInfo(x, engine));
  assert.ok(fine.length && fine.every(f => f.kind === 'fine'));
  const aside = r.setAside.map(s => uiLayout.setAsideInfo(s).text).sort();
  assert.deepEqual(aside, ['Duplicate · earlier stage, row 25 kept', 'Duplicate · earlier stage, row 6 kept', 'Duplicate · exact copy of row 5']);
  // The words follow what decided it, so a set-aside record is never called "older" when it is newer.
  const item = { row: 9, reason: 'older-record', keptRow: 4 };
  assert.equal(uiLayout.setAsideInfo(Object.assign({ keptBy: 'newer' }, item)).text, 'Duplicate · older record, row 4 kept');
  assert.equal(uiLayout.setAsideInfo(Object.assign({ keptBy: 'row' }, item)).text, 'Duplicate · same date and stage, row 4 kept');
  assert.equal(uiLayout.setAsideInfo(item).text, 'Duplicate · other record, row 4 kept');
  assert.equal(uiLayout.resultBadge({ kind: 'stuck', text: 'A <b>' }), '<span class="badge badge-stuck">A &lt;b&gt;</span>');
});

test('dataTable: headings, cells as given, a caption for screen readers', () => {
  const html = uiHtml.dataTable([{ label: 'Row', cls: 'num' }, { label: 'Candidate' }], [['3', uiHtml.esc('Ann <Lee>')]], { caption: 'Rows', rowCls: () => 'is-kept' });
  assert.match(html, /^<div class="t-wrap"><table class="t"><caption class="visually-hidden">Rows<\/caption>/);
  assert.match(html, /<th scope="col" class="num">Row<\/th><th scope="col">Candidate<\/th>/);
  assert.match(html, /<tr class="is-kept"><td class="num">3<\/td><td>Ann &lt;Lee&gt;<\/td><\/tr>/);
});

test('notice and empty state', () => {
  assert.match(uiHtml.notice('warn', 'Careful', 'alert'), /^<div class="notice notice-warn" role="alert">.*<div class="notice-body">Careful<\/div><\/div>$/);
  assert.equal(uiHtml.emptyState('Nobody here', 'Try All.'), '<div class="empty"><div class="empty-title">Nobody here</div><div class="empty-text">Try All.</div></div>');
});

test('with a file read, later steps can be opened again from Upload (QA-10)', () => {
  const none = uiLayout.header({ companyName: '', current: 1 });
  assert.doesNotMatch(none, /data-screen="check"/);
  const two = uiLayout.header({ companyName: '', current: 1, reachable: 2 });
  assert.match(two, /<button type="button" class="stepper-step" data-action="go" data-screen="check">[^]*\(open again\)<\/span><\/button>/);
  assert.doesNotMatch(two, /data-screen="send"/);
  assert.match(uiLayout.header({ companyName: '', current: 2, reachable: 3 }), /data-screen="send">[^]*\(open again\)/);
});
