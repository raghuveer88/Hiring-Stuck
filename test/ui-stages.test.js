'use strict';
// The Hiring stages tiles: every change is a pure function on settings, checked
// with checkSettings afterwards, and a new stage works in a real run of the engine.
const test = require('node:test');
const assert = require('node:assert/strict');

const { uiStages: st } = require('../ui/stages.js');
const { checkSettings } = require('../src/settings-tools.js');
const { runRowsWith } = require('../fixtures/run-sample.js');
const defaults = require('../settings.js');

function copy(x) { return JSON.parse(JSON.stringify(x)); }
const keys = (s) => s.stages.map((g) => g.key);
const statusIndex = (s, name) => s.statuses.findIndex((x) => x.name === name);
const DEFAULT_ORDER = ['new', 'assessmentSent', 'assessmentDone', 'interviewAsked', 'interviewBooked', 'offerOut', 'onHold', 'hired', 'rejected'];

test('the default settings pass the check, so every test below starts clean', () => {
  assert.deepEqual(checkSettings(defaults), []);
  assert.deepEqual(keys(defaults), DEFAULT_ORDER);
});

// ---------- adding, renaming, moving ----------

test('add a stage: a new key, the name typed, a day limit, empty wording, just above Hired', () => {
  const out = st.addStage(defaults, { label: '  Phone   screen ', limitDays: 3 });
  assert.equal(out.key, 'stage1');
  const added = out.settings.stages[st.indexOfStage(out.settings, 'stage1')];
  assert.deepEqual(added, { key: 'stage1', label: 'Phone screen', limitDays: 3, closed: false, reason: '', action: '' });
  assert.deepEqual(keys(out.settings), DEFAULT_ORDER.slice(0, 7).concat(['stage1', 'hired', 'rejected']));
  assert.deepEqual(checkSettings(out.settings), ['The stage "Phone screen" needs a next action: it heads the list in each manager\'s email.'], 'saving waits for its next action');
  assert.deepEqual(checkSettings(st.setStageField(out.settings, 'stage1', 'action', 'Call to book the phone screen')), []);
  assert.equal(defaults.stages.length, 9, 'the settings passed in are not changed');
  assert.equal(st.addStage(out.settings, { label: 'Reference check', limitDays: 5 }).key, 'stage2');
});

test('add a stage is refused without a name or a day limit', () => {
  assert.equal(st.addStage(defaults, { label: '   ', limitDays: 3 }).refused, 'noName');
  assert.equal(st.addStage(defaults, { label: 'Phone screen', limitDays: null }).refused, 'noLimit');
  assert.equal(st.addStage(defaults, { label: 'Phone screen', limitDays: null }).settings, defaults);
});

test('R2-9: an added stage takes a whole number of days up to 365', () => {
  for (const bad of [366, 99999, -1, 2.5]) assert.equal(st.addStage(defaults, { label: 'Phone screen', limitDays: bad }).refused, 'noLimit', String(bad));
  for (const good of [0, 365]) assert.equal(st.addStage(defaults, { label: 'Phone screen', limitDays: good }).key, 'stage1', String(good));
});

test('two stages with the same name are caught by the check', () => {
  const out = st.addStage(defaults, { label: 'offer OUT', limitDays: 3 });
  assert.ok(checkSettings(out.settings).includes('Two stages are called "offer OUT". Give each stage its own name.'));
});

test('add a stage after a chosen stage', () => {
  const out = st.addStage(defaults, { label: 'Phone screen', limitDays: 3, after: 'new' });
  assert.deepEqual(keys(out.settings).slice(0, 3), ['new', 'stage1', 'assessmentSent']);
  const unknown = st.addStage(defaults, { label: 'Phone screen', limitDays: 3, after: 'nope' });
  assert.deepEqual(keys(unknown.settings).slice(-3), ['stage1', 'hired', 'rejected'], 'an unknown stage puts it above Hired');
});

test('rename a stage, including Hired and Rejected', () => {
  let s = st.renameStage(defaults, 'interviewAsked', 'Invited to interview');
  s = st.renameStage(s, 'hired', 'Started work');
  assert.equal(s.stages[3].label, 'Invited to interview');
  assert.equal(s.stages[7].label, 'Started work');
  assert.deepEqual(checkSettings(s), []);
  assert.deepEqual(checkSettings(st.renameStage(defaults, 'offerOut', '')), ['Every stage needs a name.']);
});

test('day limit and wording: set on an open stage, ignored on a closed one', () => {
  let s = st.setStageField(defaults, 'assessmentDone', 'limitDays', 3);
  s = st.setStageField(s, 'assessmentDone', 'reason', 'Nobody called after the assessment');
  assert.equal(s.stages[2].limitDays, 3);
  assert.equal(s.stages[2].reason, 'Nobody called after the assessment');
  const closed = st.setStageField(defaults, 'hired', 'limitDays', 7);
  assert.equal(closed.stages[7].limitDays, null, 'Hired can never be given a day limit');
  assert.equal(st.setStageField(defaults, 'rejected', 'reason', 'x').stages[8].reason, '');
  assert.deepEqual(checkSettings(st.setStageField(defaults, 'offerOut', 'limitDays', null)), ['The stage "Offer out" needs a day limit: a whole number of days, from 0 to 365.']);
});

test('move a stage up and down, and not past either end', () => {
  const up = st.moveStage(defaults, 'onHold', -1);
  assert.deepEqual(keys(up).slice(5, 7), ['onHold', 'offerOut']);
  const down = st.moveStage(defaults, 'new', 1);
  assert.deepEqual(keys(down).slice(0, 2), ['assessmentSent', 'new']);
  assert.deepEqual(keys(st.moveStage(defaults, 'new', -1)), DEFAULT_ORDER);
  assert.deepEqual(keys(st.moveStage(defaults, 'rejected', 1)), DEFAULT_ORDER);
  assert.deepEqual(checkSettings(up), []);
  assert.deepEqual(checkSettings(down), []);
});

test('move by drag: dropped above or below a tile ends in the right place', () => {
  // Dragging "New application" onto the top half of "Offer out" puts it just above.
  let pos = st.dropPosition(defaults, 'new', 'offerOut', false);
  let s = st.moveStageTo(defaults, 'new', pos);
  assert.deepEqual(keys(s).slice(3, 6), ['interviewBooked', 'new', 'offerOut']);
  // Onto the bottom half of it: just below.
  pos = st.dropPosition(defaults, 'new', 'offerOut', true);
  assert.deepEqual(keys(st.moveStageTo(defaults, 'new', pos)).slice(4, 6), ['offerOut', 'new']);
  // Dragging upwards: "On hold" onto the top half of "Assessment sent".
  pos = st.dropPosition(defaults, 'onHold', 'assessmentSent', false);
  s = st.moveStageTo(defaults, 'onHold', pos);
  assert.deepEqual(keys(s).slice(0, 3), ['new', 'onHold', 'assessmentSent']);
  // Dropped on itself: nothing moves.
  assert.deepEqual(keys(st.moveStageTo(defaults, 'offerOut', st.dropPosition(defaults, 'offerOut', 'offerOut', false))), DEFAULT_ORDER);
  assert.deepEqual(keys(st.moveStageTo(defaults, 'new', 99)).slice(-1), ['new']);
  assert.deepEqual(checkSettings(s), []);
});

// ---------- deleting ----------

test('delete is allowed for a stage with no status names', () => {
  const added = st.addStage(defaults, { label: 'Phone screen', limitDays: 3 });
  assert.deepEqual(st.deleteCheck(added.settings, added.key), { ok: true });
  const out = st.deleteStage(added.settings, added.key);
  assert.deepEqual(keys(out.settings), DEFAULT_ORDER);
  assert.equal(out.refused, undefined);
  assert.deepEqual(checkSettings(out.settings), []);
  // On hold now has the status "On Hold" (QA-18), so it stays until that name is moved.
  assert.deepEqual(st.deleteCheck(defaults, 'onHold'), { ok: false, why: 'hasStatusNames' });
});

test('delete is refused, with its reason: status names, needed stages, the score rule', () => {
  assert.deepEqual(st.deleteCheck(defaults, 'offerOut'), { ok: false, why: 'hasStatusNames' });
  assert.deepEqual(st.deleteCheck(defaults, 'hired'), { ok: false, why: 'needed' });
  assert.deepEqual(st.deleteCheck(defaults, 'rejected'), { ok: false, why: 'needed' });
  assert.deepEqual(st.deleteCheck(defaults, 'assessmentSent'), { ok: false, why: 'scoreRule' });
  assert.deepEqual(st.deleteCheck(defaults, 'assessmentDone'), { ok: false, why: 'scoreRule' });
  const refused = st.deleteStage(defaults, 'offerOut');
  assert.equal(refused.refused, 'hasStatusNames');
  assert.equal(refused.settings, defaults, 'nothing changes');
  assert.equal(st.WHY.hasStatusNames, 'Move or remove its status names first.');
});

test('with the score rule off, its stages follow the usual rule', () => {
  const off = copy(defaults);
  off.rules.scoreMeansDone = false;
  assert.deepEqual(st.deleteCheck(off, 'assessmentDone'), { ok: false, why: 'hasStatusNames' });
  let s = st.removeStatusName(off, statusIndex(off, 'Assessment Completed'), 'Assessment Completed').settings;
  s = st.removeStatusName(s, statusIndex(s, 'Assessment Complete'), 'Assessment Complete').settings;
  assert.deepEqual(st.deleteCheck(s, 'assessmentDone'), { ok: true });
  assert.deepEqual(checkSettings(st.deleteStage(s, 'assessmentDone').settings), []);
});

// ---------- status names (chips) ----------

test('adding a name makes a new status in that stage', () => {
  const added = st.addStage(defaults, { label: 'Phone screen', limitDays: 3 });
  const out = st.addStatusName(added.settings, added.key, '  Phone Screen ');
  assert.equal(out.outcome, 'added');
  assert.deepEqual(out.settings.statuses[out.settings.statuses.length - 1], { name: 'Phone Screen', aliases: [], stage: added.key });
  assert.deepEqual(st.deleteCheck(out.settings, added.key), { ok: false, why: 'hasStatusNames' });
  assert.deepEqual(checkSettings(st.setStageField(out.settings, added.key, 'action', 'Call to book the phone screen')), []);
});

test('adding a blank name, or one already on this tile, changes nothing', () => {
  assert.equal(st.addStatusName(defaults, 'new', '  ').outcome, 'blank');
  const here = st.addStatusName(defaults, 'new', 'APPLIED');
  assert.equal(here.outcome, 'alreadyHere');
  assert.equal(here.name, 'Applied');
  assert.equal(here.settings, defaults);
});

test('a name already under another stage moves here, so it is never in two places', () => {
  const out = st.addStatusName(defaults, 'interviewAsked', 'offer made');
  assert.equal(out.outcome, 'moved');
  assert.equal(out.from, 'offerOut');
  const offer = out.settings.statuses.find((x) => x.name === 'Offer Sent');
  assert.deepEqual(offer.aliases, []);
  assert.deepEqual(out.settings.statuses.find((x) => x.name === 'offer made'), { name: 'offer made', aliases: [], stage: 'interviewAsked' });
  assert.deepEqual(checkSettings(out.settings), []);
  // A status's main name can move too: its other spelling takes over as the name.
  const main = st.addStatusName(defaults, 'assessmentDone', 'Send Assessment');
  assert.equal(main.settings.statuses.find((x) => x.stage === 'assessmentSent').name, 'Assessment Sent');
  assert.deepEqual(checkSettings(main.settings), []);
});

test('the check still catches the same name in two places when it arrives another way', () => {
  const s = copy(defaults);
  s.statuses.push({ name: 'Applied', aliases: [], stage: 'onHold' });
  assert.deepEqual(checkSettings(s), ['"Applied" is used for both "New candidate" and "Applied". Use each name once.']);
});

test('removing a chip: another spelling, the main name, then the last spelling', () => {
  const i = statusIndex(defaults, 'New candidate');
  let out = st.removeStatusName(defaults, i, 'Applied');
  assert.deepEqual(out.settings.statuses[i], { name: 'New candidate', aliases: ['New'], stage: 'new' });
  assert.equal(out.removedStatus, false);
  out = st.removeStatusName(out.settings, i, 'New candidate');
  assert.deepEqual(out.settings.statuses[i], { name: 'New', aliases: [], stage: 'new' }, 'the other spelling becomes the name');
  out = st.removeStatusName(out.settings, i, 'New');
  assert.equal(out.removedStatus, true);
  assert.equal(out.settings.statuses.some((x) => x.stage === 'new'), false);
  assert.equal(out.settings.statuses.length, defaults.statuses.length - 1);
  assert.deepEqual(checkSettings(out.settings), []);
  assert.deepEqual(st.deleteCheck(out.settings, 'new'), { ok: true });
});

test('a removed status name is not lost: its rows go to "Needs a check"', () => {
  const s = st.removeStatusName(defaults, statusIndex(defaults, 'New candidate'), 'Applied').settings;
  const result = runRowsWith([['Ann Lee', 'ann@example.com', 'Plumber', 'Dana Wu', 'Applied', '11/20/2026']], s);
  assert.equal(result.totals.needsCheck, 1);
  assert.equal(result.totals.balanced, true);
  assert.deepEqual(result.unknownStatuses.map((u) => u.status), ['Applied']);
});

test('removing the only Hired name is caught by the check before saving', () => {
  const s = st.removeStatusName(defaults, statusIndex(defaults, 'Hired'), 'Hired').settings;
  assert.deepEqual(checkSettings(s), ['At least one status must mean Hired.']);
});

test('clearing a status\'s own wording makes it use its stage\'s', () => {
  const s = copy(defaults);
  const i = statusIndex(s, 'Offer Sent');
  s.statuses[i].reason = 'Offer sent, no reply';
  s.statuses[i].action = 'Phone them';
  const cleared = st.clearStatusWording(s, i);
  assert.deepEqual(cleared.statuses[i], { name: 'Offer Sent', aliases: ['Offer Made'], stage: 'offerOut' });
  assert.equal(s.statuses[i].reason, 'Offer sent, no reply', 'the settings passed in are not changed');
  assert.deepEqual(checkSettings(cleared), []);
});

test('statuses whose stage is gone are found, so they can be shown and fixed', () => {
  const s = copy(defaults);
  s.statuses.push({ name: 'Phone Screen', aliases: [], stage: 'stage9' });
  assert.deepEqual(st.statusesWithoutStage(s), [s.statuses.length - 1]);
  assert.deepEqual(st.statusesWithoutStage(defaults), []);
});

// ---------- the new stage in a real run ----------

function withPhoneScreen() {
  const added = st.addStage(defaults, { label: 'Phone screen', limitDays: 3 });
  let s = st.setStageField(added.settings, added.key, 'reason', 'Phone screen not done after 3 days');
  s = st.setStageField(s, added.key, 'action', 'Call to book the phone screen');
  return st.addStatusName(s, added.key, 'Phone Screen').settings;
}

test('a new stage works in a real run: stuck after its 3 days, with the tile\'s wording', () => {
  const s = withPhoneScreen();
  assert.deepEqual(checkSettings(s), []);
  const result = runRowsWith([
    ['Ann Lee', 'ann@example.com', 'Plumber', 'Dana Wu', 'Phone Screen', '11/26/2026'],
    ['Ben Cole', 'ben@example.com', 'Plumber', 'Dana Wu', 'phone screen', '11/27/2026']
  ], s, '2026-11-30');
  const [ann, ben] = result.records;
  assert.equal(ann.stage, 'stage1');
  assert.equal(ann.days, 4);
  assert.equal(ann.group, 'stuck');
  assert.equal(ann.reason, 'Phone screen not done after 3 days');
  assert.equal(ann.action, 'Call to book the phone screen');
  assert.equal(ben.days, 3);
  assert.equal(ben.group, 'comingUp', '3 days is not more than 3');
  assert.equal(ben.stuckFrom, '2026-12-01');
  assert.equal(result.totals.balanced, true);
});

test('reordering the tiles changes which record is "further along"', () => {
  const s = copy(defaults);
  s.matching.conflictKeep = 'furtherAlong';
  const rows = [
    ['Ann Lee', 'ann@example.com', 'Plumber', 'Dana Wu', 'Interview Scheduled', '11/20/2026'],
    ['Ann Lee', 'ann@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '11/10/2026']
  ];
  const before = runRowsWith(rows, s);
  assert.deepEqual(before.records.map((r) => r.status), ['Offer Sent'], 'Offer out is below Interview booked, so it is further along');
  assert.equal(before.setAside[0].row, 2);
  const moved = st.moveStage(s, 'interviewBooked', 1);
  assert.deepEqual(keys(moved).slice(4, 6), ['offerOut', 'interviewBooked']);
  const after = runRowsWith(rows, moved);
  assert.deepEqual(after.records.map((r) => r.status), ['Interview Scheduled']);
  assert.equal(after.setAside[0].row, 3);
  assert.equal(after.totals.balanced, true);
});

// ---------- dragging: where a drop lands ----------

test('dropAt: over a tile its upper half drops above it, the lower half below; a gap uses the next tile', () => {
  const boxes = [{ key: 'a', top: 0, height: 100 }, { key: 'b', top: 116, height: 100 }, { key: 'c', top: 232, height: 100 }];
  assert.deepEqual(st.dropAt(boxes, 130, 'b'), { key: 'b', after: false });
  assert.deepEqual(st.dropAt(boxes, 200, 'b'), { key: 'b', after: true });
  assert.deepEqual(st.dropAt(boxes, 108, null), { key: 'b', after: false }, 'in the gap above b');
  assert.deepEqual(st.dropAt(boxes, 400, null), { key: 'c', after: true }, 'below the last tile');
  assert.deepEqual(st.dropAt(boxes, 0, 'c'), { key: 'c', after: false }, 'a drop with no position lands above the tile it is on');
  assert.equal(st.dropAt([], 10, null), null);
});

// ---------- the tiles (HTML) ----------

function tileOf(html, key) {
  const start = html.indexOf('<li class="stage-tile');
  const tiles = html.slice(start).split('<li class="stage-tile').slice(1);
  return tiles.find((t) => t.includes('data-stage="' + key + '"'));
}

test('one numbered tile per stage, top to bottom, with why the order matters', () => {
  const html = st.stagesSection(defaults, {});
  assert.deepEqual([...html.matchAll(/<li class="stage-tile[^"]*" data-stage="(\w+)"/g)].map((m) => m[1]), DEFAULT_ORDER);
  assert.deepEqual([...html.matchAll(/<span class="stage-num" aria-hidden="true">(\d+)</g)].map((m) => +m[1]), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.match(html, /If one person has two records for the same job, the tool can keep the one further along\./);
  assert.match(html, /Removing a status name loses no one: rows with that status go to "Needs a check"\./);
  assert.doesNotMatch(html, /(Company|Candidate)(&#39;|')s turn|whose turn/i, 'no "Company\'s turn / Candidate\'s turn" box');
});

test('an open tile: name, "Stuck after [7] days", its status names as chips, and what managers are told', () => {
  const tile = tileOf(st.stagesSection(defaults, {}), 'new');
  assert.match(tile, /draggable="true" data-drag-stage="new"/);
  assert.match(tile, /data-stage-field="label" data-key="new" value="New application"/);
  assert.match(tile, /<span>Stuck after<\/span><input class="f f-days" type="number" min="0" max="365" data-stage-field="limitDays" data-key="new" aria-label="Days before a candidate in New application is stuck" value="7"><span>days<\/span>/);
  assert.deepEqual([...tile.matchAll(/<li class="stage-chip[^"]*"[^>]*><span>([^<]+)<\/span>/g)].map((m) => m[1]), ['New candidate', 'New', 'Applied']);
  assert.match(tile, /<li class="stage-chip is-main"><span>New candidate<\/span><button type="button" class="chip-x" data-action="chip-remove" data-status="0" data-spelling="New candidate" aria-label="Remove New candidate">/);
  assert.match(tile, /title="Another spelling of New candidate"><span>Applied/);
  assert.match(tile, /data-chip-add="new" aria-label="Add a status name to New application" placeholder="Add a status name"/);
  assert.match(tile, /data-stage-field="reason" data-key="new" placeholder="[^"]+" value="Nobody has reviewed this application"/);
  assert.match(tile, /data-stage-field="action" data-key="new" placeholder="[^"]+" value="Review: send the assessment or reject"/);
  assert.match(tile, /data-action="stage-up" data-key="new" aria-label="Move New application up" disabled>/, 'the top tile cannot go up');
  assert.match(tile, /data-action="stage-down" data-key="new" aria-label="Move New application down">/);
});

test('Hired and Rejected: closed, never stuck, always needed, and their status names can still change', () => {
  const html = st.stagesSection(defaults, {});
  const hired = tileOf(html, 'hired');
  const rejected = tileOf(html, 'rejected');
  for (const tile of [hired, rejected]) {
    assert.match(tile, /^ is-closed"/);
    assert.match(tile, /<span class="stage-closed">Closed: never stuck<\/span>/);
    assert.match(tile, /<span class="badge badge-closed">Always needed<\/span>/);
    assert.doesNotMatch(tile, /data-action="stage-delete"|data-stage-field="limitDays"|data-stage-field="reason"|Reason and next action/);
    assert.match(tile, /data-stage-field="label"/, 'they can be renamed');
    assert.match(tile, /data-action="stage-up"/, 'and moved');
  }
  assert.match(hired, /data-spelling="Hired"/);
  assert.match(rejected, /<span>Withdrawn<\/span>/);
  assert.match(rejected, /data-action="stage-down" data-key="rejected" aria-label="Move Rejected or withdrawn down" disabled>/);
});

test('Delete: allowed on an empty stage, and explained when it is not', () => {
  const added = st.addStage(defaults, { label: 'Phone screen', limitDays: 3 });
  const empty = st.stagesSection(added.settings, {});
  assert.match(tileOf(empty, added.key), new RegExp('class="btn btn-quiet btn-small stage-delete btn-danger" data-action="stage-delete" data-key="' + added.key + '" aria-label="Delete Phone screen">'));
  assert.match(tileOf(empty, added.key), /No status names yet\. Add the status from your file that means this stage\./);
  const html = st.stagesSection(defaults, {});
  assert.match(tileOf(html, 'onHold'), /On Hold/);
  assert.match(tileOf(html, 'offerOut'), /data-action="stage-delete" data-key="offerOut" aria-disabled="true" title="Move or remove its status names first\."/);
  const asked = st.stagesSection(defaults, { deleteWhy: 'offerOut' });
  assert.match(tileOf(asked, 'offerOut'), /role="status">.*Can't delete this stage yet\. Move or remove its status names first\./s);
  assert.doesNotMatch(tileOf(asked, 'interviewAsked'), /Can't delete/);
});

test('the score rule\'s stages say on their tiles why they stay, until the rule is off', () => {
  const html = st.stagesSection(defaults, {});
  for (const key of ['assessmentSent', 'assessmentDone']) {
    assert.match(tileOf(html, key), /The score rule uses this stage, so it can&#39;t be deleted while that rule is on\./);
  }
  assert.doesNotMatch(tileOf(html, 'interviewAsked'), /score rule/);
  const off = copy(defaults);
  off.rules.scoreMeansDone = false;
  assert.doesNotMatch(st.stagesSection(off, {}), /The score rule uses this stage/);
});

test('a status with its own wording shows it, with "Use the stage\'s wording"', () => {
  const s = copy(defaults);
  s.statuses[statusIndex(s, 'Offer Sent')].reason = 'Offer sent, no reply';
  const tile = tileOf(st.stagesSection(s, {}), 'offerOut');
  assert.match(tile, /<strong>"Offer Sent" has its own wording\.<\/strong> Reason: Offer sent, no reply<\/div><button type="button" class="link" data-action="status-wording-clear" data-status="5">Use the stage's wording<\/button>/);
  assert.doesNotMatch(tileOf(st.stagesSection(defaults, {}), 'offerOut'), /own wording/);
});

test('a new stage asks for its wording, and its tile shows what a change did with Undo', () => {
  const added = st.addStage(defaults, { label: 'Phone screen', limitDays: 3 });
  const html = st.stagesSection(added.settings, { tileNote: { key: 'stage1', undo: true, text: st.TEXT.removed('Phone Screen') } });
  const tile = tileOf(html, 'stage1');
  assert.match(tile, /Fill these in\. In each manager's email, the next action heads the list and the reason is under it\./);
  assert.match(tile, /&quot;Phone Screen&quot; removed\. Rows with this status will go to &quot;Needs a check&quot;, so no one is lost\. <button type="button" class="link" data-action="stage-undo">Undo<\/button>/);
  assert.doesNotMatch(tileOf(html, 'new'), /Fill these in|Undo/);
});

test('what each change says, in plain words', () => {
  assert.equal(st.TEXT.moved('Offer Made', 'Offer out'), 'Moved "Offer Made" here from "Offer out".');
  assert.equal(st.TEXT.position('On hold', 6, 9), 'On hold is now stage 6 of 9.');
  assert.equal(st.TEXT.deleted('Phone screen'), 'The stage "Phone screen" was deleted.');
  assert.equal(st.stageName(defaults, 'offerOut'), 'Offer out');
});

test('status names with no stage are listed, so they can be removed', () => {
  const s = copy(defaults);
  s.statuses.push({ name: 'Phone Screen', aliases: [], stage: 'stage9' });
  const html = st.stagesSection(s, {});
  assert.match(html, /These status names have no stage, so their rows go to "Needs a check"\./);
  assert.match(html, /data-spelling="Phone Screen"/);
  assert.doesNotMatch(st.stagesSection(defaults, {}), /have no stage/);
});

test('the "Add a stage" form, and what it says when something is missing', () => {
  const html = st.stagesSection(defaults, {});
  assert.match(html, /<h3 class="stage-add-title">Add a stage<\/h3>/);
  assert.match(html, /id="new-stage-name" class="f" type="text" data-new-stage="label" placeholder="For example: Phone screen" value=""/);
  assert.match(html, /id="new-stage-days" class="f f-days" type="number" min="0" max="365" data-new-stage="limitDays" value="7"/);
  assert.match(html, /<label for="new-stage-after" class="field-label">Put it after<\/label><select id="new-stage-after" class="f" data-new-stage="after">[^]*<option value="onHold" selected>On hold<\/option>/);
  assert.match(html, /Check that the stage before it still has the right next action\./);
  assert.match(st.stagesSection(defaults, { add: { after: 'new' } }), /<option value="new" selected>New application<\/option>/);
  const noName = st.stagesSection(defaults, { add: { label: '', limitDays: '3', problem: 'noName' } });
  assert.match(noName, /data-new-stage="label" placeholder="For example: Phone screen" value="" aria-invalid="true"/);
  assert.match(noName, /role="alert">Type the stage&#39;s name first\./);
  assert.match(st.stagesSection(defaults, { add: { label: 'Phone screen', limitDays: '', problem: 'noLimit' } }), /value="Phone screen".*data-new-stage="limitDays" value="" aria-invalid="true"/s);
});

test('under the tiles: count weekends and consider closing, in plain words, and both can be changed', () => {
  const html = st.stagesSection(defaults, {});
  assert.match(html, /id="weekends" type="checkbox" data-bind="rules.countDays" data-kind="weekends" checked><label for="weekends"><strong>Count Saturdays and Sundays<\/strong>/);
  assert.match(html, /Ticked, every day counts\. Not ticked, only Monday to Friday count\./);
  // Days since the status last changed, as in the email's "Waiting more than 45 days" (QA-22).
  assert.match(html, /<span>Suggest closing a candidate who has waited more than<\/span><input class="f f-days" type="number" data-bind="rules.considerClosingAfterDays" data-kind="number" id="close-after" min="1" max="365" value="45"><span>days<\/span>/);
  assert.match(html, /Counted from the last status change\./);
  const working = mergeSettingsFor({ rules: { countDays: 'working' } });
  assert.match(st.stagesSection(working, {}), /data-kind="weekends">/);
});

test('everything from the settings is escaped on the tiles', () => {
  let s = st.renameStage(defaults, 'onHold', '<b>On "hold"</b>');
  s = st.addStatusName(s, 'onHold', 'Paused <i>').settings;
  const tile = tileOf(st.stagesSection(s, {}), 'onHold');
  assert.doesNotMatch(tile, /<b>|<i>/);
  assert.match(tile, /value="&lt;b&gt;On &quot;hold&quot;&lt;\/b&gt;"/);
  assert.match(tile, /<span>Paused &lt;i&gt;<\/span>/);
});

function mergeSettingsFor(overrides) {
  return require('../src/settings-tools.js').mergeSettings(defaults, overrides);
}
