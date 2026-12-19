// The sending record: which lists she marked as sent, when, and to which address,
// for each file and "as of" date. A file is known by a fingerprint of its bytes,
// so the same export dropped again after a reload gets its ticks back, whatever
// its name. Pure functions: the page saves the log (ui/store.js), and the report
// and spreadsheet read it. See PLAN.md section 10.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'), require('./dates.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize, dates) {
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

  function fileOf(id) {
    return String(id).split('|')[0];
  }

  function byText(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  // Earlier runs with at least one list sent that the same managers may already have had:
  // another file counted up to the same date, or this same file counted up to another
  // date (she finishes the next day). Oldest first.
  // -> [{ fileName, readAt, asOf, sameFile, sent: [{ key, name, to, at }] }]
  function earlierRelated(log, run) {
    if (!isLog(log)) return [];
    return Object.keys(log.runs)
      .filter(function (id) {
        var r = log.runs[id];
        return id !== run.id && Object.keys(r.sent).length && (r.asOf === run.asOf || fileOf(id) === fileOf(run.id));
      })
      .map(function (id) {
        var r = log.runs[id];
        var sent = Object.keys(r.sent).map(function (k) { return Object.assign({ key: k }, copy(r.sent[k])); })
          .sort(function (a, b) { return byText(a.at, b.at); });
        return { fileName: r.fileName, readAt: r.readAt, asOf: r.asOf, sameFile: fileOf(id) === fileOf(run.id), sent: sent };
      })
      .sort(function (a, b) { return byText(a.readAt, b.readAt); });
  }

  // listKey -> the latest earlier send of that list: { name, to, at, fileName, asOf, sameFile }.
  function earlierByList(earlier) {
    var map = {};
    (earlier || []).forEach(function (run) {
      run.sent.forEach(function (x) {
        if (map[x.key] && map[x.key].at >= x.at) return;
        map[x.key] = { name: x.name, to: x.to, at: x.at, fileName: run.fileName, asOf: run.asOf, sameFile: run.sameFile };
      });
    });
    return map;
  }

  // Where an earlier send came from: 'from "export.csv"' or 'from this file, counted up to Mon 30 Nov 2026'.
  function earlierWhere(e) {
    return e.sameFile ? 'from this file, counted up to ' + dates.formatLong(e.asOf) : 'from "' + e.fileName + '"';
  }

  // What the earlier sends were: kind 'otherFile' (another file, this date), 'otherDate'
  // (this file, another date) or 'both'; files: how many other files; days: the other
  // dates of this file, oldest first; asOf: that date when there is just one.
  function earlierKind(earlier) {
    var all = earlier || [];
    var days = all.filter(function (e) { return e.sameFile; }).map(function (e) { return e.asOf; }).sort(byText);
    var files = all.length - days.length;
    var kind = !days.length ? 'otherFile' : files ? 'both' : 'otherDate';
    return { kind: kind, asOf: kind === 'otherDate' && days.length === 1 ? days[0] : '', files: files, days: days };
  }

  // The earlier sends of lists not ticked for this file and date: the ones still worth
  // a warning before she sends. sent: sentFor this run.
  function earlierLeft(earlier, sent) {
    return (earlier || []).map(function (e) {
      return Object.assign({}, e, { sent: e.sent.filter(function (x) { return !(sent && sent[x.key]); }) });
    }).filter(function (e) { return e.sent.length; });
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

  // Each list with whether it gets an email this week, when it was marked as sent for
  // this file and date, and otherwise when it was sent from another file for this same
  // date. This same file counted up to another date made different lists, so those
  // sends are never taken as this date's: otherDateText names them instead.
  // -> [{ index, key, list, emailed, entry, earlier }]
  function listSending(result, settings, sent, earlier) {
    var emailed = {};
    var before = earlierByList((earlier || []).filter(function (e) { return !e.sameFile; }));
    sendable(result, settings).forEach(function (x) { emailed[x.index] = true; });
    return (result.lists || []).map(function (list, index) {
      var key = listKey(list);
      var entry = emailed[index] && sent && sent[key] ? sent[key] : null;
      var past = emailed[index] && !entry && before[key] ? before[key] : null;
      return { index: index, key: key, list: list, emailed: !!emailed[index], entry: entry, earlier: past };
    });
  }

  // "2 of 3 lists marked as sent.", and how many more went out earlier (S10, revision 2).
  function sentSummary(items, count) {
    var emailed = items.filter(function (x) { return x.emailed; });
    var done = emailed.filter(function (x) { return x.entry; }).length;
    var before = emailed.filter(function (x) { return x.earlier; }).length;
    var files = emailed.filter(function (x) { return x.earlier; }).map(function (x) { return x.earlier.fileName; })
      .filter(function (name, i, all) { return all.indexOf(name) === i; }).length;
    var lists = count(emailed.length, 'list');
    var text = (emailed.length && done === emailed.length ? 'All ' + lists : done + ' of ' + lists) + ' marked as sent';
    if (!before) return text + '.';
    return text + ' for this file. ' + (before === 1 ? '1 more was' : before + ' more were') +
      ' marked as sent from ' + (files > 1 ? 'other files' : 'another file') + ' for this same date: see when and from which file.';
  }

  // Sends of this same file counted up to another date, said once at the top of the
  // record (the owner chose this on 2026-12-18): "Lists from this same file, with days
  // counted up to Mon 30 Nov 2026, were marked as sent: ... with days counted up to <asOf>."
  function otherDateText(earlier, joinAnd, asOf) {
    var runs = (earlier || []).filter(function (e) { return e.sameFile; });
    if (!runs.length) return '';
    var names = 0;
    var parts = runs.map(function (e) {
      names += e.sent.length;
      var one = e.sent.length === 1;
      return (one ? 'A list' : 'Lists') + ' from this same file, with days counted up to ' + dates.formatLong(e.asOf) + ', ' +
        (one ? 'was' : 'were') + ' marked as sent: ' + joinAnd(e.sent.map(function (x) { return x.name + ' (' + dates.formatStamp(x.at) + ')'; })) + '.';
    });
    return parts.join(' ') + (names === 1 ? ' That list had' : ' Those lists had') + ' different days and groups, so this record shows only what was marked as sent' +
      ' with days counted up to ' + dates.formatLong(asOf) + '.';
  }

  return {
    sendLog: {
      inEmail: inEmail, hasSomething: hasSomething, sendable: sendable,
      fingerprint: fingerprint, runId: runId, listKey: listKey,
      emptyLog: emptyLog, isLog: isLog, markSent: markSent, unmarkSent: unmarkSent,
      sentFor: sentFor, earlierRelated: earlierRelated, earlierByList: earlierByList, earlierWhere: earlierWhere, earlierKind: earlierKind, earlierLeft: earlierLeft, otherDateText: otherDateText,
      prune: prune, listSending: listSending, sentSummary: sentSummary
    }
  };
});
