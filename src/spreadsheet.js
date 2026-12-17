// The spreadsheet of every row read, in row order, saying what happened to it.
// It is the record of the run. Dates are written as text, never as JS Dates:
// SheetJS shifts Dates by the time zone (PLAN section 2, rule 2).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    var xlsx = require('../vendor/xlsx.full.min.js');
    module.exports = factory(require('./dates.js'), function () { return xlsx; }, require('./messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, function () { return root.XLSX; }, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (dates, getXlsx, words) {
  'use strict';

  var HEADER = [
    'Row', 'Candidate', 'Email', 'Phone', 'Job', 'Hiring manager', 'Status', 'Status date (as in the file)',
    'Score', 'What happened', 'On whose list', 'Days waiting', 'Stuck from', 'Reason', 'Next action',
    'Also applied for', 'Notes'
  ];
  var NUMBER_COLUMNS = [0, 11]; // Row and Days waiting: plain numbers, so she can sort by them
  var WIDTHS = [6, 20, 28, 14, 22, 18, 22, 16, 8, 34, 24, 8, 16, 40, 44, 24, 30];

  var WHAT_HAPPENED = {
    stuck: 'Stuck',
    comingUp: 'Coming up this week',
    fine: 'Fine for now',
    closed: 'Closed',
    needsCheck: 'Needs a check'
  };

  function text(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  function isOpenWithAction(group) {
    return group === 'stuck' || group === 'comingUp';
  }

  // row number -> who gets the email that lists it
  function listOwners(result) {
    var owners = {};
    (result.lists || []).forEach(function (list) {
      var label = list.isNoManager ? 'No manager (your own list)' : list.manager;
      var all = [].concat(list.comingUp || [], list.needsCheck || [], list.veryOld || []);
      (list.actNow || []).forEach(function (g) { all = all.concat(g.records); });
      all.forEach(function (r) { owners[r.row] = label; });
    });
    return owners;
  }

  // row number -> the rows set aside because of it
  function setAsideByKeptRow(result) {
    var map = {};
    (result.setAside || []).forEach(function (s) {
      (map[s.keptRow] = map[s.keptRow] || []).push(s);
    });
    return map;
  }

  function whatHappened(record) {
    // The same meaning as the email's "Waiting more than 45 days": days since the status changed.
    if (record.group === 'stuck' && record.veryOld) return 'Stuck, waiting ' + record.days + ' days: consider closing';
    if (record.group === 'needsCheck') return WHAT_HAPPENED.needsCheck + (record.checkReason ? ': ' + record.checkReason : '');
    return WHAT_HAPPENED[record.group] || WHAT_HAPPENED.needsCheck;
  }

  // A row the tool couldn't judge is checked in Discovered. A status it doesn't know
  // is given a stage once, in Settings (on the page, also on the Check screen).
  function needsCheckAction(record) {
    if (record.group !== 'needsCheck') return '';
    return (record.flags || []).indexOf('status-unknown') >= 0 ? 'Add this status to a hiring stage in Settings' : 'Check this row in Discovered';
  }

  function keptNotes(record, setAsideFor) {
    return (setAsideFor[record.row] || []).map(words.messages.duplicate.keptNote).join('; ');
  }

  function recordLine(record, owners, setAsideFor) {
    var open = isOpenWithAction(record.group);
    return [
      text(record.row), text(record.name), text(record.email), text(record.phone), text(record.job),
      text(record.manager), text(record.status), text(record.statusDateText), text(record.score),
      whatHappened(record), owners[record.row] || 'Not on a list',
      text(record.days), record.stuckFrom ? dates.formatLong(record.stuckFrom) : '',
      open ? text(record.reason) : '', open ? text(record.action) : needsCheckAction(record),
      (record.alsoApplied || []).join(', '), keptNotes(record, setAsideFor)
    ];
  }

  function setAsideLine(entry) {
    var what = 'Duplicate: ' + words.messages.duplicate.what(entry);
    return [
      text(entry.row), text(entry.name), text(entry.email), text(entry.phone), text(entry.job), text(entry.manager),
      text(entry.status), text(entry.statusDateText), text(entry.score),
      what, 'Not on a list', '', '', '', '', '', ''
    ];
  }

  function emptyLine(row, what) {
    var line = HEADER.map(function () { return ''; });
    line[0] = String(row);
    line[9] = what;
    return line;
  }

  function infoLine(result) {
    return ['Counted up to ' + dates.formatLong(result.asOf), result.fileName ? 'File: ' + result.fileName : ''];
  }

  // Every row read gets a line. A row that is neither a record nor set aside is a
  // blank line; if there are more of those than blank lines skipped, the extra ones
  // say so instead of disappearing.
  function buildRows(result) {
    var owners = listOwners(result);
    var setAsideFor = setAsideByKeptRow(result);
    var byRow = {};
    (result.records || []).forEach(function (r) { byRow[r.row] = recordLine(r, owners, setAsideFor); });
    (result.setAside || []).forEach(function (s) { byRow[s.row] = setAsideLine(s); });
    var blanksLeft = result.blankLinesSkipped || 0;
    var rows = [infoLine(result), HEADER.slice()];
    for (var row = 2; row <= result.rowsRead + 1; row++) {
      if (byRow[row]) rows.push(byRow[row]);
      else if (blanksLeft-- > 0) rows.push(emptyLine(row, 'Blank line, skipped'));
      else rows.push(emptyLine(row, 'Not accounted for: please check this row in the file'));
    }
    return rows;
  }

  function toSheetCells(rows) {
    return rows.map(function (line, i) {
      if (i < 2) return line;
      return line.map(function (cell, col) {
        return NUMBER_COLUMNS.indexOf(col) !== -1 && cell !== '' ? Number(cell) : cell;
      });
    });
  }

  function buildXlsx(rows) {
    var XLSX = getXlsx();
    if (!XLSX) throw new Error(words.messages.ui.spreadsheetMissing());
    var sheet = XLSX.utils.aoa_to_sheet(toSheetCells(rows));
    sheet['!cols'] = WIDTHS.map(function (w) { return { wch: w }; });
    var book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'All rows');
    // Compressed, the file is a third of the size and faster to make, and SheetJS
    // can hold 200,000 rows; uncompressed it ran out of room (QA-19).
    return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx', compression: true }));
  }

  function buildSpreadsheet(result) {
    var rows = buildRows(result);
    return { rows: rows, xlsx: buildXlsx(rows) };
  }

  return { buildSpreadsheet: buildSpreadsheet };
});
