// The sending record: which lists she marked as sent, when, and to which address,
// for each file and "as of" date. A file is known by a fingerprint of its bytes,
// so the same export dropped again after a reload gets its ticks back, whatever
// its name. Pure functions: the page saves the log (ui/store.js), and the report
// and spreadsheet read it. See PLAN.md section 10.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize) {
  'use strict';

  var KEEP_RUNS = 20;

  // ---------- which lists get an email (shared by Send, the report and the spreadsheet) ----------

  // What the email holds: "Coming up" only when the emails include it (QA-6).
  function inEmail(counts, settings) {
    var c = counts || { stuck: 0, comingUp: 0, needsCheck: 0 };
    var coming = settings && settings.email && settings.email.includeComingUp === false ? 0 : c.comingUp;
    return { stuck: c.stuck, comingUp: coming, needsCheck: c.needsCheck };
  }

  function hasSomething(list, settings) {
    var c = inEmail(list.counts, settings);
    return c.stuck + c.comingUp + c.needsCheck > 0;
  }

  // The lists that get an email: all of them, or only those with something in them (email.skipEmpty).
  // -> [{ list, index }]
  function sendable(result, settings) {
    var skipEmpty = !!(settings && settings.email && settings.email.skipEmpty);
    return (result.lists || [])
      .map(function (list, index) { return { list: list, index: index }; })
      .filter(function (x) { return !skipEmpty || hasSomething(x.list, settings); });
  }

  // ---------- keys ----------

  // FNV-1a over every byte, with the length: the same file always gives the same text.
  function fingerprint(bytes) {
    var hash = 0x811c9dc5;
    for (var i = 0; i < bytes.length; i++) {
      hash ^= bytes[i];
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0') + '-' + bytes.length;
  }

  // One run is one file counted up to one date.
  function runId(fileFingerprint, asOf) {
    return fileFingerprint + '|' + asOf;
  }

  // A list is known by its manager, so a re-run that reorders the lists keeps the ticks.
  function listKey(list) {
    return list.isNoManager ? 'no-manager' : 'manager:' + normalize.normalizeKey(list.manager);
  }

  function listName(list) {
    return list.isNoManager ? 'No manager' : String(list.manager);
  }

  // ---------- the log: { runs: { [runId]: { fileName, asOf, readAt, sent: { [listKey]: { name, to, at } } } } } ----------

  function emptyLog() {
    return { runs: {} };
  }

  function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  // A saved log is only used if it has the right shape; anything else is a problem she is told about.
  function isLog(value) {
    if (!isPlainObject(value) || !isPlainObject(value.runs)) return false;
    return Object.keys(value.runs).every(function (id) {
      var run = value.runs[id];
      return isPlainObject(run) && typeof run.asOf === 'string' && isPlainObject(run.sent);
    });
  }

  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  // run: { id, fileName, asOf, readAt }. The first time a run is seen is kept as its readAt.
  function withRun(log, run) {
    var next = copy(isLog(log) ? log : emptyLog());
    if (!next.runs[run.id]) next.runs[run.id] = { fileName: run.fileName || '', asOf: run.asOf, readAt: run.readAt || '', sent: {} };
    return next;
  }

  // at: 'YYYY-MM-DDTHH:MM' (dates.nowLocalStamp on the page).
  function markSent(log, run, list, at) {
    var next = withRun(log, run);
    next.runs[run.id].sent[listKey(list)] = { name: listName(list), to: list.email || '', at: at };
    return prune(next);
  }

  function unmarkSent(log, run, list) {
    var next = withRun(log, run);
    delete next.runs[run.id].sent[listKey(list)];
    return next;
  }

  // -> { [listKey]: { name, to, at } }, the ticks for this run.
  function sentFor(log, id) {
    var run = isLog(log) ? log.runs[id] : null;
    return run ? copy(run.sent) : {};
  }

  function latestAt(run) {
    return Object.keys(run.sent).reduce(function (latest, key) {
      var at = run.sent[key].at || '';
      return at > latest ? at : latest;
    }, run.readAt || '');
  }

  // Other files counted up to the same date, with at least one list sent, oldest first.
  // -> [{ fileName, readAt, sent: [{ name, to, at }] }]
  function earlierSameDate(log, run) {
    if (!isLog(log)) return [];
    return Object.keys(log.runs)
      .filter(function (id) { return id !== run.id && log.runs[id].asOf === run.asOf && Object.keys(log.runs[id].sent).length; })
      .map(function (id) {
        var r = log.runs[id];
        var sent = Object.keys(r.sent).map(function (k) { return copy(r.sent[k]); })
          .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
        return { fileName: r.fileName, readAt: r.readAt, sent: sent };
      })
      .sort(function (a, b) { return a.readAt < b.readAt ? -1 : a.readAt > b.readAt ? 1 : 0; });
  }

  // Keeps the runs used most recently, so the log stays small.
  function prune(log, keep) {
    var limit = keep || KEEP_RUNS;
    var ids = Object.keys(log.runs);
    if (ids.length <= limit) return log;
    ids.sort(function (a, b) { var x = latestAt(log.runs[a]), y = latestAt(log.runs[b]); return x < y ? 1 : x > y ? -1 : 0; });
    var next = { runs: {} };
    ids.slice(0, limit).forEach(function (id) { next.runs[id] = log.runs[id]; });
    return next;
  }

  // ---------- for the report and the spreadsheet ----------

  // Each list with whether it gets an email this week and, if marked, when it was sent.
  // sent: { [listKey]: { name, to, at } } -> [{ index, key, list, emailed, entry }]
  function listSending(result, settings, sent) {
    var emailed = {};
    sendable(result, settings).forEach(function (x) { emailed[x.index] = true; });
    return (result.lists || []).map(function (list, index) {
      var key = listKey(list);
      var entry = emailed[index] && sent && sent[key] ? sent[key] : null;
      return { index: index, key: key, list: list, emailed: !!emailed[index], entry: entry };
    });
  }

  return {
    sendLog: {
      inEmail: inEmail, hasSomething: hasSomething, sendable: sendable,
      fingerprint: fingerprint, runId: runId, listKey: listKey,
      emptyLog: emptyLog, isLog: isLog, markSent: markSent, unmarkSent: unmarkSent,
      sentFor: sentFor, earlierSameDate: earlierSameDate, prune: prune, listSending: listSending
    }
  };
});
