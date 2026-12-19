// Every sentence the office manager sees about problems in a file lives here,
// so the wording stays plain, consistent and easy to change.
// Shared file: change it only in the main folder (see PLAN.md).
// The page-only wording (saving, backups, copying) is in src/messages-ui.js,
// which adds itself as messages.ui; a file that can't be used at all is worded
// in src/messages-fatal.js (messages.fatal and messages.FATAL_INTRO).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    api.messages.ui = require('./messages-ui.js').ui;
    var files = require('./messages-fatal.js');
    api.messages.FATAL_INTRO = files.FATAL_INTRO;
    api.messages.fatal = files.fatal;
    module.exports = api;
  } else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // "Rows 3, 4 and 20" / "Row 3"
  function onYourList(listed, totalRows, parts) {
    if (!listed) return '';
    var counts = ': ' + parts.join(', ') + '. ';
    if (listed === totalRows) return (totalRows === 1 ? 'It is' : totalRows === 2 ? 'Both are' : 'All ' + num(totalRows) + ' are') + ' on your own list' + counts;
    var rest = totalRows - listed;
    return num(listed) + ' of them ' + (listed === 1 ? 'is' : 'are') + ' on your own list' + counts.slice(0, -2) +
      '; the other ' + num(rest) + ' ' + (rest === 1 ? 'is' : 'are') + ' closed or not stuck yet. ';
  }

  // Past 30 rows the list stops at 25: "Rows 2, 3, ... 40 and 18,724 more". The spreadsheet has them all.
  var ROWS_SHOWN = 25;
  function listRows(rows) {
    var sorted = rows.slice().sort(function (a, b) { return a - b; });
    if (sorted.length > ROWS_SHOWN + 5) {
      return 'Rows ' + sorted.slice(0, ROWS_SHOWN).join(', ') + ' and ' + (sorted.length - ROWS_SHOWN).toLocaleString('en-US') + ' more';
    }
    return (sorted.length === 1 ? 'Row ' : 'Rows ') + joinAnd(sorted.map(String));
  }

  // The first few items, then "and 990 more".
  function joinSome(items, shown) {
    if (items.length <= shown + 2) return joinAnd(items);
    return items.slice(0, shown).join(', ') + ' and ' + (items.length - shown).toLocaleString('en-US') + ' more';
  }

  // joinAnd(['a', 'b', 'c']) -> "a, b and c"; joinAnd(['a', 'b'], 'or') -> "a or b"
  function joinAnd(items, word) {
    if (items.length <= 1) return items.join('');
    return items.slice(0, -1).join(', ') + ' ' + (word || 'and') + ' ' + items[items.length - 1];
  }

  function upperFirst(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // count(1, 'candidate') -> "1 candidate"; count(2, 'candidate') -> "2 candidates"
  // num(70604) -> "70,604". Counts are written this way everywhere; row numbers are not.
  function num(n) {
    return typeof n === 'number' ? n.toLocaleString('en-US') : String(n);
  }

  function count(n, singular, plural) {
    return num(n) + ' ' + (n === 1 ? singular : (plural || singular + 's'));
  }

  // pick(1, 'it is', 'these are') -> 'it is'. For sentences that change with one item.
  function pick(n, one, many) {
    return n === 1 ? one : many;
  }

  // A row set aside: an exact copy, or the record not kept from two for the same job.
  // item: { row, reason: 'exact-copy' | 'older-record', keptRow, keptBy: 'newer' | 'further' | 'reapplied' | 'row' }.
  // The reason code is older than the "further along" rule, so the words come from keptBy.
  var duplicate = {
    // "exact copy of row 5", "earlier stage, row 25 kept"
    what: function (item) {
      if (item.reason === 'exact-copy') return 'exact copy of row ' + item.keptRow;
      var how = { newer: 'older record', further: 'earlier stage', reapplied: 'closed before applying again',
        row: 'same date and stage' }[item.keptBy] || 'other record';
      return how + ', row ' + item.keptRow + ' kept';
    },
    // On the kept row: "Row 24 is a record of this one at an earlier stage, not counted"
    keptNote: function (item) {
      if (item.reason === 'exact-copy') return 'Row ' + item.row + ' is an exact copy of this row';
      var how = { newer: 'an older record of this one', further: 'a record of this one at an earlier stage',
        reapplied: 'an earlier, closed record of this one', row: 'a record of this one with the same date and stage' }[item.keptBy] || 'another record of this one';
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
    unknownStatus: function () { return 'status not recognized'; },
    dateMissing: function () { return 'status date missing'; },
    dateUnreadable: function (text) { return 'status date "' + text + '" can\'t be read'; },
    dateDayFirst: function (text) { return 'date "' + text + '" only makes sense day first'; },
    dateMonthFirst: function (text) { return 'date "' + text + '" only makes sense month first'; },
    dateInFuture: function (asOfLabel) { return 'status date is after ' + asOfLabel; },
    rowUnreadable: function () { return 'the tool couldn\'t read this row'; }
  };

  // Notes for the "Things to know" list on the Check screen. Each returns { headline, text }.
  var note = {
    // "All 10 are on your own list: ...", or "9 of them are ...; the other 1 is closed or not stuck yet."
    noManager: function (jobs, totalRows, onListCounts) {
      var listed = onListCounts.stuck + onListCounts.comingUp + onListCounts.needsCheck;
      var parts = [];
      if (onListCounts.stuck) parts.push(num(onListCounts.stuck) + ' stuck');
      if (onListCounts.comingUp) parts.push(num(onListCounts.comingUp) + ' coming up');
      if (onListCounts.needsCheck) parts.push(num(onListCounts.needsCheck) + ' needing a check');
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
    // hint: { order: 'dayFirst' | 'monthFirst', example, count } when the file plainly uses the other order.
    dateOrder: function (hint) {
      var way = hint.order === 'dayFirst' ? 'day first' : 'month first';
      var read = hint.order === 'dayFirst' ? 'month first' : 'day first';
      return {
        headline: 'This file seems to write dates ' + way + '.',
        text: 'For example "' + hint.example + '" can only be ' + way + ', and no date in it can only be ' + read + '. ' +
          'The dates were read ' + read + ', so ' + (hint.count ? count(hint.count, 'date is', 'dates are') + ' under "Needs a check" and other' : 'some') + ' days may be counted wrong. ' +
          'Choose ' + upperFirst(way) + ' where the Upload screen asks how dates are written, and check the file again.'
      };
    },
    // mixed: { order: the one chosen, dayFirst, monthFirst: a date of each kind as written, count }.
    mixedDates: function (mixed) {
      var way = mixed.order === 'dayFirst' ? 'day first' : 'month first';
      var n = mixed.count;
      return {
        headline: 'This file writes dates two ways.',
        text: 'For example "' + mixed.dayFirst + '" can only be day first, and "' + mixed.monthFirst + '" can only be month first. ' +
          'This often happens when a file is opened in Excel and saved again. The dates are read ' + way + ', as chosen, so ' +
          (n ? count(n, 'date is', 'dates are') + ' under "Needs a check" and other' : 'some') + ' days may be counted wrong. ' +
          'Export the file again from Discovered, and drop it here without opening it in Excel first.'
      };
    },
    // sheet: { name: the sheet read, skipped: the first sheet's name }.
    otherSheet: function (sheet) {
      return {
        headline: 'The candidates are on the sheet "' + sheet.name + '", so the tool read that one.',
        text: 'The first sheet, "' + sheet.skipped + '", has no column names, so it was left out.'
      };
    },
    // example: the first such date as written in the file, such as "11/25/2026".
    // mixed: the file also has dates that only fit the chosen order, so switching wouldn't help.
    monthFirstDates: function (rows, example, mixed) {
      return {
        headline: count(rows.length, 'date') + ' only ' + pick(rows.length, 'makes', 'make') + ' sense month first.',
        text: (example ? 'For example ' + example + '. ' : '') + 'The tool reads dates day first, as chosen, so ' + pick(rows.length, 'it is', 'these are') + ' under "Needs a check". ' +
          (mixed ? '' : 'If the file writes dates month first, choose Month first where the Upload screen asks how dates are written. ') + listRows(rows) + '.'
      };
    },
    // bothKept: [{ name, job, rows, why: 'noEmail' | 'noDate' | 'unknownStatus', closed: [{ row, status }] }]
    // A closed record is kept but is on no list, so the note says which it is (R2-11).
    bothKept: function (bothKept) {
      var WHY = { noEmail: 'no email, so they may be two people', noDate: 'a status date is missing or can\'t be read', unknownStatus: 'a status the tool doesn\'t know' };
      var n = bothKept.length;
      var described = bothKept.map(function (p) {
        var closed = (p.closed || []).map(function (c) { return '. Row ' + c.row + ' says "' + c.status + '", so it is on no list'; }).join('');
        return p.name + ', ' + p.job + ' (rows ' + joinAnd(p.rows.map(String)) + ': ' + (WHY[p.why] || WHY.unknownStatus) + closed + ')';
      });
      var pairs = bothKept.every(function (p) { return p.rows.length === 2; });
      return {
        headline: (n === 1 ? 'One candidate has' : n.toLocaleString('en-US') + ' candidates have') +
          (pairs ? ' two records for the same job, and the tool kept both.' : ' more than one record for the same job, and the tool kept all of them.'),
        text: 'The tool couldn\'t tell which one to keep: ' + joinSome(described, 10) + '. Please check ' + pick(n, 'it', 'them') + ' in Discovered.'
      };
    },
    // words: what the file said, such as ["N/A", "Unassigned"]
    managerMeansNobody: function (rows, words) {
      return {
        headline: count(rows.length, 'row') + ' ' + pick(rows.length, 'says', 'say') + ' ' + joinAnd(words.map(function (w) { return '"' + w + '"'; }), 'or') + ' for the hiring manager.',
        text: 'The tool took that to mean no manager, the same as a blank cell. ' + listRows(rows) + '.'
      };
    },
    // header: the second column's name as written, such as "Status"
    repeatedColumn: function (header) {
      return {
        headline: 'The file has two "' + header + '" columns.',
        text: 'The tool used the first one and ignored the second.'
      };
    },
    dayFirstDates: function (rows, example, mixed) {
      return {
        headline: count(rows.length, 'date') + ' only make' + (rows.length === 1 ? 's' : '') + ' sense day first.',
        text: 'For example ' + (example || '25/11/2026') + '. The tool reads dates month first, so ' + pick(rows.length, 'it is', 'these are') + ' under "Needs a check". ' +
          (mixed ? '' : 'If the file writes dates day first, choose Day first where the Upload screen asks how dates are written. ') + listRows(rows) + '.'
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
          ? pick(rows.length, 'The 1 candidate', rows.length === 2 ? 'Both candidates' : 'All ' + num(rows.length) + ' candidates')
          : num(rows.length) + ' of the ' + count(totalInStatus, 'candidate')) +
          ' in ' + statusName + ' already ' + pick(rows.length, 'has', 'have') + ' a score.',
        text: pick(rows.length, 'It was treated as a finished assessment', 'They were treated as finished assessments') +
          ', and the manager is asked to update the status in Discovered. ' + listRows(rows) + '.'
      };
    },
    conflicts: function (pairs) {
      // pairs: [{ name, job, rows: [kept, other...], keptBy: 'newer' | 'further' | 'reapplied' | 'row' }]
      // keptBy says what decided it, so the sentence is true for every pair.
      var KEPT = { newer: 'newer record', further: 'record further along', reapplied: 'newer, open record', row: 'later row' };
      var WHY = { newer: '', further: '', reapplied: ', because the other one had already closed', row: ', because the date and stage are the same' };
      function keptBy(p) { return KEPT[p.keptBy] ? p.keptBy : 'newer'; }
      function rowsText(p) { return 'rows ' + joinAnd(p.rows.slice().sort(function (a, b) { return a - b; }).map(String)); }
      var n = pairs.length;
      var first = keptBy(pairs[0]);
      var allSame = pairs.every(function (p) { return keptBy(p) === first; });
      var described = pairs.map(function (p) {
        var why = keptBy(p) === 'row' ? ', same date and stage' : '';
        return p.name + ', ' + p.job + ' (' + rowsText(p) + (allSame ? '' : ': the ' + KEPT[keptBy(p)] + why) + ')';
      });
      described = [joinSome(described, 10)];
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
        text: 'They were kept as different people (' + email + '), as a family can share an address. Please check them in Discovered. ' + listRows(rows) + '.'
      };
    },
    noEmail: function (rows) {
      return {
        headline: count(rows.length, 'candidate') + (rows.length === 1 ? ' has' : ' have') + ' no email address.',
        text: 'Without an email the tool can\'t tell two people with the same name apart, so only exact copies were set aside. ' + listRows(rows) + '.'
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
    // other (optional): { order, newestLabel, days } when every date also reads the other way, and then the file is newer.
    oldFile: function (newestLabel, asOfLabel, days, other) {
      var way = other && (other.order === 'dayFirst' ? 'day first' : 'month first');
      return {
        headline: 'This file may be an old export.',
        text: 'Its latest status change is ' + newestLabel + ', ' + count(days, 'day') + ' before ' + asOfLabel + '. ' +
          'If you exported it on an earlier day, change the date to that day, so the days are counted right.' +
          (other ? ' Every date in it can also be read ' + way + ', and then the latest would be ' + other.newestLabel + ', ' +
            count(other.days, 'day') + ' before. If the file writes dates ' + way + ', read them that way.' : '')
      };
    },
    veryOld: function (n, days) {
      return {
        headline: count(n, 'candidate') + (n === 1 ? ' has' : ' have') + ' waited more than ' + days + ' days since the status last changed.',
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
  // "All 47 rows accounted for", or "The 1 row is accounted for" (R2-20). are: "All 47 rows are accounted for".
  function allAccountedFor(n, are) {
    return n === 1 ? 'The 1 row is accounted for' : 'All ' + num(n) + ' rows ' + (are ? 'are ' : '') + 'accounted for';
  }

  // The opening of a list with only "Needs a check", after the greeting (R2-17).
  function checkOnlyOpening(asOfLabel) {
    return 'nothing on your list is waiting on a next step as of ' + asOfLabel + '. The candidates below need a check.';
  }

  function noManagerEmailIntro(jobs) {
    var sorted = jobs.slice().sort();
    var one = sorted.length === 1;
    return 'The ' + joinAnd(sorted) + ' job' + (one ? ' has' : 's have') +
      ' no hiring manager in Discovered, so these candidates come to you. Please assign ' + (one ? 'one.' : 'them one.');
  }

  return {
    messages: {
      checkReason: checkReason, note: note, duplicate: duplicate,
      noManagerEmailIntro: noManagerEmailIntro, checkOnlyOpening: checkOnlyOpening, allAccountedFor: allAccountedFor,
      listRows: listRows, joinAnd: joinAnd, count: count, num: num
    }
  };
});
