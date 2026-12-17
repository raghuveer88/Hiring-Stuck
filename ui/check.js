// The Check screen: the six totals, "All 47 rows accounted for", Fix first and
// Things to know. Pure functions: a Result (plus date formatters) in, data or HTML out.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('../src/messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, messagesLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var messages = messagesLib.messages;
  var count = messages.count;
  var NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

  function accountedFor(totals) {
    return totals.stuck + totals.comingUp + totals.needsCheck + totals.fine + totals.closed + totals.setAside + totals.blank;
  }

  // "1 copy, 2 older records"
  function setAsideText(result) {
    var copies = result.setAside.filter(function (s) { return s.reason === 'exact-copy'; }).length;
    var older = result.setAside.length - copies;
    var parts = [];
    if (copies) parts.push(count(copies, 'copy', 'copies'));
    if (older) parts.push(count(older, 'older record'));
    return parts.length ? parts.join(', ') : 'none';
  }

  // "rejected", "hired", or "1 hired, 3 rejected"
  function closedText(result) {
    var closed = result.records.filter(function (r) { return r.group === 'closed'; });
    var hired = closed.filter(function (r) { return r.stage === 'hired'; }).length;
    var other = closed.length - hired;
    if (!closed.length) return 'none';
    if (!hired) return 'rejected';
    if (!other) return 'hired';
    return hired + ' hired, ' + other + ' rejected';
  }

  // The shared reason when every "Needs a check" row has the same one.
  function needsCheckText(result) {
    var reasons = {};
    result.records.forEach(function (r) { if (r.group === 'needsCheck') reasons[r.checkReason] = true; });
    var keys = Object.keys(reasons);
    if (!keys.length) return 'none';
    return keys.length === 1 ? keys[0] : 'see Things to know';
  }

  function tiles(result, settings) {
    var t = result.totals;
    return [
      { kind: 'stuck', label: 'Stuck', count: t.stuck, sub: "on managers' lists" },
      { kind: 'coming', label: 'Coming up', count: t.comingUp, sub: 'stuck within ' + count(settings.rules.lookAheadDays, 'day') },
      { kind: 'check', label: 'Needs a check', count: t.needsCheck, sub: needsCheckText(result) },
      { kind: 'plain', label: 'Fine for now', count: t.fine, sub: 'counted only' },
      { kind: 'plain', label: 'Closed', count: t.closed, sub: closedText(result) },
      { kind: 'plain', label: 'Set aside', count: t.setAside, sub: setAsideText(result) }
    ];
  }

  // { ok, text }: "All 47 rows accounted for", or the "don't add up" sentence.
  function balance(result) {
    if (result.totals.balanced) return { ok: true, text: 'All ' + result.rowsRead + ' rows accounted for' };
    return { ok: false, text: messages.note.totalsDontAddUp(result.rowsRead, accountedFor(result.totals)).headline };
  }

  // ---------- Things to know: the rows behind each note ----------

  function statusCell(r, dates) {
    var date = r.statusDate ? dates.formatDayMonth(r.statusDate) : (r.statusDateText ? '"' + r.statusDateText + '"' : 'no date');
    var text = (r.status || 'No status') + ', ' + date;
    if (r.flags && r.flags.indexOf('status-not-updated') >= 0 && r.score !== null && r.score !== undefined) text += ', score ' + r.score;
    return text;
  }

  function whereItWent(r, dates) {
    var notUpdated = r.flags && r.flags.indexOf('status-not-updated') >= 0 ? ', status not updated' : '';
    if (r.group === 'stuck') return 'Stuck: ' + count(r.days, 'day') + notUpdated + (r.veryOld ? ', consider closing' : '');
    if (r.group === 'comingUp') return 'Coming up: stuck from ' + dates.formatShort(r.stuckFrom) + notUpdated;
    if (r.group === 'needsCheck') return 'Needs a check: ' + r.checkReason;
    if (r.group === 'fine') return 'Fine for now';
    return 'Closed';
  }

  function setAsideWhere(s) {
    if (s.reason === 'exact-copy') return 'Set aside: exact copy of row ' + s.keptRow;
    return 'Set aside: older record, row ' + s.keptRow + ' kept';
  }

  function personName(item) {
    return item.name || item.email || 'No name or email';
  }

  // One table line per row number: a kept record, a set-aside row, or a skipped blank line.
  function noteRows(note, result, dates) {
    var records = {};
    var aside = {};
    result.records.forEach(function (r) { records[r.row] = r; });
    result.setAside.forEach(function (s) { aside[s.row] = s; });
    var rows = (note.rows || []).filter(function (row, i, all) { return all.indexOf(row) === i; }).sort(function (a, b) { return a - b; });
    return rows.map(function (row) {
      if (records[row]) return { row: row, name: personName(records[row]), status: statusCell(records[row], dates), where: whereItWent(records[row], dates) };
      if (aside[row]) {
        var s = aside[row];
        return { row: row, name: personName(s), status: (s.status || 'No status') + ', ' + (s.statusDateText || 'no date'), where: setAsideWhere(s) };
      }
      return { row: row, name: '', status: '', where: 'Blank line, skipped' };
    });
  }

  // The notes shown under Things to know. The "no email yet" note is left out
  // while Fix first is asking for those emails, as in the mockup.
  function visibleNotes(result) {
    var asking = result.unknownManagers && result.unknownManagers.length;
    return result.notes.filter(function (n) { return !(asking && n.kind === 'unknownManager'); });
  }

  // ---------- Fix first ----------

  function fixFirst(result, settings) {
    var managers = result.unknownManagers || [];
    var statuses = result.unknownStatuses || [];
    if (!managers.length && !statuses.length) return null;
    var intro = managers.length
      ? (NUMBER_WORDS[managers.length] || managers.length) + (managers.length === 1 ? ' manager has' : ' managers have') +
        ' no email address yet. Add ' + (managers.length === 1 ? 'it once; it\'s' : 'them once; they\'re') + ' saved for next time.'
      : '';
    var button = managers.length && statuses.length ? 'Save' : (managers.length ? 'Save emails' : 'Save stages');
    return {
      intro: intro,
      managers: managers,
      statuses: statuses.map(function (s) { return { status: s.status, rows: s.rows, rowsText: messages.listRows(s.rows) }; }),
      stages: settings.stages.map(function (s) { return { key: s.key, label: s.label }; }),
      button: button
    };
  }

  // ---------- HTML ----------

  function tileHtml(t) {
    return '<div class="tile tile-' + t.kind + '"><div class="tile-label">' + esc(t.label) + '</div>' +
      '<div class="tile-count">' + t.count + '</div><div class="tile-sub">' + esc(t.sub) + '</div></div>';
  }

  // view: { typed: { emails: {}, stages: {} }, problems: { emails: {} }, saveProblem, saved }
  function fixFirstHtml(fix, view) {
    if (!fix) {
      if (view.saveProblem) return '<div class="field-problem" role="alert">' + esc(view.saveProblem) + '</div>';
      return view.saved ? '<div class="saved-note" role="status">' + icon('tickCircle', 18, '#1E6B3A', 2) + 'Saved for next time.</div>' : '';
    }
    var typed = view.typed || { emails: {}, stages: {} };
    var problems = (view.problems && view.problems.emails) || {};
    var emails = fix.managers.map(function (name, i) {
      var id = 'fix-email-' + i;
      var problem = problems[name];
      return '<div class="field"><label for="' + id + '" class="field-label">' + esc(name) + '\'s email</label>' +
        '<input id="' + id + '" type="email" class="input" placeholder="name@company.com" autocomplete="off" data-fix-email="' + esc(name) + '" value="' + esc(typed.emails[name] || '') + '"' +
        (problem ? ' aria-invalid="true" aria-describedby="' + id + '-problem"' : '') + '>' +
        (problem ? '<div class="field-problem" id="' + id + '-problem">' + esc(problem) + '</div>' : '') + '</div>';
    }).join('');
    var statuses = fix.statuses.length
      ? '<div class="fix-statuses">' + fix.statuses.map(function (s, i) { return statusPicker(s, i, fix.stages, typed.stages[s.status]); }).join('') + '</div>'
      : '';
    var left = fix.statuses.length ? '' : '<span class="muted small">No unknown statuses in this file.</span>';
    var message = view.saveProblem ? '<div class="field-problem" role="alert">' + esc(view.saveProblem) + '</div>'
      : (view.saved ? '<div class="saved-note" role="status">' + icon('tickCircle', 18, '#1E6B3A', 2) + 'Saved for next time.</div>' : '');
    return '<section aria-labelledby="fix-title" class="card card-warn stack-16">' +
      '<div><h2 id="fix-title">Fix first</h2>' + (fix.intro ? '<div class="muted small mt-4">' + esc(fix.intro) + '</div>' : '') + '</div>' +
      (emails ? '<div class="two-col">' + emails + '</div>' : '') + statuses +
      '<div class="fix-foot">' + left + message + '<button type="button" class="btn btn-strong" data-action="save-fix">' + esc(fix.button) + '</button></div></section>';
  }

  function statusPicker(s, i, stages, chosen) {
    var id = 'fix-status-' + i;
    var options = '<option value="">Pick a stage</option>' + stages.map(function (st) {
      return '<option value="' + esc(st.key) + '"' + (chosen === st.key ? ' selected' : '') + '>' + esc(st.label) + '</option>';
    }).join('');
    return '<div class="field"><label for="' + id + '" class="field-label">New status "' + esc(s.status) + '" <span class="muted">(' + esc(s.rowsText) + ')</span></label>' +
      '<select id="' + id + '" class="input" data-fix-status="' + esc(s.status) + '">' + options + '</select></div>';
  }

  function rowsTable(rows) {
    return '<div class="rows-wrap"><table class="t"><thead><tr><th scope="col" style="width:10%">Row</th><th scope="col" style="width:22%">Candidate</th>' +
      '<th scope="col" style="width:26%">Status</th><th scope="col" style="width:42%">Where it went</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + r.row + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.status) + '</td><td>' + esc(r.where) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function noteHtml(note, result, dates, open) {
    var text = '<span><strong>' + esc(note.headline) + '</strong> ' + esc(note.text) + '</span>';
    var rows = noteRows(note, result, dates);
    if (!rows.length) return '<div class="note">' + text + '</div>';
    return '<details class="note" data-note="' + esc(note.kind) + '"' + (open ? ' open' : '') + '><summary>' + text +
      '<span class="note-toggle"><span class="when-closed">Show rows</span><span class="when-open">Hide rows</span></span></summary>' +
      rowsTable(rows) + '</details>';
  }

  // c: { result, settings, dates, asOfIsToday, fixView, openNotes }
  function checkScreen(c) {
    var r = c.result;
    var bal = balance(r);
    var notes = visibleNotes(r);
    var open = c.openNotes || {};
    var know = notes.length
      ? notes.map(function (n) { return noteHtml(n, r, c.dates, open[n.kind]); }).join('')
      : '<div class="note muted">Nothing else to know about this file.</div>';
    return '<main class="page stack-24">' +
      '<div><h1>Here\'s what the file shows</h1><div class="summary-line">' +
      '<span>Read ' + r.rowsRead + ' rows from ' + esc(r.fileName) + '</span>' +
      '<span>Counting days up to <strong>' + esc(c.dates.formatLong(r.asOf)) + '</strong> ' + (c.asOfIsToday ? '(today)' : '(you changed the date)') + '</span>' +
      '<span class="' + (bal.ok ? 'badge-good' : 'badge-bad') + '">' + (bal.ok ? icon('tickCircle', 18, '#1E6B3A', 2) : icon('warning', 18, '#9A3A0B', 2)) + esc(bal.text) + '</span>' +
      '</div></div>' +
      '<section aria-label="Totals" class="tiles">' + tiles(r, c.settings).map(tileHtml).join('') + '</section>' +
      fixFirstHtml(fixFirst(r, c.settings), c.fixView || {}) +
      '<section aria-labelledby="know-title" class="card know"><h2 id="know-title">Things to know</h2>' + know + '</section>' +
      '<div class="button-row button-row-end"><button type="button" class="btn" data-action="start-over">Start over</button>' +
      '<button type="button" class="btn btn-primary" data-action="go" data-screen="send">Show the emails' + icon('next', 18, '#FFFFFF', 2) + '</button></div>' +
      '</main>';
  }

  return {
    checkView: {
      tiles: tiles, balance: balance, noteRows: noteRows, visibleNotes: visibleNotes, fixFirst: fixFirst,
      whereItWent: whereItWent, statusCell: statusCell, checkScreen: checkScreen, accountedFor: accountedFor
    }
  };
});
