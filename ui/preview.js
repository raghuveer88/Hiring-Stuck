// PREVIEW MODE: DELETE THIS FILE AT MERGE, with the fixtures/result-sample.js line in index.html.
// Until the engine and output files are merged in, the page uses these stand-ins:
// dropping any file shows the sample results; a file named *nostatus* shows the
// "no Status column" problem. Nothing here is used once StuckTool.run exists.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  var NOTICE = 'Preview: showing sample results. The real file is not read yet.';
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  // Date stand-ins, UTC maths only (the real ones are in src/dates.js).
  function partsOf(iso) {
    var p = String(iso).split('-');
    return { y: +p[0], m: +p[1], d: +p[2] };
  }
  function weekday(iso) {
    var p = partsOf(iso);
    return DAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
  }
  function formatDayMonth(iso) { var p = partsOf(iso); return p.d + ' ' + MONTHS[p.m - 1]; }
  function formatShort(iso) { return weekday(iso) + ' ' + formatDayMonth(iso); }
  function formatLong(iso) { return formatShort(iso) + ' ' + partsOf(iso).y; }

  // Local today, read through Intl so no local-time getters are needed.
  function todayIso() {
    var parts = {};
    new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  function isNoStatusFile(fileName) {
    return /nostatus/i.test(String(fileName || ''));
  }

  function readFile(fileName) {
    var rows = isNoStatusFile(fileName) ? 1 : 48;
    var table = [];
    for (var i = 0; i < rows; i++) table.push([]);
    return { table: table, fatal: null };
  }

  // Applies saved manager emails to the sample, the way a real re-run would.
  function applyManagerEmails(result, settings, normalize) {
    var byKey = {};
    (settings.managers || []).forEach(function (m) {
      [m.name].concat(m.aliases || []).forEach(function (n) { byKey[normalize.normalizeKey(n)] = m; });
    });
    result.lists.forEach(function (list) {
      if (list.isNoManager) { list.email = settings.company.officeManagerEmail; return; }
      var known = byKey[normalize.normalizeKey(list.manager)];
      list.email = known && known.email ? known.email : null;
      list.noEmailYet = !list.email;
    });
    result.unknownManagers = result.lists.filter(function (l) { return l.noEmailYet; }).map(function (l) { return l.manager; });
    if (!result.unknownManagers.length) result.notes = result.notes.filter(function (n) { return n.kind !== 'unknownManager'; });
  }

  function makeRun(fixtures, normalize) {
    return function run(input) {
      if (isNoStatusFile(input.fileName)) return copy(fixtures.fatalSample);
      var result = copy(fixtures.resultSample);
      relinkLists(result);
      result.fileName = input.fileName;
      applyManagerEmails(result, input.settings, normalize);
      return result;
    };
  }

  // JSON copies lose the shared record objects; point the lists back at them.
  function relinkLists(result) {
    var byRow = {};
    result.records.forEach(function (r) { byRow[r.row] = r; });
    function back(list) { return list.map(function (r) { return byRow[typeof r === 'number' ? r : r.row]; }); }
    result.lists.forEach(function (l) {
      l.actNow.forEach(function (g) { g.records = back(g.records); });
      l.comingUp = back(l.comingUp); l.needsCheck = back(l.needsCheck); l.veryOld = back(l.veryOld);
    });
  }

  // A rough email, only so the Send screen can be laid out. The real one is src/email.js.
  function buildEmail(list, result, settings) {
    var first = list.isNoManager ? settings.company.officeManagerName : String(list.manager).split(' ')[0];
    var date = formatShort(result.asOf);
    var lines = [];
    var html = ['<p style="margin:0 0 4px">Hi ' + escText(first) + ', these candidates have been waiting on a next step as of ' + date + '. Longest wait first.</p>'];
    function section(title, color, records, describe) {
      if (!records.length) return;
      lines.push('', title + ' · ' + records.length);
      html.push('<h3 style="margin:24px 0 0;font-size:17px;font-weight:700;color:' + color + '">' + title + ' · ' + records.length + '</h3>');
      records.forEach(function (r) { lines.push(r.name + ' · ' + r.job + ' · ' + describe(r)); html.push(row(r, describe(r))); });
    }
    var stuck = [];
    list.actNow.forEach(function (g) { stuck = stuck.concat(g.records); });
    section('Act now', '#7A2D08', stuck, function (r) { return r.status + ' since ' + formatDayMonth(r.statusDate) + ' · ' + r.days + ' days'; });
    section('Coming up this week', '#183A91', list.comingUp, function (r) { return r.status + ' · stuck from ' + formatShort(r.stuckFrom); });
    section('Needs a check', '#3B3270', list.needsCheck, function (r) { return r.status + ' · ' + r.checkReason; });
    html.push('<p style="margin:24px 0 0;color:#3F4552">Questions about this list? Reply to ' + escText(settings.company.officeManagerName) + '.</p>');
    return {
      to: list.email || '',
      subject: 'Candidates waiting on a next step (as of ' + date + ')',
      text: ['Hi ' + first + ','].concat(lines).join('\n'),
      html: html.join('')
    };
  }

  function row(r, detail) {
    return '<div style="display:flex;flex-wrap:wrap;gap:2px 12px;padding:9px 0;border-bottom:1px solid #EDEFF2;font-size:14px">' +
      '<b style="font-weight:600;min-width:120px">' + escText(r.name) + '</b><span>' + escText(r.job) + '</span>' +
      '<span style="color:#5B6170">' + escText(detail) + '</span></div>';
  }

  function escText(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function toEml(email) {
    return ['To: ' + email.to, 'Subject: ' + email.subject, 'X-Unsent: 1', '', email.text].join('\r\n');
  }

  function mailtoLink(email) {
    return 'mailto:' + encodeURIComponent(email.to) + '?subject=' + encodeURIComponent(email.subject);
  }

  function buildSpreadsheet(result, XLSX) {
    var rows = [['Row', 'Candidate', 'Group']].concat(result.records.map(function (r) { return [String(r.row), r.name, r.group]; }));
    var xlsx = null;
    if (XLSX) {
      var book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Preview');
      xlsx = new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }));
    }
    return { rows: rows, xlsx: xlsx };
  }

  function buildReport(result) {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Report (preview)</title></head><body>' +
      '<h1>Report (preview)</h1><p>' + result.rowsRead + ' rows read, counted up to ' + formatLong(result.asOf) + '.</p></body></html>';
  }

  // ns is the StuckTool object (browser) or the gathered modules (Node tests).
  function makeEngine(ns) {
    return {
      isPreview: true,
      notice: NOTICE,
      todayIso: todayIso,
      formatShort: formatShort, formatLong: formatLong, formatDayMonth: formatDayMonth,
      readFile: readFile,
      run: makeRun(ns.fixtures, ns),
      buildEmail: buildEmail,
      toEml: toEml,
      mailtoLink: mailtoLink,
      buildSpreadsheet: function (result) { return buildSpreadsheet(result, ns.XLSX || (typeof XLSX !== 'undefined' ? XLSX : null)); },
      buildReport: buildReport
    };
  }

  return { uiPreview: { makeEngine: makeEngine, NOTICE: NOTICE } };
});
