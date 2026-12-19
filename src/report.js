// The printable report: the date used, the totals, whether every row is
// accounted for, every note, every "Needs a check" row and every set-aside row.
// From the page it also says which lists were marked as sent, and when (PLAN 10).
// A whole HTML page with its own print styles (it is a page, not an email).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./dates.js'), require('./messages.js'), require('./email.js'), require('./send-log.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (dates, messagesModule, email, sendLogLib) {
  'use strict';

  var messages = messagesModule.messages;
  var esc = email.escapeHtml;

  var CSS = [
    'body{margin:0;background:#F5F6F8;font-family:Inter,system-ui,sans-serif;color:#15171C;line-height:1.45}',
    'main{max-width:900px;margin:0 auto;padding:32px 24px 48px}',
    'h1{font-size:26px;margin:0 0 4px}',
    'h2{font-size:18px;margin:28px 0 10px}',
    '.sub{color:#5B6170;margin:0}',
    '.box{background:#FFFFFF;border:1px solid #E3E5EA;border-radius:12px;padding:16px 20px}',
    '.ok{background:#E8F5EC;border-color:#BFE3CB;color:#14532D;font-weight:600}',
    '.bad{background:#FDECEC;border-color:#F5C2C2;color:#8A1C1C}',
    'table{width:100%;border-collapse:collapse;background:#FFFFFF;font-size:14px}',
    'th,td{text-align:left;padding:7px 10px;border-bottom:1px solid #EDEFF2;vertical-align:top}',
    'th{font-size:12px;color:#5B6170;font-weight:600}',
    'td.n,th.n{text-align:right}',
    'tr.total td{font-weight:700;border-top:2px solid #C9CDD5}',
    '.note{margin:0 0 12px}.note b{display:block}.note span{display:block;color:#3F4552;font-size:14px}',
    '.rows{color:#5B6170;font-size:13px}',
    '.print{margin-top:16px;padding:8px 14px;border-radius:8px;border:1px solid #2D5BD7;background:#2D5BD7;color:#FFFFFF;font:inherit;cursor:pointer}',
    '@media print{body{background:#FFFFFF}main{padding:0;max-width:none}.print{display:none}' +
      '.box{border-color:#999999}tr{break-inside:avoid}h2{break-after:avoid}' +
      '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}'
  ].join('\n');

  function table(headers, rows, numeric) {
    var isNum = function (i) { return (numeric || []).indexOf(i) !== -1; };
    var head = '<tr>' + headers.map(function (h, i) { return '<th' + (isNum(i) ? ' class="n"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var body = rows.map(function (r) {
      var cls = r.className ? ' class="' + r.className + '"' : '';
      return '<tr' + cls + '>' + r.cells.map(function (c, i) {
        return '<td' + (isNum(i) ? ' class="n"' : '') + '>' + esc(c === null || c === undefined ? '' : c) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<table>' + head + body + '</table>';
  }

  function accountedFor(result) {
    var t = result.totals;
    return t.stuck + t.comingUp + t.needsCheck + t.fine + t.closed + t.setAside + t.blank;
  }

  function balanceSection(result) {
    if (result.totals.balanced) {
      return '<p class="box ok">All ' + esc(messages.count(result.rowsRead, 'row')) + ' are accounted for.</p>';
    }
    var n = messages.note.totalsDontAddUp(result.rowsRead, accountedFor(result));
    return '<div class="box bad"><b>' + esc(n.headline) + '</b><br>' + esc(n.text) + '</div>';
  }

  function totalsSection(result) {
    var t = result.totals;
    var rows = [
      ['Stuck', t.stuck], ['Coming up this week', t.comingUp], ['Needs a check', t.needsCheck],
      ['Fine for now', t.fine], ['Closed (hired or rejected)', t.closed],
      ['Duplicate (exact copies, and second records for the same job)', t.setAside], ['Blank lines skipped', t.blank]
    ].map(function (r) { return { cells: r }; });
    rows.push({ cells: ['Rows read', result.rowsRead], className: 'total' });
    return '<h2>Totals</h2>' + table(['Group', 'Rows'], rows, [1]);
  }

  // sending: null (the command line), or { sent, earlier } from the page.
  function managersSection(result, settings, sending) {
    if (!result.lists || !result.lists.length) return '';
    var items = sending ? sendLogLib.sendLog.listSending(result, settings, sending.sent || {}, sending.earlier) : null;
    var rows = result.lists.map(function (l, i) {
      var name = l.isNoManager ? 'No manager (your own list)' : l.manager;
      var cells = [name, l.email || 'No email address yet', l.counts.stuck, l.counts.comingUp, l.counts.needsCheck];
      if (items) cells.push(sentCell(items[i]));
      return { cells: cells };
    });
    var headers = ['List', 'Email address', 'Stuck', 'Coming up', 'Needs a check'].concat(items ? ['Sent'] : []);
    var otherDate = sending ? sendLogLib.sendLog.otherDateText(sending.earlier, messages.joinAnd, result.asOf) : '';
    return '<h2>Lists</h2>' + (items ? '<p class="sub">' + esc(sendLogLib.sendLog.sentSummary(items, messages.count)) + '</p>' : '') +
      (otherDate ? '<p class="sub">' + esc(otherDate) + '</p>' : '') + table(headers, rows, [2, 3, 4]);
  }

  // A list sent from another file for this same date is named with that file, so the
  // record never says "not sent" for it. Sends for another date are not this date's.
  function sentCell(item) {
    if (!item.emailed) return 'No email this week';
    var sent = item.entry || item.earlier;
    if (!sent) return 'Not marked as sent';
    var to = sent.to && sent.to !== item.list.email ? ', to ' + sent.to : '';
    return dates.formatStamp(sent.at) + to + (item.entry ? '' : ', ' + sendLogLib.sendLog.earlierWhere(item.earlier));
  }

  function noteRows(n) {
    if (!n.rows || !n.rows.length) return '';
    var rowText = messages.listRows(n.rows);
    if ((n.text || '').indexOf(rowText) !== -1) return '';
    return '<span class="rows">' + esc(rowText) + '.</span>';
  }

  function notesSection(result) {
    if (!result.notes || !result.notes.length) return '<h2>Things to know</h2><p class="sub">Nothing unusual was found in this file.</p>';
    return '<h2>Things to know</h2><div class="box">' + result.notes.map(function (n) {
      return '<p class="note"><b>' + esc(n.headline) + '</b><span>' + esc(n.text) + '</span>' + noteRows(n) + '</p>';
    }).join('') + '</div>';
  }

  function needsCheckSection(result) {
    var rows = (result.records || []).filter(function (r) { return r.group === 'needsCheck'; }).map(function (r) {
      return { cells: [r.row, r.name || r.email, r.job, r.manager || 'No manager', r.status, r.statusDateText, r.checkReason] };
    });
    if (!rows.length) return '<h2>Needs a check</h2><p class="sub">None.</p>';
    return '<h2>Needs a check · ' + rows.length + '</h2>' +
      table(['Row', 'Candidate', 'Job', 'Manager', 'Status', 'Status date', 'Why'], rows, [0]);
  }

  function upperFirst(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

  function setAsideSection(result) {
    var rows = (result.setAside || []).map(function (s) {
      var what = upperFirst(messages.duplicate.what(s));
      return { cells: [s.row, s.name, s.job, s.status, s.statusDateText, what] };
    });
    if (!rows.length) return '<h2>Duplicates</h2><p class="sub">None.</p>';
    return '<h2>Duplicates · ' + rows.length + '</h2>' +
      table(['Row', 'Candidate', 'Job', 'Status', 'Status date', 'What happened'], rows, [0]);
  }

  function fatalSection(result) {
    var f = result.fatal;
    var todo = (f.whatToDo || []).map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('');
    var found = f.columnsFound ? '<p>Columns in the file: ' + esc(f.columnsFound.join(', ')) + '</p>' : '';
    return '<div class="box bad"><b>' + esc(messages.FATAL_INTRO.title) + ': ' + esc(f.problem) + '</b><p>' + esc(f.detail) + '</p>' +
      found + '<p>' + esc(messages.FATAL_INTRO.subtitle) + '</p><ul>' + todo + '</ul></div>';
  }

  function heading(result, settings) {
    var company = (settings && settings.company && settings.company.name) || '';
    return '<h1>Stuck candidates report</h1>' +
      '<p class="sub">' + esc([company, 'Counted up to ' + dates.formatLong(result.asOf)].filter(Boolean).join(' · ')) + '</p>' +
      '<p class="sub">' + esc('File: ' + (result.fileName || 'unnamed') + ' · ' + messages.count(result.rowsRead || 0, 'row') + ' read') + '</p>' +
      '<button class="print" type="button" onclick="window.print()">Print this report</button>';
  }

  function body(result, settings, sending) {
    if (result.fatal) return heading(result, settings) + '<h2>Result</h2>' + fatalSection(result);
    return heading(result, settings) + '<h2>Every row</h2>' + balanceSection(result) + totalsSection(result) +
      managersSection(result, settings, sending) + notesSection(result) + needsCheckSection(result) + setAsideSection(result);
  }

  // sending (optional, from the page): { sent: { [listKey]: { name, to, at } }, earlier (sendLog.earlierRelated) }.
  function buildReport(result, settings, sending) {
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' + esc('Stuck candidates report, ' + dates.formatLong(result.asOf)) + '</title>' +
      '<style>\n' + CSS + '\n</style></head><body><main>\n' + body(result, settings, sending) + '\n</main></body></html>\n';
  }

  return { buildReport: buildReport };
});
