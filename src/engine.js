// The engine: run() takes the table read from the file and returns the Result
// (PLAN.md 4.2): every row placed in a group or set aside, the totals check,
// one list per hiring manager in email order, and the notes she should read.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'), require('./messages.js'), require('./dates.js'),
      require('./columns.js'), require('./records.js'), require('./classify.js'), require('./settings-tools.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize, messagesModule, dates, columns, records, classify, settingsTools) {
  'use strict';

  var messages = messagesModule.messages;
  var GROUPS = ['stuck', 'comingUp', 'needsCheck', 'fine', 'closed'];
  var ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

  // input: { fileName, table, asOf, settings, otherSheets (from readFile, optional) }
  function run(input) {
    var options = input || {};
    try {
      return runChecked(options);
    } catch (err) {
      // Details for whoever set the tool up; she sees the plain-English problem.
      console.error('Stuck candidates tool: unexpected problem while checking "' + options.fileName + '":', err);
      return fatalResult(options, messages.fatal.unexpected(options.fileName || 'the file'));
    }
  }

  function runChecked(options) {
    var table = options.table;
    // Settings saved by an older version are read the same way as new ones.
    var settings = settingsTools.upgradeSettings(options.settings);
    var asOf = options.asOf;
    var fileName = options.fileName || '';
    if (!ISO_DATE.test(String(asOf))) throw new Error('run() needs asOf as YYYY-MM-DD, got ' + asOf);
    if (!Array.isArray(table) || table.length === 0) return fatalResult(options, messages.fatal.empty(fileName));

    var mapping = columns.mapColumns(table[0], settings);
    var columnInfo = { found: mapping.found, headers: mapping.headers, ignored: mapping.ignored, repeated: mapping.repeated };
    if (mapping.fatal) {
      var better = lowerHeadersFatal(table, settings) || otherSheetFatal(options.otherSheets, settings);
      return fatalResult(options, better || mapping.fatal, columnInfo);
    }
    var read = records.readRows(table, mapping.found, settings);
    if (!read.entries.length) return fatalResult(options, messages.fatal.headersOnly(fileName), columnInfo, read.blankRows.length);

    var book = classify.buildRulebook(settings);
    read.entries.forEach(function (entry) { safely(entry, function () { classify.judgeStage(entry, book); }); });
    var copies = records.setAsideExactCopies(read.entries);
    var shared = records.flagSharedEmails(copies.kept);
    var settled = records.settleConflicts(copies.kept,
      { keep: settings.matching.conflictKeep, stageRank: book.stageRank, closedStages: closedStagesOf(book), asOf: asOf });
    var people = records.linkApplications(settled.kept, settings.matching.showAlsoApplied);
    settled.kept.forEach(function (entry) {
      if (!entry.failed) safely(entry, function () { classify.judgeGroup(entry, asOf, book); });
    });

    var kept = settled.kept.map(function (entry) { return entry.record; });
    var setAside = copies.setAside.concat(settled.setAside).sort(function (a, b) { return a.row - b.row; });
    var rowsRead = table.length - 1;
    var check = checkTotals(rowsRead, kept, setAside, read.blankRows);
    var lists = buildLists(kept, settings);
    var result = {
      asOf: asOf, fileName: fileName, rowsRead: rowsRead,
      blankLinesSkipped: read.blankRows.length,
      newestDate: findNewestDate(read.entries, asOf),
      columns: columnInfo, fatal: null,
      records: kept, setAside: setAside, totals: check.totals, lists: lists,
      notes: [], unknownStatuses: findUnknownStatuses(kept),
      bothKept: settled.bothKept, dateOrderHint: findDateOrderHint(read.entries, settings),
      unknownManagers: lists.filter(function (l) { return !l.isNoManager && l.noEmailYet; })
        .map(function (l) { return l.manager; })
    };
    result.notes = buildNotes(result, {
      settings: settings, book: book, entries: settled.kept, copies: copies.setAside, pairs: settled.pairs,
      shared: shared, people: people, accounted: check.accounted
    });
    return result;
  }

  // A title line above the column names: if a row a little lower has the
  // columns the tool needs, she is told to delete the lines above it.
  function lowerHeadersFatal(table, settings) {
    for (var i = 1; i < Math.min(table.length, 10); i++) {
      if (!columns.mapColumns(table[i], settings).fatal) return messages.fatal.headersLower(i + 1);
    }
    return null;
  }

  // A workbook whose first sheet isn't the export, with the candidates on another
  // sheet. She is told which; the tool doesn't pick a sheet by itself.
  function otherSheetFatal(otherSheets, settings) {
    var found = (otherSheets || []).filter(function (other) {
      return other.top.some(function (row) { return !columns.mapColumns(row, settings).fatal; });
    })[0];
    return found ? messages.fatal.candidatesOnOtherSheet(found.name) : null;
  }

  function closedStagesOf(book) {
    var closed = {};
    Object.keys(book.stageByKey).forEach(function (key) { if (book.stageByKey[key].closed === true) closed[key] = true; });
    return closed;
  }

  // The file plainly uses the other date order: some dates can only be read
  // that way, and none only the chosen way. She is told; nothing is switched.
  // -> { order, example, count: how many of them are under Needs a check } or null (decision 12).
  function findDateOrderHint(entries, settings) {
    var chosen = settings.dateOrder === 'dayFirst' ? 'dayFirst' : 'monthFirst';
    var other = chosen === 'dayFirst' ? 'monthFirst' : 'dayFirst';
    var theirs = entries.filter(function (e) { return e.onlyOrder === other; });
    var mine = entries.some(function (e) { return e.onlyOrder === chosen; });
    if (mine || !theirs.length) return null;
    return { order: other, example: theirs[0].record.statusDateText, count: theirs.filter(function (e) { return e.record.group === 'needsCheck'; }).length };
  }

  // Judging a row must never lose it: if it fails, the row goes to "Needs a check".
  function safely(entry, judge) {
    try {
      judge();
    } catch (err) {
      console.error('Stuck candidates tool: row ' + entry.row + ' could not be judged:', err);
      entry.failed = true;
      classify.markRowUnreadable(entry.record);
    }
  }

  function zeroTotals() {
    return { stuck: 0, comingUp: 0, needsCheck: 0, fine: 0, closed: 0, setAside: 0, blank: 0, balanced: false };
  }

  function fatalResult(options, fatal, columnInfo, blankLines) {
    var table = Array.isArray(options.table) ? options.table : [];
    return {
      asOf: options.asOf, fileName: options.fileName || '',
      rowsRead: Math.max(table.length - 1, 0), blankLinesSkipped: blankLines || 0, newestDate: null,
      columns: columnInfo || { found: {}, headers: [], ignored: [], repeated: [] },
      fatal: fatal, records: [], setAside: [], totals: zeroTotals(),
      lists: [], notes: [], unknownStatuses: [], unknownManagers: [], bothKept: [], dateOrderHint: null
    };
  }

  // The safety net (DEFINITION decision 14): every row read is in exactly one
  // group, set aside, or a blank line. If not, balanced is false and Send is locked.
  function checkTotals(rowsRead, kept, setAside, blankRows) {
    var totals = zeroTotals();
    var rows = new Set();
    var unplaced = 0;
    kept.forEach(function (record) {
      if (GROUPS.indexOf(record.group) >= 0) totals[record.group]++;
      else unplaced++;
      rows.add(record.row);
    });
    setAside.forEach(function (item) { rows.add(item.row); });
    blankRows.forEach(function (row) { rows.add(row); });
    totals.setAside = setAside.length;
    totals.blank = blankRows.length;
    var accounted = GROUPS.reduce(function (sum, g) { return sum + totals[g]; }, 0) + totals.setAside + totals.blank;
    totals.balanced = unplaced === 0 && accounted === rowsRead && rows.size === rowsRead;
    return { totals: totals, accounted: accounted };
  }

  function findNewestDate(entries, asOf) {
    var newest = null;
    entries.forEach(function (entry) {
      var date = entry.record.statusDate;
      if (date && date <= asOf && (!newest || date > newest)) newest = date;
    });
    return newest;
  }

  function findUnknownStatuses(kept) {
    var byKey = new Map();
    kept.forEach(function (record) {
      if (record.flags.indexOf('status-unknown') < 0) return;
      var key = normalize.normalizeKey(record.status);
      if (!byKey.has(key)) byKey.set(key, { status: record.status, rows: [] });
      byKey.get(key).rows.push(record.row);
    });
    return Array.from(byKey.values());
  }

  // ---- Manager lists ----

  // Each namesOf pass in turn, the first item to claim a name keeping it: so a manager's
  // own name is never taken by another manager's other spelling (R2-3).
  function indexByName(items, namesOf, laterNamesOf) {
    var index = {};
    [namesOf, laterNamesOf || function () { return []; }].forEach(function (names) {
      items.forEach(function (item) {
        names(item).forEach(function (name) {
          var key = normalize.normalizeKey(name);
          if (key && !index[key]) index[key] = item;
        });
      });
    });
    return index;
  }

  function byText(a, b) {
    var ka = normalize.normalizeKey(a);
    var kb = normalize.normalizeKey(b);
    if (ka !== kb) return ka < kb ? -1 : 1;
    return a < b ? -1 : (a > b ? 1 : 0);
  }

  function newList(manager, email, isNoManager) {
    return { manager: manager, email: email || null, isNoManager: isNoManager, noEmailYet: !email,
      jobsWithoutManager: [], counts: null, actNow: [], comingUp: [], needsCheck: [], veryOld: [], mine: [] };
  }

  // Named managers A to Z, then "No manager" last (PLAN 4.2).
  function buildLists(kept, settings) {
    var managers = indexByName(settings.managers || [], function (m) { return [m.name]; }, function (m) { return m.aliases || []; });
    var perJob = {};
    if (settings.noManager && settings.noManager.sendTo === 'perJob') {
      var map = settings.noManager.perJob || {};
      Object.keys(map).forEach(function (job) { perJob[normalize.normalizeKey(job)] = map[job]; });
    }
    var named = new Map();
    var noManager = null;
    kept.forEach(function (record) {
      var target = record.manager || perJob[normalize.normalizeKey(record.job)] || '';
      var list;
      if (!target) list = noManager || (noManager = newList('', settings.company.officeManagerEmail, true));
      else list = namedList(named, target, managers);
      if (!record.manager) addJob(list, record.job);
      list.mine.push(record);
    });
    var lists = Array.from(named.values()).sort(function (a, b) { return byText(a.manager, b.manager); });
    if (noManager) lists.push(noManager);
    return lists.map(finishList);
  }

  function namedList(named, target, managers) {
    var setting = managers[normalize.normalizeKey(target)];
    var key = setting ? 'settings:' + normalize.normalizeKey(setting.name) : 'file:' + normalize.normalizeKey(target);
    if (!named.has(key)) {
      var email = setting && setting.email ? normalize.cleanDisplay(setting.email) : '';
      named.set(key, newList(setting ? setting.name : target, email, false));
    }
    return named.get(key);
  }

  function addJob(list, job) {
    if (!job) return;
    var key = normalize.normalizeKey(job);
    var known = list.jobsWithoutManager.some(function (j) { return normalize.normalizeKey(j) === key; });
    if (!known) list.jobsWithoutManager.push(job);
  }

  function longestWaitFirst(a, b) { return (b.days - a.days) || (a.row - b.row); }

  function finishList(list) {
    var stuck = list.mine.filter(function (r) { return r.group === 'stuck'; });
    list.actNow = groupByAction(stuck.filter(function (r) { return !r.veryOld; }));
    list.veryOld = stuck.filter(function (r) { return r.veryOld; }).sort(longestWaitFirst);
    list.comingUp = list.mine.filter(function (r) { return r.group === 'comingUp'; }).sort(function (a, b) {
      return a.stuckFrom === b.stuckFrom ? a.row - b.row : (a.stuckFrom < b.stuckFrom ? -1 : 1);
    });
    list.needsCheck = list.mine.filter(function (r) { return r.group === 'needsCheck'; })
      .sort(function (a, b) { return a.row - b.row; });
    list.counts = { stuck: stuck.length, comingUp: list.comingUp.length, needsCheck: list.needsCheck.length };
    list.jobsWithoutManager.sort(byText);
    delete list.mine;
    return list;
  }

  // Grouped by action. Sorting longest wait first means each group appears at
  // its longest wait, with ties going to the earlier row (PLAN 4.2).
  function groupByAction(stuck) {
    var groups = [];
    var byAction = new Map();
    stuck.slice().sort(longestWaitFirst).forEach(function (record) {
      if (!byAction.has(record.action)) {
        var group = { action: record.action, records: [] };
        byAction.set(record.action, group);
        groups.push(group);
      }
      byAction.get(record.action).records.push(record);
    });
    return groups;
  }

  // ---- Notes (wording from src/messages.js) ----

  function rowsOf(items) { return items.map(function (r) { return r.row; }).sort(function (a, b) { return a - b; }); }

  function withFlag(kept, flag, group) {
    return kept.filter(function (r) { return r.flags.indexOf(flag) >= 0 && (!group || r.group === group); });
  }

  function buildNotes(result, ctx) {
    var notes = [];
    var n = messages.note;
    var kept = result.records;
    var settings = ctx.settings;
    var asOfLabel = dates.formatShort(result.asOf);
    function add(kind, rows, worded) {
      notes.push({ kind: kind, headline: worded.headline, text: worded.text, rows: rows });
    }
    function addForFlag(kind, flag, group, word) { // word(rows, the first row's date as written)
      var flagged = withFlag(kept, flag, group).sort(function (a, b) { return a.row - b.row; });
      if (flagged.length) add(kind, rowsOf(flagged), word(rowsOf(flagged), flagged[0].statusDateText));
    }

    if (result.dateOrderHint) add('dateOrder', [], n.dateOrder(result.dateOrderHint));
    addNoManagerNote(add, kept, result.lists);
    addManagerWordNote(add, ctx.entries);
    addForFlag('missingDates', 'date-missing', 'needsCheck', n.missingDates);
    addForFlag('unreadableDates', 'date-unreadable', 'needsCheck', n.unreadableDates);
    addForFlag('dayFirstDates', 'date-day-first-only', 'needsCheck', n.dayFirstDates);
    addForFlag('monthFirstDates', 'date-month-first-only', 'needsCheck', n.monthFirstDates);
    addForFlag('futureDates', 'date-in-future', 'needsCheck', function (rows) { return n.futureDates(rows, asOfLabel); });
    addScoreNotes(add, ctx.entries, ctx.book, settings);
    if (ctx.pairs.length) {
      var pairRows = [].concat.apply([], ctx.pairs.map(function (p) {
        return p.rows.slice().sort(function (a, b) { return a - b; });
      }));
      add('conflicts', pairRows, n.conflicts(ctx.pairs));
    }
    if (result.bothKept.length) add('bothKept', [].concat.apply([], result.bothKept.map(function (p) { return p.rows; })), n.bothKept(result.bothKept));
    addCopyNotes(add, ctx.copies, kept);
    if (ctx.people) add('alsoApplied', rowsOf(kept.filter(function (r) { return r.alsoApplied.length; })), n.alsoApplied(ctx.people));
    ctx.shared.forEach(function (s) {
      add('sameEmailDifferentNames', s.rows.slice(), n.sameEmailDifferentNames(s.email, s.names, s.rows));
    });
    addForFlag('noEmail', 'no-email', null, n.noEmail);
    addForFlag('noNameOrEmailRow', 'no-name-or-email', null, n.noNameOrEmailRow);
    result.unknownStatuses.forEach(function (u) { add('unknownStatus', u.rows.slice(), n.unknownStatus(u.status, u.rows)); });
    addForFlag('noStatus', 'status-missing', null, n.noStatus);
    if (result.unknownManagers.length) add('unknownManager', [], n.unknownManager(result.unknownManagers));
    result.columns.repeated.forEach(function (r) { add('repeatedColumn', [], n.repeatedColumn(r.header)); });
    if (result.columns.ignored.length) add('ignoredColumns', [], n.ignoredColumns(result.columns.ignored));
    if (result.blankLinesSkipped) add('blankLines', [], n.blankLines(result.blankLinesSkipped));
    addOldFileNote(add, result, settings, asOfLabel);
    var veryOld = kept.filter(function (r) { return r.veryOld; });
    if (veryOld.length) add('veryOld', rowsOf(veryOld), n.veryOld(veryOld.length, settings.rules.considerClosingAfterDays));
    if (!result.totals.balanced) add('totalsDontAddUp', [], n.totalsDontAddUp(result.rowsRead, ctx.accounted));
    return notes;
  }

  function addNoManagerNote(add, kept, lists) {
    var without = kept.filter(function (r) { return !r.manager; });
    if (!without.length) return;
    var jobs = [];
    without.forEach(function (r) {
      var key = normalize.normalizeKey(r.job);
      if (key && !jobs.some(function (j) { return normalize.normalizeKey(j) === key; })) jobs.push(r.job);
    });
    var own = lists.filter(function (l) { return l.isNoManager; })[0];
    var counts = own ? own.counts : { stuck: 0, comingUp: 0, needsCheck: 0 };
    add('noManager', rowsOf(without), messages.note.noManager(jobs.sort(byText), without.length, counts));
  }

  // "2 rows say "N/A" or "Unassigned" for the hiring manager."
  function addManagerWordNote(add, entries) {
    var withWord = entries.filter(function (e) { return e.managerWord; });
    if (!withWord.length) return;
    var words = [];
    withWord.forEach(function (e) {
      var key = normalize.normalizeKey(e.managerWord);
      if (!words.some(function (w) { return normalize.normalizeKey(w) === key; })) words.push(e.managerWord);
    });
    add('managerMeansNobody', rowsOf(withWord.map(function (e) { return e.record; })), messages.note.managerMeansNobody(rowsOf(withWord.map(function (e) { return e.record; })), words));
  }

  // "5 of the 8 candidates in Send Assessment already have a score", per status.
  function addScoreNotes(add, entries, book, settings) {
    if (!book.scoreMeansDone) return;
    settings.statuses.forEach(function (status) {
      if (!book.scoreStages[status.stage]) return;
      var inStatus = entries.filter(function (e) { return e.statusSetting === status; });
      var scored = inStatus.filter(function (e) { return e.record.flags.indexOf('status-not-updated') >= 0; });
      if (scored.length) add('scoreButNotDone', rowsOf(scored.map(function (e) { return e.record; })),
        messages.note.scoreButNotDone(rowsOf(scored.map(function (e) { return e.record; })), inStatus.length, status.name));
    });
  }

  // The note names the kept row as she will see it on the list, not the copy's spelling.
  function addCopyNotes(add, copies, kept) {
    if (copies.length > 3) {
      add('exactCopies', rowsOf(copies), messages.note.exactCopies(copies.length));
      return;
    }
    copies.forEach(function (c) {
      var original = kept.filter(function (r) { return r.row === c.keptRow; })[0] || c;
      add('exactCopy', [c.row, c.keptRow], messages.note.exactCopy(c.row, c.keptRow, original.name, original.job));
    });
  }

  function addOldFileNote(add, result, settings, asOfLabel) {
    if (!result.newestDate) return;
    var days = dates.daysBetween(result.newestDate, result.asOf);
    if (days > settings.rules.oldFileNoteDays) {
      add('oldFile', [], messages.note.oldFile(dates.formatShort(result.newestDate), asOfLabel, days));
    }
  }

  return { run: run, checkTotals: checkTotals };
});
