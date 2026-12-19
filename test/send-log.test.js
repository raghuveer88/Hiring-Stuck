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

test('earlierRelated: other files for the same date, and this file on another date, oldest first', () => {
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
  assert.deepEqual(sendLog.earlierRelated(log, now), [
    { fileName: 'export.csv', readAt: '2026-11-30T09:00', asOf: '2026-11-30', sameFile: false,
      sent: [{ key: 'no-manager', name: 'No manager', to: 'me@x.com', at: '2026-11-30T09:05' }] },
    { fileName: 'export (1).csv', readAt: '2026-11-30T10:40', asOf: '2026-11-30', sameFile: false, sent: [
      { key: 'manager:dana wu', name: 'Dana Wu', to: 'dana@x.com', at: '2026-11-30T10:42' },
      { key: 'manager:mike torres', name: 'Mike Torres', to: '', at: '2026-11-30T10:45' }] }
  ]);
  assert.deepEqual(sendLog.earlierRelated(log, other), [], 'another file on another date is never mentioned');
  assert.deepEqual(sendLog.earlierRelated(null, now), []);
});

test('earlierRelated: the same file counted up to another date (she finishes the next day)', () => {
  const monday = run('f1', '2026-11-30', 'export.csv', '2026-11-30T10:40');
  const tuesday = run('f1', '2026-12-01', 'export.csv', '2026-12-01T09:00');
  const log = sendLog.markSent(sendLog.emptyLog(), monday, dana, '2026-11-30T10:42');
  assert.deepEqual(sendLog.earlierRelated(log, tuesday), [{ fileName: 'export.csv', readAt: '2026-11-30T10:40', asOf: '2026-11-30', sameFile: true,
    sent: [{ key: 'manager:dana wu', name: 'Dana Wu', to: 'dana@x.com', at: '2026-11-30T10:42' }] }]);
  const byList = sendLog.earlierByList(sendLog.earlierRelated(log, tuesday));
  assert.deepEqual(byList, { 'manager:dana wu': { name: 'Dana Wu', to: 'dana@x.com', at: '2026-11-30T10:42', fileName: 'export.csv', asOf: '2026-11-30', sameFile: true } });
  assert.equal(sendLog.earlierWhere(byList['manager:dana wu']), 'from this file, counted up to Mon 30 Nov 2026');
  assert.equal(sendLog.earlierWhere({ sameFile: false, fileName: 'export (1).csv' }), 'from "export (1).csv"');
});

test('earlierByList keeps the latest earlier send of each list', () => {
  const byList = sendLog.earlierByList([
    { fileName: 'a.csv', asOf: '2026-11-30', sameFile: false, sent: [{ key: 'k', name: 'Dana Wu', to: '', at: '2026-11-30T09:00' }] },
    { fileName: 'b.csv', asOf: '2026-11-30', sameFile: false, sent: [{ key: 'k', name: 'Dana Wu', to: '', at: '2026-11-30T10:00' }] }]);
  assert.equal(byList.k.fileName, 'b.csv');
});

test('listSending and sentSummary: a list sent only from an earlier file is named, not counted as unsent', () => {
  const result = runSample(defaults);
  const morning = run('f1', '2026-11-30', 'export.csv', '2026-11-30T09:00');
  const later = run('f2', '2026-11-30', 'export (1).csv', '2026-11-30T11:00');
  const danaList = result.lists.find((l) => l.manager === 'Dana Wu');
  const mikeList = result.lists.find((l) => l.manager === 'Mike Torres');
  let log = sendLog.markSent(sendLog.emptyLog(), morning, danaList, '2026-11-30T09:05');
  log = sendLog.markSent(log, morning, mikeList, '2026-11-30T09:06');
  log = sendLog.markSent(log, later, mikeList, '2026-11-30T11:05');
  const items = sendLog.listSending(result, defaults, sendLog.sentFor(log, later.id), sendLog.earlierRelated(log, later));
  const d = items.find((x) => x.key === 'manager:dana wu');
  const m = items.find((x) => x.key === 'manager:mike torres');
  assert.equal(d.entry, null);
  assert.equal(d.earlier.at, '2026-11-30T09:05');
  assert.equal(m.entry.at, '2026-11-30T11:05');
  assert.equal(m.earlier, null, 'ticked for this file: the earlier send is not needed');
  const { count } = require('../src/messages.js').messages;
  assert.equal(sendLog.sentSummary(items, count), '1 of 3 lists marked as sent for this file. 1 more was marked as sent from another file for this same date: see when and from which file.');
  assert.equal(sendLog.sentSummary(sendLog.listSending(result, defaults, {}, []), count), '0 of 3 lists marked as sent.');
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

test('earlierKind: another file for this date, this file for another date, or both', () => {
  const f = (sameFile, asOf) => ({ fileName: 'x.csv', readAt: '', asOf, sameFile, sent: [] });
  assert.deepEqual(sendLog.earlierKind([f(false, '2026-11-30')]), { kind: 'otherFile', asOf: '', files: 1, days: [] });
  assert.deepEqual(sendLog.earlierKind([f(false, '2026-11-30'), f(false, '2026-11-30')]), { kind: 'otherFile', asOf: '', files: 2, days: [] });
  assert.deepEqual(sendLog.earlierKind([f(true, '2026-11-30')]), { kind: 'otherDate', asOf: '2026-11-30', files: 0, days: ['2026-11-30'] });
  assert.deepEqual(sendLog.earlierKind([f(true, '2026-12-19'), f(true, '2026-12-18')]), { kind: 'otherDate', asOf: '', files: 0, days: ['2026-12-18', '2026-12-19'] }, 'two other dates: no one date to go back to');
  assert.deepEqual(sendLog.earlierKind([f(true, '2026-11-30'), f(false, '2026-12-01')]), { kind: 'both', asOf: '', files: 1, days: ['2026-11-30'] });
  assert.deepEqual(sendLog.earlierKind(undefined), { kind: 'otherFile', asOf: '', files: 0, days: [] });
});

test('this same file counted up to another date: its sends are never taken as this date\'s, only named', () => {
  const result = runSample(defaults);
  const danaList = result.lists.find((l) => l.manager === 'Dana Wu');
  const mikeList = result.lists.find((l) => l.manager === 'Mike Torres');
  const monday = run('f1', '2026-11-30', 'export.csv', '2026-11-30T09:00');
  const tuesday = run('f1', '2026-12-01', 'export.csv', '2026-12-01T09:00');
  let log = sendLog.markSent(sendLog.emptyLog(), monday, danaList, '2026-11-30T09:05');
  log = sendLog.markSent(log, monday, mikeList, '2026-11-30T09:06');
  const earlier = sendLog.earlierRelated(log, tuesday);
  const items = sendLog.listSending(result, defaults, {}, earlier);
  assert.ok(items.every((x) => !x.entry && !x.earlier), 'the lists for 1 Dec are not the ones that went out');
  const { count, joinAnd } = require('../src/messages.js').messages;
  assert.equal(sendLog.sentSummary(items, count), '0 of 3 lists marked as sent.');
  assert.equal(sendLog.otherDateText(earlier, joinAnd, '2026-12-01'), 'Lists from this same file, with days counted up to Mon 30 Nov 2026, were marked as sent: ' +
    'Dana Wu (Mon 30 Nov 2026, 09:05) and Mike Torres (Mon 30 Nov 2026, 09:06). Those lists had different days and groups, so this record shows only what was marked as sent with days counted up to Tue 1 Dec 2026.');
  const one = sendLog.markSent(sendLog.emptyLog(), monday, danaList, '2026-11-30T09:05');
  assert.equal(sendLog.otherDateText(sendLog.earlierRelated(one, tuesday), joinAnd, '2026-12-01'), 'A list from this same file, with days counted up to Mon 30 Nov 2026, was marked as sent: ' +
    'Dana Wu (Mon 30 Nov 2026, 09:05). That list had different days and groups, so this record shows only what was marked as sent with days counted up to Tue 1 Dec 2026.');
  assert.equal(sendLog.otherDateText([], joinAnd, '2026-12-01'), '');
  assert.equal(sendLog.otherDateText(undefined, joinAnd, '2026-12-01'), '');
});

test('earlierLeft: only the earlier sends of lists not ticked for this file and date', () => {
  const earlier = [{ fileName: 'a.csv', readAt: '', asOf: '2026-11-30', sameFile: false, sent: [{ key: 'manager:dana wu', name: 'Dana Wu', to: '', at: '2026-11-30T09:00' }, { key: 'no-manager', name: 'No manager', to: '', at: '2026-11-30T09:01' }] },
    { fileName: 'b.csv', readAt: '', asOf: '2026-11-30', sameFile: false, sent: [{ key: 'manager:dana wu', name: 'Dana Wu', to: '', at: '2026-11-30T10:00' }] }];
  const left = sendLog.earlierLeft(earlier, { 'manager:dana wu': { name: 'Dana Wu', to: '', at: '2026-11-30T11:00' } });
  assert.deepEqual(left.map((e) => [e.fileName, e.sent.map((x) => x.name)]), [['a.csv', ['No manager']]], 'a run with nothing left is dropped');
  assert.equal(earlier[0].sent.length, 2, 'the record itself is not changed');
  assert.deepEqual(sendLog.earlierLeft(undefined, {}), []);
});

test('sentSummary says "other files" when the earlier sends came from more than one', () => {
  const { count } = require('../src/messages.js').messages;
  const item = (fileName) => ({ emailed: true, entry: null, earlier: { fileName } });
  assert.equal(sendLog.sentSummary([item('a.csv'), item('b.csv'), { emailed: true, entry: null, earlier: null }], count),
    '0 of 3 lists marked as sent for this file. 2 more were marked as sent from other files for this same date: see when and from which file.');
});
