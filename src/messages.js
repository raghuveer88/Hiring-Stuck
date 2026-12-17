// Every sentence the office manager sees about problems in a file lives here,
// so the wording stays plain, consistent and easy to change.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // "Rows 3, 4 and 20" / "Row 3"
  function onYourList(listed, totalRows, parts) {
    if (!listed) return '';
    var counts = ': ' + parts.join(', ') + '. ';
    if (listed === totalRows) return (totalRows === 1 ? 'It is' : totalRows === 2 ? 'Both are' : 'All ' + totalRows + ' are') + ' on your own list' + counts;
    var rest = totalRows - listed;
    return listed + ' of them ' + (listed === 1 ? 'is' : 'are') + ' on your own list' + counts.slice(0, -2) +
      '; the other ' + rest + ' ' + (rest === 1 ? 'is' : 'are') + ' closed or not stuck yet. ';
  }

  function listRows(rows) {
    var sorted = rows.slice().sort(function (a, b) { return a - b; });
    return (sorted.length === 1 ? 'Row ' : 'Rows ') + joinAnd(sorted.map(String));
  }

  function joinAnd(items) {
    if (items.length <= 1) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  // count(1, 'candidate') -> "1 candidate"; count(2, 'candidate') -> "2 candidates"
  function count(n, singular, plural) {
    return n + ' ' + (n === 1 ? singular : (plural || singular + 's'));
  }

  // pick(1, 'it is', 'these are') -> 'it is'. For sentences that change with one item.
  function pick(n, one, many) {
    return n === 1 ? one : many;
  }

  var FATAL_INTRO = {
    title: "This file can't be used yet",
    subtitle: 'Nothing has been checked or sent. Fix the file and try again.'
  };

  // Each returns { problem, detail, whatToDo[] }. The screens add FATAL_INTRO above it.
  var fatal = {
    notSpreadsheet: function (fileName) {
      return {
        problem: "This isn't a CSV or Excel file",
        detail: '"' + fileName + '" is not a file the tool can read. It reads .csv, .xlsx and .xls files.',
        whatToDo: ['Export again from Discovered and choose CSV or Excel.', 'Drop the new file here.']
      };
    },
    unreadable: function (fileName) {
      return {
        problem: "The file couldn't be opened",
        detail: '"' + fileName + '" looks damaged or is protected with a password.',
        whatToDo: ['Export again from Discovered.', 'If it opens in Excel, save it as CSV and drop that file here.']
      };
    },
    empty: function (fileName) {
      return {
        problem: 'The file is empty',
        detail: '"' + fileName + '" has nothing in it, not even column names.',
        whatToDo: ['Export again from Discovered. Make sure the date range includes last week.']
      };
    },
    headersOnly: function (fileName) {
      return {
        problem: 'The file has column names but no candidates',
        detail: '"' + fileName + '" has a header row and nothing under it.',
        whatToDo: ['Check the date range and filters in Discovered, then export again.']
      };
    },
    noStatusColumn: function (columnsFound, namesLookedFor) {
      return {
        problem: 'The file has no Status column',
        detail: "Without each candidate's status, the tool can't tell who is stuck.",
        columnsFound: columnsFound,
        namesLookedFor: namesLookedFor,
        whatToDo: [
          'Export again from Discovered, with the Status column included.',
          'If your export names it differently, add that name under Settings, Advanced, Column names.'
        ]
      };
    },
    noNameOrEmail: function (columnsFound, namesLookedFor) {
      return {
        problem: 'The file has neither a name nor an email column',
        detail: "Without a name or an email, the tool can't tell candidates apart.",
        columnsFound: columnsFound,
        namesLookedFor: namesLookedFor,
        whatToDo: [
          'Export again from Discovered, with the candidate name or email included.',
          'If your export names them differently, add those names under Settings, Advanced, Column names.'
        ]
      };
    },
    // For an error the tool did not expect (CLAUDE.md rule 8). The technical
    // details go to the console for whoever set the tool up, never on screen.
    unexpected: function (fileName) {
      return {
        problem: 'Something went wrong while checking the file',
        detail: 'The tool hit a problem it didn\'t expect with "' + fileName + '" and stopped, so nothing is half done.',
        whatToDo: [
          'Try the file again.',
          'If it happens again, send the file to whoever set up this tool.'
        ]
      };
    }
  };

  // A row set aside: an exact copy, or the record not kept from two for the same job.
  // item: { row, reason: 'exact-copy' | 'older-record', keptRow, keptBy: 'newer' | 'further' | 'row' }.
  // The reason code is older than the "further along" rule, so the words come from keptBy.
  var duplicate = {
    // "exact copy of row 5", "earlier stage, row 25 kept"
    what: function (item) {
      if (item.reason === 'exact-copy') return 'exact copy of row ' + item.keptRow;
      var how = { newer: 'older record', further: 'earlier stage', row: 'same date and stage' }[item.keptBy] || 'other record';
      return how + ', row ' + item.keptRow + ' kept';
    },
    // On the kept row: "Row 24 is a record of this one at an earlier stage, not counted"
    keptNote: function (item) {
      if (item.reason === 'exact-copy') return 'Row ' + item.row + ' is an exact copy of this row';
      var how = { newer: 'an older record of this one', further: 'a record of this one at an earlier stage',
        row: 'a record of this one with the same date and stage' }[item.keptBy] || 'another record of this one';
      return 'Row ' + item.row + ' is ' + how + ', not counted';
    },
    // "1 exact copy, 2 records for the same job"
    summary: function (setAside) {
      var copies = setAside.filter(function (s) { return s.reason === 'exact-copy'; }).length;
      var others = setAside.length - copies;
      var parts = [];
      if (copies) parts.push(count(copies, 'exact copy', 'exact copies'));
      if (others) parts.push(count(others, 'record') + ' for the same job');
      return parts.join(', ');
    }
  };

  // Short reasons for "Needs a check", shown mid-line after the status,
  // e.g. "Interview Requested · status date missing". Written in lowercase on
  // purpose, so no code has to change their capitals.
  var checkReason = {
    noNameOrEmail: function () { return 'no name or email'; },
    noStatus: function () { return 'no status'; },
    unknownStatus: function (status) { return 'new status "' + status + '"'; },
    dateMissing: function () { return 'status date missing'; },
    dateUnreadable: function (text) { return 'status date "' + text + '" can\'t be read'; },
    dateDayFirst: function (text) { return 'date "' + text + '" only makes sense day first'; },
    dateInFuture: function (asOfLabel) { return 'status date is after ' + asOfLabel; },
    rowUnreadable: function () { return 'the tool couldn\'t read this row'; }
  };

  // Notes for the "Things to know" list on the Check screen. Each returns { headline, text }.
  var note = {
    // "All 10 are on your own list: ...", or "9 of them are ...; the other 1 is closed or not stuck yet."
    noManager: function (jobs, totalRows, onListCounts) {
      var listed = onListCounts.stuck + onListCounts.comingUp + onListCounts.needsCheck;
      var parts = [];
      if (onListCounts.stuck) parts.push(onListCounts.stuck + ' stuck');
      if (onListCounts.comingUp) parts.push(onListCounts.comingUp + ' coming up');
      if (onListCounts.needsCheck) parts.push(onListCounts.needsCheck + ' needing a check');
      var jobText = joinAnd(jobs);
      var assign = jobs.length
        ? 'Assign a manager to the ' + jobText + ' job' + (jobs.length === 1 ? '' : 's') + ' in Discovered.'
        : 'Assign them a hiring manager in Discovered.';
      return {
        headline: count(totalRows, (jobs.length ? jobText + ' ' : '') + 'candidate') + (totalRows === 1 ? ' has' : ' have') + ' no hiring manager.',
        text: onYourList(listed, totalRows, parts) + assign
      };
    },
    missingDates: function (rows) {
      return {
        headline: count(rows.length, 'candidate') + (rows.length === 1 ? ' has' : ' have') + ' no status date.',
        text: 'They\'re under "Needs a check" on their manager\'s list. ' + listRows(rows) + '.'
      };
    },
    unreadableDates: function (rows) {
      return {
        headline: count(rows.length, 'status date') + " couldn't be read.",
        text: pick(rows.length, 'That candidate is', 'Those candidates are') + ' under "Needs a check". ' + listRows(rows) + '.'
      };
    },
    dayFirstDates: function (rows) {
      return {
        headline: count(rows.length, 'date') + ' only make' + (rows.length === 1 ? 's' : '') + ' sense day first.',
        text: 'For example 25/11/2026. The tool reads dates month first, so ' + pick(rows.length, 'it is', 'these are') + ' under "Needs a check". ' +
          'If your export writes dates day first, change Date order under Settings, Advanced. ' + listRows(rows) + '.'
      };
    },
    futureDates: function (rows, asOfLabel) {
      return {
        headline: count(rows.length, 'status date') + ' ' + (rows.length === 1 ? 'is' : 'are') + ' after ' + asOfLabel + '.',
        text: 'A status can\'t change in the future, so ' + pick(rows.length, 'it is', 'these are') + ' under "Needs a check". ' + listRows(rows) + '.'
      };
    },
    scoreButNotDone: function (rows, totalInStatus, statusName) {
      return {
        headline: (rows.length === totalInStatus
          ? pick(rows.length, 'The 1 candidate', rows.length === 2 ? 'Both candidates' : 'All ' + rows.length + ' candidates')
          : rows.length + ' of the ' + count(totalInStatus, 'candidate')) +
          ' in ' + statusName + ' already ' + pick(rows.length, 'has', 'have') + ' a score.',
        text: pick(rows.length, 'It was treated as a finished assessment', 'They were treated as finished assessments') +
          ', and the manager is asked to update the status in Discovered. ' + listRows(rows) + '.'
      };
    },
    conflicts: function (pairs) {
      // pairs: [{ name, job, rows: [kept, other...], keptBy: 'newer' | 'further' | 'row' }]
      // keptBy says what decided it, so the sentence is true for every pair.
      var KEPT = { newer: 'newer record', further: 'record further along', row: 'later row' };
      var WHY = { newer: '', further: '', row: ', because the date and stage are the same' };
      function keptBy(p) { return KEPT[p.keptBy] ? p.keptBy : 'newer'; }
      function rowsText(p) { return 'rows ' + joinAnd(p.rows.slice().sort(function (a, b) { return a - b; }).map(String)); }
      var n = pairs.length;
      var first = keptBy(pairs[0]);
      var allSame = pairs.every(function (p) { return keptBy(p) === first; });
      var described = pairs.map(function (p) {
        var why = keptBy(p) === 'row' ? ', same date and stage' : '';
        return p.name + ', ' + p.job + ' (' + rowsText(p) + (allSame ? '' : ': the ' + KEPT[keptBy(p)] + why) + ')';
      });
      var lead = allSame
        ? 'The ' + KEPT[first] + ' was kept for ' + (n === 1 ? 'it' : 'each') + WHY[first] + ': '
        : 'One record was kept for each: ';
      return {
        headline: (n === 1 ? 'One candidate has' : (n === 2 ? 'Two' : n) + ' candidates have') + ' two different records for the same job.',
        text: lead + joinAnd(described) + '. Please check ' + (n === 1 ? 'it' : 'them') + ' in Discovered.'
      };
    },
    exactCopy: function (copyRow, originalRow, name, job) {
      return {
        headline: 'Row ' + copyRow + ' is an exact copy of row ' + originalRow,
        text: '(' + name + ', ' + job + '). It was counted once.'
      };
    },
    exactCopies: function (n) {
      return { headline: count(n, 'row') + ' ' + pick(n, 'is an exact copy of another row.', 'are exact copies of other rows.'), text: pick(n, 'It was', 'Each was') + ' counted once.' };
    },
    alsoApplied: function (people) {
      return {
        headline: count(people, 'person', 'people') + ' applied for more than one job.',
        text: 'Every application is kept, and each line on their lists says "also applied" with the other jobs.'
      };
    },
    sameEmailDifferentNames: function (email, names, rows) {
      return {
        headline: 'One email address has different names: ' + joinAnd(names) + '.',
        text: 'They were treated as one person (' + email + '). Please check them in Discovered. ' + listRows(rows) + '.'
      };
    },
    noEmail: function (rows) {
      return {
        headline: count(rows.length, 'candidate') + (rows.length === 1 ? ' has' : ' have') + ' no email address.',
        text: 'They were matched by name and job instead. ' + listRows(rows) + '.'
      };
    },
    noNameOrEmailRow: function (rows) {
      return {
        headline: count(rows.length, 'row') + (rows.length === 1 ? ' has' : ' have') + ' neither a name nor an email.',
        text: pick(rows.length, 'It is', 'They are') + ' under "Needs a check" so nothing is lost. ' + listRows(rows) + '.'
      };
    },
    unknownStatus: function (status, rows) {
      return {
        headline: 'The status "' + status + '" is new to the tool.',
        text: 'Pick its stage under "New statuses in this file", and it will be remembered. Until then ' + pick(rows.length, 'it is', 'these are') + ' under "Needs a check". ' + listRows(rows) + '.'
      };
    },
    noStatus: function (rows) {
      return {
        headline: count(rows.length, 'candidate') + (rows.length === 1 ? ' has' : ' have') + ' no status.',
        text: 'They are under "Needs a check". ' + listRows(rows) + '.'
      };
    },
    unknownManager: function (names) {
      return {
        headline: count(names.length, 'manager') + ' in this file ' + (names.length === 1 ? 'has' : 'have') + ' no email address yet: ' + joinAnd(names) + '.',
        text: 'Their lists are ready. Add the address under "Who gets which list" on the Check screen, and it will be saved for next time.'
      };
    },
    ignoredColumns: function (headers) {
      return {
        headline: 'The tool ignored ' + count(headers.length, 'column') + ' it doesn\'t use: ' + joinAnd(headers) + '.',
        text: 'Nothing in ' + pick(headers.length, 'it', 'them') + ' changes who is stuck.'
      };
    },
    blankLines: function (n) {
      return { headline: count(n, 'blank line') + ' ' + (n === 1 ? 'was' : 'were') + ' skipped.', text: pick(n, 'It had nothing in it.', 'They had nothing in them.') };
    },
    oldFile: function (newestLabel, asOfLabel, days) {
      return {
        headline: 'This file may be an old export.',
        text: 'Its latest status change is ' + newestLabel + ', ' + count(days, 'day') + ' before ' + asOfLabel + '. ' +
          'If you exported it on an earlier day, change the date to that day, so the days are counted right.'
      };
    },
    veryOld: function (n, days) {
      return {
        headline: count(n, 'candidate') + (n === 1 ? ' has' : ' have') + ' been stuck for more than ' + days + ' days.',
        text: 'They are at the end of each email, under "consider closing these".'
      };
    },
    totalsDontAddUp: function (rowsRead, accounted) {
      return {
        headline: 'The totals don\'t add up: ' + rowsRead + ' rows were read but ' + accounted + ' ' + pick(accounted, 'is', 'are') + ' accounted for.',
        text: 'Sending is locked so nothing goes out with a candidate missing. Please send the file to whoever set up this tool.'
      };
    }
  };

  // The first line of the "No manager" email, before the usual opening.
  // jobs are listed A to Z.
  function noManagerEmailIntro(jobs) {
    var sorted = jobs.slice().sort();
    var one = sorted.length === 1;
    return 'The ' + joinAnd(sorted) + ' job' + (one ? ' has' : 's have') +
      ' no hiring manager in Discovered, so these candidates come to you. Please assign ' + (one ? 'one.' : 'them one.');
  }

  // Problems only the page itself can have (saving settings, backups, copying).
  var ui = {
    storageUnavailable: function () {
      return 'Settings can\'t be saved on this computer, because the browser is blocking it. ' +
        'Your changes work for now, but will be gone when you close the page. Use "Download a backup" to keep them.';
    },
    storageFailed: function () {
      return 'Your settings couldn\'t be saved just now. Please try again, or use "Download a backup" to keep them.';
    },
    storageUnreadable: function () {
      return 'Your saved settings couldn\'t be read, so the standard settings are being used for now. ' +
        'If you have a backup, load it in Settings. Otherwise, set your changes again and save them.';
    },
    emailLooksWrong: function (text) {
      return '"' + text + '" doesn\'t look like an email address. Check it and try again.';
    },
    backupUnreadable: function (fileName) {
      return '"' + fileName + '" isn\'t a settings backup from this tool, so nothing was changed. ' +
        'Choose the file you saved with "Download a backup".';
    },
    settingsProblems: function () {
      return 'These settings weren\'t saved yet. Please fix:';
    },
    copyBlocked: function () {
      return 'The browser didn\'t let the tool copy the email. It is selected for you: press Ctrl+C to copy it, then paste it into your email.';
    },
    sendLocked: function () {
      return 'Sending is locked because the totals don\'t add up. Nothing goes out while a candidate might be missing.';
    },
    spreadsheetMissing: function () {
      return 'The spreadsheet couldn\'t be made, because part of the tool is missing (vendor/xlsx.full.min.js). The emails still work. Please tell whoever set up this tool.';
    },
    // Shown beside every save, and behind the "How saving works" link.
    savedHere: function () {
      return 'Saved in this browser on this computer.';
    },
    backupDownloading: function () {
      return 'The backup is downloading. Keep it somewhere safe, such as your Documents folder. To use it later, choose "Load from a file".';
    },
    savingExplained: function () {
      return [
        'Your changes stay saved after you close the page or the browser.',
        'They are lost if you clear your browsing history, use a private window, or switch to another browser or computer.',
        'To be safe, keep a backup: in Settings, choose "Download a backup".'
      ];
    },
    backupSuggested: function () {
      return 'Tip: download a backup of your settings, so you can get them back if this browser is ever cleared.';
    }
  };

  return {
    messages: {
      FATAL_INTRO: FATAL_INTRO, fatal: fatal, checkReason: checkReason, note: note, duplicate: duplicate,
      noManagerEmailIntro: noManagerEmailIntro, ui: ui,
      listRows: listRows, joinAnd: joinAnd, count: count
    }
  };
});
