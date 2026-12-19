// The spreadsheet of every row read, in row order, saying what happened to it,
// and a second sheet with one line per list. It is the record of the run: from
// the page it also says which lists were marked as sent, and when (PLAN 10).
// Dates are written as text, never as JS Dates: SheetJS shifts Dates by the
// time zone (PLAN section 2, rule 2). It also knows its own heading, so the
// tool can tell her when she drops this spreadsheet in place of an export.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    var xlsx = require('../vendor/xlsx.full.min.js');
    module.exports = factory(require('./dates.js'), function () { return xlsx; }, require('./messages.js'), require('./send-log.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, function () { return root.XLSX; }, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (dates, getXlsx, words, sendLogLib) {
  'use strict';

  var HEADER = [
    'Row', 'Candidate', 'Email', 'Phone', 'Job', 'Hiring manager', 'Status', 'Status date (as in the file)',
    'Score', 'What happened', 'On whose list', 'Days waiting', 'Stuck from', 'Reason', 'Next action',
    'Also applied for', 'Notes'
  ];
  var NUMBER_COLUMNS = [0, 11]; // Row and Days waiting: plain numbers, so she can sort by them
  var WIDTHS = [6, 20, 28, 14, 22, 18, 22, 16, 8, 34, 24, 8, 16, 40, 44, 24, 30];
  var LIST_SENT = 'List sent';
  var INFO_START = 'Counted up to ';
  var LIST_HEADER = ['List', 'Email address', 'Stuck', 'Coming up', 'Needs a check'];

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

  function listLabel(list) {
    return list.isNoManager ? 'No manager (your own list)' : list.manager;
  }

  // row number -> { label, index, inEmail }: who gets the email that lists it.
  // "Coming up" rows are in the email only when the emails include them (QA-6).
  function listOwners(result, settings) {
    var owners = {};
    var comingInEmail = !(settings && settings.email && settings.email.includeComingUp === false);
    (result.lists || []).forEach(function (list, index) {
      var label = listLabel(list);
      var inEmail = [].concat(list.needsCheck || [], list.veryOld || []);
      (list.actNow || []).forEach(function (g) { inEmail = inEmail.concat(g.records); });
      inEmail.forEach(function (r) { owners[r.row] = { label: label, index: index, inEmail: true }; });
      (list.comingUp || []).forEach(function (r) { owners[r.row] = { label: label, index: index, inEmail: comingInEmail }; });
    });
    return owners;
  }

  // An earlier send (another file for this date, or this file for another date) says where from.
  function sentText(item) {
    if (item.entry) return 'Sent ' + dates.formatStamp(item.entry.at);
    return 'Sent ' + dates.formatStamp(item.earlier.at) + ', ' + sendLogLib.sendLog.earlierWhere(item.earlier);
  }

  // The "List sent" cell: whether the email that lists this row went out.
  // byIndex: listSending by list index.
  function listSentCell(owner, byIndex) {
    if (!owner) return '';
    var item = byIndex[owner.index];
    if (!owner.inEmail || !item || !item.emailed) return 'Not in the email';
    return item.entry || item.earlier ? sentText(item) : 'Not sent yet';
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
    var owner = owners[record.row];
    return [
      text(record.row), text(record.name), text(record.email), text(record.phone), text(record.job),
      text(record.manager), text(record.status), text(record.statusDateText), text(record.score),
      whatHappened(record), owner ? owner.label : 'Not on a list',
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

  function infoLine(result, sending) {
    var line = [INFO_START + dates.formatLong(result.asOf), result.fileName ? 'File: ' + result.fileName : ''];
    if (sending) line.push(sendLogLib.sendLog.sentSummary(sending.lists, words.messages.count));
    if (sending && sending.otherDate) line.push(sending.otherDate);
    return line;
  }

  // sending (from the page): { sent, earlier, settings } -> { lists: listSending, byIndex }, or null.
  function prepareSending(result, sending) {
    if (!sending) return null;
    var lists = sendLogLib.sendLog.listSending(result, sending.settings, sending.sent || {}, sending.earlier);
    var byIndex = {};
    lists.forEach(function (x) { byIndex[x.index] = x; });
    return { lists: lists, byIndex: byIndex, settings: sending.settings, otherDate: sendLogLib.sendLog.otherDateText(sending.earlier, words.messages.joinAnd, result.asOf) };
  }

  // Every row read gets a line. A row that is neither a record nor set aside is a
  // blank line; if there are more of those than blank lines skipped, the extra ones
  // say so instead of disappearing.
  function buildRows(result, sending) {
    var owners = listOwners(result, sending && sending.settings);
    var setAsideFor = setAsideByKeptRow(result);
    var byRow = {};
    (result.records || []).forEach(function (r) {
      var line = recordLine(r, owners, setAsideFor);
      if (sending) line.push(listSentCell(owners[r.row], sending.byIndex));
      byRow[r.row] = line;
    });
    (result.setAside || []).forEach(function (s) { byRow[s.row] = setAsideLine(s).concat(sending ? [''] : []); });
    var blanksLeft = result.blankLinesSkipped || 0;
    var header = sending ? HEADER.concat([LIST_SENT]) : HEADER.slice();
    var rows = [infoLine(result, sending), header];
    for (var row = 2; row <= result.rowsRead + 1; row++) {
      if (byRow[row]) rows.push(byRow[row]);
      else rows.push(widen(emptyLine(row, blanksLeft-- > 0 ? 'Blank line, skipped' : 'Not accounted for: please check this row in the file'), header));
    }
    return rows;
  }

  function widen(line, header) {
    while (line.length < header.length) line.push('');
    return line;
  }

  // The "Lists" sheet: one line per list, and when it was sent (from the page).
  function buildListRows(result, sending) {
    var header = sending ? LIST_HEADER.concat(['Sent']) : LIST_HEADER.slice();
    var lines = (result.lists || []).map(function (list, index) {
      var line = [listLabel(list), list.email || 'No email address yet', list.counts.stuck, list.counts.comingUp, list.counts.needsCheck];
      if (sending) {
        var item = sending.byIndex[index];
        line.push(!item.emailed ? 'No email this week' : item.entry || item.earlier ? sentText(item).slice('Sent '.length) : 'Not marked as sent');
      }
      return line;
    });
    // Under the table, so the Lists sheet says it too.
    return [header].concat(lines, sending && sending.otherDate ? [[], [sending.otherDate]] : []);
  }

  function toSheetCells(rows) {
    return rows.map(function (line, i) {
      if (i < 2) return line;
      return line.map(function (cell, col) {
        return NUMBER_COLUMNS.indexOf(col) !== -1 && cell !== '' ? Number(cell) : cell;
      });
    });
  }

  function buildXlsx(rows, listRows) {
    var XLSX = getXlsx();
    if (!XLSX) throw new Error(words.messages.ui.spreadsheetMissing());
    var sheet = XLSX.utils.aoa_to_sheet(toSheetCells(rows));
    sheet['!cols'] = WIDTHS.concat(rows[1].length > HEADER.length ? [26] : []).map(function (w) { return { wch: w }; });
    var lists = XLSX.utils.aoa_to_sheet(listRows);
    lists['!cols'] = [28, 30, 8, 10, 14, 26].slice(0, listRows[0].length).map(function (w) { return { wch: w }; });
    var book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'All rows');
    XLSX.utils.book_append_sheet(book, lists, 'Lists');
    // Compressed, the file is a third of the size and faster to make, and SheetJS
    // can hold 200,000 rows; uncompressed it ran out of room (QA-19).
    return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx', compression: true }));
  }

  // sending (optional, from the page): { sent: { [listKey]: { name, to, at } }, earlier (sendLog.earlierRelated), settings }.
  function buildSpreadsheet(result, sending) {
    var prepared = prepareSending(result, sending);
    var rows = buildRows(result, prepared);
    var lists = buildListRows(result, prepared);
    return { rows: rows, lists: lists, xlsx: buildXlsx(rows, lists) };
  }

  function sameHeader(line) {
    return Array.isArray(line) && HEADER.every(function (name, i) { return String(line[i] === undefined || line[i] === null ? '' : line[i]).trim() === name; });
  }

  // This tool's own spreadsheet, dropped in place of an export: its "Counted up to"
  // line above its exact heading, or the heading alone if that line was deleted.
  // -> { countedUpTo } ('' when the line is gone) or null.
  function looksLikeOwnSpreadsheet(table) {
    if (!Array.isArray(table) || !table.length) return null;
    var top = String((table[0] || [])[0] === undefined || (table[0] || [])[0] === null ? '' : table[0][0]).trim();
    if (top.indexOf(INFO_START) === 0 && sameHeader(table[1])) return { countedUpTo: top.slice(INFO_START.length) };
    if (sameHeader(table[0])) return { countedUpTo: '' };
    return null;
  }

  return { buildSpreadsheet: buildSpreadsheet, looksLikeOwnSpreadsheet: looksLikeOwnSpreadsheet };
});
