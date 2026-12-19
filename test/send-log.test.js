'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { sendLog } = require('../src/send-log.js');
const { runSample } = require('../fixtures/run-sample.js');
const { mergeSettings } = require('../src/settings-tools.js');
const defaults = require('../settings.js');

const bytes = (text) => new TextEncoder().encode(text);
const dana = { manager: 'Dana Wu', email: 'dana@x.com', isNoManager: false };
const mike = { manager: 'Mike Torres', email: '', isNoManager: false };
const nobody = { manager: '', email: 'me@x.com', isNoManager: true };

function run(fp, asOf, fileName, readAt) {
  return { id: sendLog.runId(fp, asOf), fileName: fileName || 'export.csv', asOf: asOf, readAt: readAt || asOf + 'T10:40' };
}

test('fingerprint: the same bytes give the same text, one changed byte a different one', () => {
  const a = sendLog.fingerprint(bytes('Name,Status\nAna,Hired\n'));
  assert.equal(a, sendLog.fingerprint(bytes('Name,Status\nAna,Hired\n')));
  assert.match(a, /^[0-9a-f]{8}-22$/, 'eight hex digits, then the length');
  assert.notEqual(a, sendLog.fingerprint(bytes('Name,Status\nAna,Hirad\n')));
  assert.equal(sendLog.fingerprint(new Uint8Array(0)), '811c9dc5-0');
});

test('run and list keys: a run is a file and a date; a list is its manager, not its place', () => {
  assert.equal(sendLog.runId('abc-10', '2026-11-30'), 'abc-10|2026-11-30');
  assert.notEqual(sendLog.runId('abc-10', '2026-11-30'), sendLog.runId('abc-10', '2026-12-01'));
  assert.equal(sendLog.listKey(dana), 'manager:dana wu');
  assert.equal(sendLog.listKey({ manager: ' dana  WU ', isNoManager: false }), 'manager:dana wu');
  assert.equal(sendLog.listKey(nobody), 'no-manager');
});

test('markSent keeps the name, the address and the time; unmarkSent takes it back', () => {
  const r = run('f1', '2026-11-30');
  const log = sendLog.markSent(sendLog.emptyLog(), r, dana, '2026-11-30T10:42');
  assert.deepEqual(sendLog.sentFor(log, r.id), { 'manager:dana wu': { name: 'Dana Wu', to: 'dana@x.com', at: '2026-11-30T10:42' } });
  assert.deepEqual(log.runs[r.id], { fileName: 'export.csv', asOf: '2026-11-30', readAt: '2026-11-30T10:40', sent: sendLog.sentFor(log, r.id) });
  const two = sendLog.markSent(log, r, nobody, '2026-11-30T10:50');
  assert.deepEqual(Object.keys(sendLog.sentFor(two, r.id)), ['manager:dana wu', 'no-manager']);
  assert.equal(sendLog.sentFor(two, r.id)['no-manager'].name, 'No manager');
  const back = sendLog.unmarkSent(two, r, dana);
  assert.deepEqual(Object.keys(sendLog.sentFor(back, r.id)), ['no-manager']);
  assert.deepEqual(Object.keys(sendLog.sentFor(log, r.id)), ['manager:dana wu'], 'the old log is not changed');
});

test('a list with no address yet is still recorded, with an empty address', () => {
  const r = run('f1', '2026-11-30');
  const log = sendLog.markSent(sendLog.emptyLog(), r, mike, '2026-11-30T10:45');
  assert.equal(sendLog.sentFor(log, r.id)['manager:mike torres'].to, '');
});

test('the same file again keeps its first readAt; another date or file has no ticks', () => {
  const first = run('f1', '2026-11-30', 'export.csv', '2026-11-30T10:40');
  const log = sendLog.markSent(sendLog.emptyLog(), first, dana, '2026-11-30T10:42');
  const again = run('f1', '2026-11-30', 'export (1).csv', '2026-11-30T11:30');
  const more = sendLog.markSent(log, again, mike, '2026-11-30T11:31');
  assert.equal(more.runs[first.id].readAt, '2026-11-30T10:40');
  assert.equal(Object.keys(sendLog.sentFor(more, again.id)).length, 2);
  assert.deepEqual(sendLog.sentFor(more, run('f1', '2026-12-01').id), {});
  assert.deepEqual(sendLog.sentFor(more, run('f2', '2026-11-30').id), {});
  assert.deepEqual(sendLog.sentFor(null, first.id), {});
});

test('earlierSameDate: other files for the same date with something sent, oldest first', () => {
  const a = run('fa', '2026-11-30', 'export.csv', '2026-11-30T09:00');
  const b = run('fb', '2026-11-30', 'export (1).csv', '2026-11-30T10:40');
  const other = run('fc', '2026-11-23', 'last-week.csv', '2026-11-23T10:00');
  const empty = run('fd', '2026-11-30', 'nothing-sent.csv', '2026-11-30T08:00');
  const now = run('fe', '2026-11-30', 'export (2).csv', '2026-11-30T11:30');
  let log = sendLog.emptyLog();
  log = sendLog.markSent(log, b, mike, '2026-11-30T10:45');
  log = sendLog.markSent(log, b, dana, '2026-11-30T10:42');
  log = sendLog.markSent(log, a, nobody, '2026-11-30T09:05');
  log = sendLog.markSent(log, other, dana, '2026-11-23T10:05');
  log = sendLog.unmarkSent(sendLog.markSent(log, empty, dana, '2026-11-30T08:01'), empty, dana);
  log = sendLog.markSent(log, now, dana, '2026-11-30T11:31');
  assert.deepEqual(sendLog.earlierSameDate(log, now), [
    { fileName: 'export.csv', readAt: '2026-11-30T09:00', sent: [{ name: 'No manager', to: 'me@x.com', at: '2026-11-30T09:05' }] },
    { fileName: 'export (1).csv', readAt: '2026-11-30T10:40', sent: [
      { name: 'Dana Wu', to: 'dana@x.com', at: '2026-11-30T10:42' },
      { name: 'Mike Torres', to: '', at: '2026-11-30T10:45' }] }
  ]);
  assert.deepEqual(sendLog.earlierSameDate(log, other), [], 'another date is never mentioned');
  assert.deepEqual(sendLog.earlierSameDate(null, now), []);
});

test('prune keeps the 20 runs used most recently', () => {
  let log = sendLog.emptyLog();
  for (let i = 1; i <= 25; i++) {
    const day = '2026-11-' + String(i).padStart(2, '0');
    log = sendLog.markSent(log, run('f' + i, day, 'w' + i + '.csv', day + 'T09:00'), dana, day + 'T09:01');
  }
  const ids = Object.keys(log.runs);
  assert.equal(ids.length, 20);
  assert.ok(!ids.includes(sendLog.runId('f5', '2026-11-05')), 'the oldest five are gone');
  assert.ok(ids.includes(sendLog.runId('f6', '2026-11-06')));
  assert.equal(Object.keys(sendLog.prune(log, 3).runs).length, 3);
});

test('isLog: only a log of the right shape is used', () => {
  assert.equal(sendLog.isLog(sendLog.emptyLog()), true);
  assert.equal(sendLog.isLog({ runs: { x: { asOf: '2026-11-30', sent: {} } } }), true);
  [null, [], 'text', {}, { runs: [] }, { runs: { x: { sent: {} } } }, { runs: { x: { asOf: '2026-11-30', sent: [] } } }].forEach((bad) => {
    assert.equal(sendLog.isLog(bad), false, JSON.stringify(bad));
  });
  const r = run('f1', '2026-11-30');
  assert.deepEqual(Object.keys(sendLog.markSent({ runs: 'broken' }, r, dana, '2026-11-30T10:42').runs), [r.id], 'a broken log starts again');
});

test('sendable: every list, or only those with something in the email (skipEmpty, QA-6)', () => {
  const result = runSample(defaults);
  assert.equal(sendLog.sendable(result, defaults).length, result.lists.length);
  const fake = { lists: [{ counts: { stuck: 0, comingUp: 2, needsCheck: 0 } }, { counts: { stuck: 1, comingUp: 0, needsCheck: 0 } }] };
  const skip = mergeSettings(defaults, { email: { skipEmpty: true, includeComingUp: false } });
  assert.deepEqual(sendLog.sendable(fake, skip).map((x) => x.index), [1]);
  assert.deepEqual(sendLog.inEmail({ stuck: 1, comingUp: 2, needsCheck: 3 }, skip), { stuck: 1, comingUp: 0, needsCheck: 3 });
});

test('listSending: each list, whether it gets an email, and its entry if marked sent', () => {
  const result = runSample(defaults);
  const r = run('f1', '2026-11-30');
  const danaList = result.lists.find((l) => l.manager === 'Dana Wu');
  const log = sendLog.markSent(sendLog.emptyLog(), r, danaList, '2026-11-30T10:42');
  const rows = sendLog.listSending(result, defaults, sendLog.sentFor(log, r.id));
  assert.equal(rows.length, result.lists.length);
  const d = rows.find((x) => x.key === 'manager:dana wu');
  assert.equal(d.emailed, true);
  assert.equal(d.entry.at, '2026-11-30T10:42');
  assert.ok(rows.filter((x) => x.key !== 'manager:dana wu').every((x) => x.entry === null));
});
