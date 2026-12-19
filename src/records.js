// Turning rows into candidate records, and sorting out rows that describe the
// same person: exact copies, conflicting records for one job, people who
// applied for more than one job, and one email used with different names.
// See DEFINITION.md decision 11 and PLAN.md 4.2. All text is compared through
// src/normalize.js (PLAN rule 9); the cleaned display text is what she sees.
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

  var FIELDS = ['name', 'email', 'job', 'manager', 'status', 'statusDate', 'phone', 'score'];

  function addFlag(record, flag) {
    if (record.flags.indexOf(flag) < 0) record.flags.push(flag);
  }

  function cellText(cells, index) {
    return index === undefined ? '' : normalize.cleanDisplay(cells[index]);
  }

  function isBlankRow(cells) {
    return cells.every(function (cell) { return normalize.cleanDisplay(cell) === ''; });
  }

  // Turns the table into entries: { row, cells, record, dateProblem, personKey,
  // jobKey }. headerIndex is where the column names are (0 when left out); the
  // rows above it are blank. Blank rows are listed by row number, never turned into records.
  function readRows(table, found, settings, headerIndex) {
    var top = headerIndex || 0;
    var entries = [];
    var blankRows = [];
    for (var i = 0; i < table.length; i++) {
      if (i === top) continue;
      var cells = table[i] || [];
      if (i < top || isBlankRow(cells)) blankRows.push(i + 1);
      else entries.push(makeEntry(i + 1, cells, found, settings));
    }
    return { entries: entries, blankRows: blankRows };
  }

  function makeEntry(row, cells, found, settings) {
    var text = {};
    FIELDS.forEach(function (field) { text[field] = cellText(cells, found[field]); });
    var parsed = dates.parseDate(text.statusDate, settings.dateOrder);
    var record = {
      row: row, name: text.name, email: text.email, job: text.job, manager: text.manager,
      status: text.status, statusDateText: text.statusDate, phone: text.phone,
      statusDate: parsed.date || null,
      score: normalize.parseScore(text.score),
      stage: null, group: null, days: null, stuckFrom: null,
      reason: '', action: '', checkReason: null,
      flags: [], alsoApplied: [], veryOld: false
    };
    if (!record.email && record.name) addFlag(record, 'no-email');
    // "N/A" or "Unassigned" as the manager means no manager: the row comes to her.
    var managerWord = normalize.meansNobody(text.manager) ? text.manager : '';
    if (managerWord) { record.manager = ''; addFlag(record, 'manager-means-nobody'); }
    return {
      managerWord: managerWord,
      row: row,
      cells: cells,
      record: record,
      dateProblem: parsed.date ? null : (parsed.problem || 'unreadable'),
      onlyOrder: dates.onlyOrder(text.statusDate),
      personKey: personKeyOf(record),
      jobKey: normalize.normalizeKey(record.job),
      emailIndex: found.email
    };
  }

  // The same person: the same email (flagSharedEmails adds the name when one email
  // has different names). With no email, the same name and job, so a row with no
  // email never matches a row that has one, and is only compared to report it.
  function personKeyOf(record) {
    var email = normalize.normalizeEmail(record.email);
    if (email) return 'email:' + email;
    var name = normalize.normalizeKey(record.name);
    if (name) return 'name:' + name + '\u0001' + normalize.normalizeKey(record.job);
    return null;
  }

  // Every cell compared with normalizeKey, the email cell with normalizeEmail.
  // Trailing empty cells are dropped, so a short row equals the same row padded.
  function copyKeyOf(entry) {
    var keys = entry.cells.map(function (cell, index) {
      return index === entry.emailIndex ? normalize.normalizeEmail(cell) : normalize.normalizeKey(cell);
    });
    while (keys.length && keys[keys.length - 1] === '') keys.pop();
    return keys.join('\u0001');
  }

  // keptBy (two records for one job only): what decided it, 'newer' | 'further' | 'reapplied' | 'row'.
  function setAsideItem(entry, reason, keptRow, keptBy) {
    var r = entry.record;
    var item = { row: entry.row, reason: reason, keptRow: keptRow,
      name: r.name, job: r.job, status: r.status, statusDateText: r.statusDateText,
      email: r.email, phone: r.phone, manager: r.manager, score: r.score };
    if (keptBy) item.keptBy = keptBy;
    return item;
  }

  // The first of each set of exact copies is kept; the others are set aside.
  function setAsideExactCopies(entries) {
    var firstByKey = new Map();
    var kept = [];
    var setAside = [];
    entries.forEach(function (entry) {
      var key = copyKeyOf(entry);
      var first = firstByKey.get(key);
      if (!first) { firstByKey.set(key, entry); kept.push(entry); return; }
      addFlag(first.record, 'has-exact-copy');
      setAside.push(setAsideItem(entry, 'exact-copy', first.row));
    });
    return { kept: kept, setAside: setAside };
  }

  function groupBy(entries, keyOf) {
    var groups = new Map();
    entries.forEach(function (entry) {
      var key = keyOf(entry);
      if (key === null) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    });
    return groups;
  }

  // One email with different names is two (or more) people: a family can share
  // an address. Each name gets its own person key, and every row is flagged.
  // Returns [{ email, names, rows }] for the note, names in row order.
  function flagSharedEmails(entries) {
    var found = [];
    groupBy(entries, function (e) { return e.personKey && e.personKey.indexOf('email:') === 0 ? e.personKey : null; })
      .forEach(function (group) {
        var names = distinctBy(group, function (e) { return normalize.normalizeKey(e.record.name); })
          .map(function (e) { return e.record.name; });
        if (names.length < 2) return;
        group.forEach(function (e) {
          addFlag(e.record, 'same-email-different-names');
          e.personKey = e.personKey + '\u0001' + normalize.normalizeKey(e.record.name);
        });
        found.push({ email: group[0].record.email, names: names, rows: group.map(function (e) { return e.row; }) });
      });
    return found;
  }

  // The first entry for each non-empty key, in the order given.
  function distinctBy(entries, keyOf) {
    var seen = {};
    return entries.filter(function (entry) {
      var key = keyOf(entry);
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  // Which of two records for one job to keep: > 0 keeps a, < 0 keeps b.
  // Returns null when the tool can't judge (an unknown status where the stage decides).
  function compareRecords(a, b, options) {
    var byDate = a.record.statusDate === b.record.statusDate ? 0 : (a.record.statusDate > b.record.statusDate ? 1 : -1);
    var rankA = a.record.stage ? options.stageRank[a.record.stage] : undefined;
    var rankB = b.record.stage ? options.stageRank[b.record.stage] : undefined;
    var stageKnown = rankA !== undefined && rankB !== undefined;
    var byStage = stageKnown ? Math.sign(rankA - rankB) : 0;
    // A Hired or Rejected record older than an open one: the candidate applied
    // again after that application closed, so the open record is the live one.
    if (options.keep === 'furtherAlong' && stageKnown && byDate) {
      var closedA = !!(options.closedStages || {})[a.record.stage];
      var closedB = !!(options.closedStages || {})[b.record.stage];
      if (closedA !== closedB && (closedA ? byDate < 0 : byDate > 0)) return { sign: byDate, by: 'reapplied' };
    }
    var order = options.keep === 'furtherAlong' ? ['stage', 'date'] : ['date', 'stage'];
    for (var i = 0; i < order.length; i++) {
      if (order[i] === 'date' && byDate) return { sign: byDate, by: 'newer' };
      if (order[i] === 'stage') {
        if (!stageKnown) return null;
        if (byStage) return { sign: byStage, by: 'further' };
      }
    }
    return { sign: Math.sign(a.row - b.row), by: 'row' };
  }

  // The record to keep from a group of dated records, with the reason each
  // other one lost, or null if any comparison can't be judged.
  function pickKept(group, options) {
    var best = group[0];
    for (var i = 1; i < group.length; i++) {
      var c = compareRecords(group[i], best, options);
      if (!c) return null;
      if (c.sign > 0) best = group[i];
    }
    var losers = [];
    for (var j = 0; j < group.length; j++) {
      if (group[j] === best) continue;
      var lost = compareRecords(best, group[j], options);
      if (!lost) return null;
      losers.push({ entry: group[j], by: lost.by });
    }
    return { best: best, losers: losers };
  }

  // The flag on a kept record says what decided it: the newer date, the stage
  // further along, a new application after a closed one, or (same date and stage) the later row.
  var KEPT_FLAG = { newer: 'kept-newer-record', further: 'kept-further-record', reapplied: 'kept-reapplied', row: 'kept-later-row' };

  function isDated(entry, asOf) { return !!entry.record.statusDate && entry.record.statusDate <= asOf; }

  // Why two or more records for one job were all kept: 'noEmail' (nothing shows
  // they are one person), 'noDate' or 'unknownStatus' (nothing to compare).
  function whyBothKept(group, asOf) {
    if (group[0].personKey.indexOf('name:') === 0) return 'noEmail';
    return group.some(function (e) { return !isDated(e, asOf); }) ? 'noDate' : 'unknownStatus';
  }

  // Two or more records for the same person and job. The dated ones are settled
  // by settings.matching.conflictKeep. Records without a usable date, and rows with
  // no email (they may be two people with one name), are always kept and reported.
  // options: { keep, stageRank, closedStages, asOf }.
  // Returns { kept, setAside, pairs, bothKept } with kept in row order.
  function settleConflicts(entries, options) {
    var setAsideRows = new Set();
    var setAside = [];
    var pairs = [];
    var bothKept = [];
    groupBy(entries, function (e) { return e.personKey === null ? null : e.personKey + '\u0002' + e.jobKey; })
      .forEach(function (group) {
        if (group.length < 2) return;
        var noEmail = group[0].personKey.indexOf('name:') === 0;
        var dated = group.filter(function (e) { return isDated(e, options.asOf); });
        var choice = !noEmail && dated.length >= 2 ? pickKept(dated, options) : null;
        if (choice) {
          choice.losers.forEach(function (loser) {
            addFlag(choice.best.record, KEPT_FLAG[loser.by]);
            setAsideRows.add(loser.entry.row);
            setAside.push(setAsideItem(loser.entry, 'older-record', choice.best.row, loser.by));
          });
          pairs.push({ name: choice.best.record.name, job: choice.best.record.job,
            rows: [choice.best.row].concat(choice.losers.map(function (l) { return l.entry.row; })),
            keptBy: choice.losers[0].by });
        }
        var left = group.filter(function (e) { return !setAsideRows.has(e.row); });
        if (left.length < 2) return;
        left.forEach(function (e) { addFlag(e.record, 'kept-both-records'); });
        bothKept.push({ name: left[0].record.name, job: left[0].record.job,
          rows: left.map(function (e) { return e.row; }), why: whyBothKept(left, options.asOf),
          closed: left.filter(function (e) { return (options.closedStages || {})[e.record.stage]; })
            .map(function (e) { return { row: e.row, status: e.record.status }; }) });
      });
    pairs.sort(function (a, b) { return a.rows[0] - b.rows[0]; });
    bothKept.sort(function (a, b) { return a.rows[0] - b.rows[0]; });
    return {
      kept: entries.filter(function (e) { return !setAsideRows.has(e.row); }),
      setAside: setAside,
      pairs: pairs,
      bothKept: bothKept
    };
  }

  // "Also applied for": each kept application lists the person's other jobs, in row order.
  // Returns the number of people with more than one job.
  function linkApplications(entries, showAlsoApplied) {
    var people = 0;
    if (showAlsoApplied === false) return people;
    groupBy(entries, function (e) { return e.personKey; }).forEach(function (group) {
      var jobs = distinctBy(group, function (e) { return e.jobKey; });
      if (jobs.length < 2) return;
      people++;
      group.forEach(function (entry) {
        entry.record.alsoApplied = jobs
          .filter(function (other) { return other.jobKey !== entry.jobKey; })
          .map(function (other) { return other.record.job; });
      });
    });
    return people;
  }

  return {
    readRows: readRows,
    setAsideExactCopies: setAsideExactCopies,
    flagSharedEmails: flagSharedEmails,
    settleConflicts: settleConflicts,
    linkApplications: linkApplications
  };
});
