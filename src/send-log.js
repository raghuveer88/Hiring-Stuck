// The sending record: which lists she marked as sent, when, to which address, and
// what each email held, for each file and "as of" date. A file is known by a
// fingerprint of its bytes, so the same export dropped again after a reload gets
// its ticks back, whatever its name. What went out is kept as counts and a short
// code per candidate, never names (QA round 2, R2-1). Pure functions: the page
// saves the log (ui/store.js), and the report and spreadsheet read it (src/send-record.js).
// See PLAN.md sections 10 and 11.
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
  // About 2 MB of codes: older runs go first, so a 100,000-row export still fits.
  var KEEP_IDS = 150000;
  var GROUPS = ['stuck', 'comingUp', 'needsCheck'];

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

  function fnv(text, seed) {
    var hash = seed;
    for (var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  }

  function hex(n, width) { return n.toString(16).padStart(8, '0').slice(8 - width); }

  // A candidate in an email, as 12 hex characters: the same person and job give the
  // same code in any export, and the code doesn't give away the name or the email.
  // A row with neither a name nor an email is known by its row number.
  function candidateId(record) {
    var email = normalize.normalizeEmail(record.email);
    var name = normalize.normalizeKey(record.name);
    var who = email || name ? email + '\u0001' + name : 'row:' + record.row;
    var text = who + '\u0001' + normalize.normalizeKey(record.job);
    return hex(fnv(text, 0x811c9dc5), 8) + hex(fnv(text, 0x050c5d1f), 4);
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

  // ---------- the log ----------
  // { runs: { [runId]: { fileName, asOf, readAt, sent: { [listKey]: entry } } } }, where an entry is
  // { name, to, at, counts: { stuck, comingUp, needsCheck }, rows: { stuck: [id], comingUp: [id], needsCheck: [id] },
  //   before: [{ at, to, counts }] }: what the email held when she ticked it, and earlier sends of the same
  // list for this file and date. Entries saved by revision 2 have only { name, to, at }.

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

  function includesComingUp(settings) {
    return !(settings && settings.email && settings.email.includeComingUp === false);
  }

  // The records the list's email holds, by group, as the email shows them.
  function emailRecords(list, settings) {
    var stuck = [].concat(list.veryOld || []);
    (list.actNow || []).forEach(function (g) { stuck = stuck.concat(g.records || []); });
    return { stuck: stuck, comingUp: includesComingUp(settings) ? list.comingUp || [] : [], needsCheck: list.needsCheck || [] };
  }

  // What the email holds now: { counts, rows }, each group's codes once.
  function snapshot(list, settings) {
    var groups = emailRecords(list, settings);
    var rows = {};
    GROUPS.forEach(function (g) {
      var seen = {};
      rows[g] = groups[g].map(candidateId).filter(function (id) { return seen[id] ? false : (seen[id] = true); });
    });
    return { counts: inEmail(list.counts, settings), rows: rows };
  }

  function hasSnapshot(entry) {
    return !!entry && isPlainObject(entry.rows) && GROUPS.every(function (g) { return Array.isArray(entry.rows[g]); });
  }

  // at: 'YYYY-MM-DDTHH:MM' (dates.nowLocalStamp on the page). Marking a list that is already
  // marked (its list changed and she sent it again) keeps the earlier send under before.
  function markSent(log, run, list, at, settings) {
    var next = withRun(log, run);
    var sent = next.runs[run.id].sent;
    var key = listKey(list);
    var old = sent[key];
    var entry = Object.assign({ name: listName(list), to: list.email || '', at: at }, snapshot(list, settings));
    if (old) entry.before = [{ at: old.at, to: old.to || '', counts: old.counts || null }].concat(old.before || []).slice(0, 5);
    sent[key] = entry;
    return prune(next, KEEP_RUNS, run.id);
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

  // listKey -> the latest earlier send of that list: its entry, with fileName, asOf and sameFile.
  function earlierByList(earlier) {
    var map = {};
    (earlier || []).forEach(function (run) {
      run.sent.forEach(function (x) {
        if (map[x.key] && map[x.key].at >= x.at) return;
        var e = Object.assign({}, x, { fileName: run.fileName, asOf: run.asOf, sameFile: run.sameFile });
        delete e.key;
        map[x.key] = e;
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

  function idsIn(run) {
    return Object.keys(run.sent).reduce(function (n, key) {
      var e = run.sent[key];
      return n + (hasSnapshot(e) ? GROUPS.reduce(function (m, g) { return m + e.rows[g].length; }, 0) : 0);
    }, 0);
  }

  // Keeps the runs used most recently, so the log stays small: at most keep runs, and
  // fewer once their codes pass KEEP_IDS. The run just ticked (current) always stays.
  function prune(log, keep, current) {
    var limit = keep || KEEP_RUNS;
    var ids = Object.keys(log.runs);
    ids.sort(function (a, b) {
      if (a === current || b === current) return a === current ? -1 : 1;
      var x = latestAt(log.runs[a]), y = latestAt(log.runs[b]);
      return x < y ? 1 : x > y ? -1 : 0;
    });
    var kept = [];
    var total = 0;
    ids.forEach(function (id) {
      var n = idsIn(log.runs[id]);
      if (kept.length && (kept.length >= limit || total + n > KEEP_IDS)) return;
      kept.push(id);
      total += n;
    });
    if (kept.length === ids.length) return log;
    var next = { runs: {} };
    kept.forEach(function (id) { next.runs[id] = log.runs[id]; });
    return next;
  }

  // ---------- what changed since a send ----------

  function groupOfIds(rows) {
    var map = {};
    GROUPS.forEach(function (g) { (rows[g] || []).forEach(function (id) { if (!map[id]) map[id] = g; }); });
    return map;
  }

  // How the list differs now from the email that went out: { added, gone, moved, toChanged },
  // or null when it is the same. An entry from revision 2 only knows the address.
  function listChanges(entry, list, settings) {
    if (!entry) return null;
    var toChanged = !!entry.to && normalize.normalizeEmail(entry.to) !== normalize.normalizeEmail(list.email || '');
    var out = { added: 0, gone: 0, moved: 0, toChanged: toChanged };
    if (hasSnapshot(entry)) {
      var now = groupOfIds(snapshot(list, settings).rows);
      var then = groupOfIds(entry.rows);
      Object.keys(now).forEach(function (id) { if (!then[id]) out.added++; else if (then[id] !== now[id]) out.moved++; });
      Object.keys(then).forEach(function (id) { if (!now[id]) out.gone++; });
    }
    return out.added || out.gone || out.moved || out.toChanged ? out : null;
  }

  // ---------- for the report and the spreadsheet ----------

  // Each list with whether it gets an email this week, when it was marked as sent for
  // this file and date, and otherwise when it was sent from another file for this same
  // date, and how the list has changed since (listChanges). This same file counted up to
  // another date made different lists, so those sends are never taken as this date's:
  // otherDateText names them instead.
  // -> [{ index, key, list, emailed, entry, earlier, changes }]
  function listSending(result, settings, sent, earlier) {
    var emailed = {};
    var before = earlierByList((earlier || []).filter(function (e) { return !e.sameFile; }));
    sendable(result, settings).forEach(function (x) { emailed[x.index] = true; });
    return (result.lists || []).map(function (list, index) {
      var key = listKey(list);
      var entry = emailed[index] && sent && sent[key] ? sent[key] : null;
      var past = emailed[index] && !entry && before[key] ? before[key] : null;
      return { index: index, key: key, list: list, emailed: !!emailed[index], entry: entry, earlier: past,
        changes: listChanges(entry || past, list, settings) };
    });
  }

  // "2 of 3 lists marked as sent.", how many more went out from another file, and how
  // many have changed since (S10, revision 2; R2-1). otherDateAsOf: the date of this
  // record when lists of this same file were sent with another date (otherDateText).
  function sentSummary(items, count, otherDateAsOf) {
    var emailed = items.filter(function (x) { return x.emailed; });
    var done = emailed.filter(function (x) { return x.entry; }).length;
    var before = emailed.filter(function (x) { return x.earlier; }).length;
    var changed = emailed.filter(function (x) { return (x.entry || x.earlier) && x.changes; }).length;
    var files = emailed.filter(function (x) { return x.earlier; }).map(function (x) { return x.earlier.fileName; })
      .filter(function (name, i, all) { return all.indexOf(name) === i; }).length;
    var lists = count(emailed.length, 'list');
    var text = (emailed.length && done === emailed.length ? 'All ' + lists : done + ' of ' + lists) + ' marked as sent';
    var which = [];
    if (before) which.push('for this file');
    if (otherDateAsOf) which.push('with days counted up to ' + dates.formatLong(otherDateAsOf));
    text += (which.length ? ' ' + which.join(', ') : '') + '.';
    if (before) {
      text += ' ' + (before === 1 ? '1 more was' : before + ' more were') + ' marked as sent from ' + (files > 1 ? 'other files' : 'another file') +
        ' for this same date: see when and from which file.';
    }
    if (changed) text += ' ' + (changed === 1 ? '1 of them has' : changed + ' of them have') + ' changed since ' + (changed === 1 ? 'it was' : 'they were') + ' sent.';
    return text;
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
      fingerprint: fingerprint, runId: runId, listKey: listKey, candidateId: candidateId, emailRecords: emailRecords,
      snapshot: snapshot, hasSnapshot: hasSnapshot, listChanges: listChanges,
      emptyLog: emptyLog, isLog: isLog, markSent: markSent, unmarkSent: unmarkSent,
      sentFor: sentFor, earlierRelated: earlierRelated, earlierByList: earlierByList, earlierWhere: earlierWhere, earlierKind: earlierKind, earlierLeft: earlierLeft, otherDateText: otherDateText,
      prune: prune, listSending: listSending, sentSummary: sentSummary
    }
  };
});
