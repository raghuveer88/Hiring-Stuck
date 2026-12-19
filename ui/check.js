// The Check screen: what the file shows, the six totals (which filter the
// Candidates table), who gets which list (and the managers' emails), new
// statuses, Things to know, and every row of the file.
// Pure functions: a Result (plus the date helpers and the view state) in, HTML out.
// Owned by the check-v2 worktree (see PLAN.md, section 8).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./layout.js'), require('./check-tables.js'), require('../src/messages.js'), require('./upload.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, layoutLib, tablesLib, messagesLib, uploadLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var notice = htmlLib.uiHtml.notice;
  var dataTable = htmlLib.uiHtml.dataTable;
  var emptyState = htmlLib.uiHtml.emptyState;
  var layout = layoutLib.uiLayout;
  var tables = tablesLib.uiCheckTables;
  var messages = messagesLib.messages;
  var uploadView = uploadLib.uploadView;
  var count = messages.count;

  function fmt(n) { return Number(n).toLocaleString('en-US'); }

  // ---------- the head ----------

  function accountedFor(totals) {
    return totals.stuck + totals.comingUp + totals.needsCheck + totals.fine + totals.closed + totals.setAside + totals.blank;
  }

  // { ok, text, detail }: "All 47 rows accounted for", or the "don't add up" sentences.
  function balance(result) {
    if (result.totals.balanced) return { ok: true, text: 'All ' + fmt(result.rowsRead) + ' rows accounted for' };
    var worded = messages.note.totalsDontAddUp(result.rowsRead, accountedFor(result.totals));
    return { ok: false, text: worded.headline, detail: worded.text };
  }

  function headHtml(c) {
    var r = c.result;
    var bal = balance(r);
    var rows = fmt(r.rowsRead) + ' ' + (r.rowsRead === 1 ? 'row' : 'rows');
    var line = '<div class="file-line">' +
      '<span class="file-fact">' + icon('logo', 18, 'currentColor', 2) + '<span>' + rows + ' read from <strong>' + esc(r.fileName) + '</strong></span></span>' +
      '<span class="file-fact">' + icon('calendar', 18, 'currentColor', 2) + '<span>Days counted up to <strong>' + esc(c.dates.formatLong(r.asOf)) + '</strong> ' +
      dateWhyText(c) + '</span>' +
      (c.editingDate ? '' : '<button type="button" class="link" data-action="date-edit">Change date</button>') + '</span>' +
      (bal.ok ? '<span class="balance-ok" role="status">' + icon('tickCircle', 18, 'currentColor', 2) + esc(bal.text) + '</span>' : '') + '</div>';
    var problem = bal.ok ? '' : notice('problem', '<strong>' + esc(bal.text) + '</strong> ' + esc(bal.detail), 'alert');
    return '<div class="check-head"><h1>Here\'s what the file shows</h1>' + line + fileNoteHtml(c.fileNote) + fileNoteHtml(c.sentSoFar) + dateOrderHtml(c) + dateHtml(c) + problem + '</div>';
  }

  // "(today)" or "(a date you picked)". A page left open past midnight counts to
  // the day the file was dropped (c.datePicked is false), and says so.
  function dateWhyText(c) {
    if (c.asOfIsToday) return '(today)';
    return c.datePicked === false ? '(the day you dropped the file)' : '(a date you picked)';
  }

  // Such as "Drop one file at a time. Only discovered-sample.csv was read."
  function fileNoteHtml(text) {
    return text ? notice('info', esc(text), 'status') : '';
  }

  // The file plainly writes dates the other way (DEFINITION decision 12). She is
  // asked, and nothing changes until she presses the button. It comes before the
  // old-file warning, whose dates are wrong until the order is right.
  function dateOrderHtml(c) {
    var v = c.view || {};
    var hint = c.result.dateOrderHint;
    if (v.dateOrderProblem) return notice('problem', esc(v.dateOrderProblem), 'alert');
    if (!hint) {
      return v.dateOrderSwitched ? '<div id="date-order-note" tabindex="-1">' + notice('good', esc(messages.ui.dateOrderSwitched(v.dateOrderSwitched)), 'status') + '</div>' : '';
    }
    var w = messages.ui.dateOrderAsk(hint);
    return notice('warn', '<strong>' + esc(w.headline) + '</strong> ' + esc(w.text) +
      '<div class="notice-actions"><button type="button" class="btn btn-small" data-action="date-order-switch" data-order="' + esc(hint.order) + '">' +
      icon('calendar', 16, 'currentColor', 2) + esc(w.button) + '</button></div>', 'status');
  }

  // The date picker while she changes the date; otherwise the old-file warning, if the file looks old.
  // It sits at the top because an old file makes nearly every candidate look stuck.
  function dateHtml(c) {
    var old = c.result.notes.filter(function (n) { return n.kind === 'oldFile'; })[0];
    // For an old file the box starts at its latest change, which may not be the day it was exported.
    if (c.editingDate) {
      return '<div class="check-date">' + uploadView.dateLine({ editing: true, asOf: old ? c.result.newestDate : c.result.asOf, problem: c.dateProblem }) +
        (old ? '<p class="date-hint">The box starts at the latest status change in the file, ' + esc(c.dates.formatLong(c.result.newestDate)) +
          '. If you exported it on another day, pick that day.</p>' : '') + '</div>';
    }
    var picked = !c.asOfIsToday && c.datePicked !== false;
    // A date she picked over a year after the file's latest change is probably a slip.
    var farDays = picked && c.result.newestDate ? c.dates.daysBetween(c.result.newestDate, c.result.asOf) : 0;
    if (farDays > 365) {
      var far = messages.ui.dateFarAway(c.dates.formatLong(c.result.asOf), c.dates.formatLong(c.result.newestDate), farDays);
      return notice('warn', '<strong>' + esc(far.headline) + '</strong> ' + esc(far.text) + changeDateButton(), 'status');
    }
    // Once she has picked a date herself, the warning has done its job.
    if (!old || picked) return '';
    return notice('warn', '<strong>' + esc(old.headline) + '</strong> ' + esc(old.text) + changeDateButton(), 'status');
  }

  function changeDateButton() {
    return '<div class="notice-actions"><button type="button" class="btn btn-small" data-action="date-edit">' + icon('calendar', 16, 'currentColor', 2) + 'Change date</button></div>';
  }

  // ---------- the six totals ----------

  // "1 exact copy, 2 records for the same job"
  function duplicateText(result) {
    return messages.duplicate.summary(result.setAside) || 'none';
  }

  // The shared reason when every "Needs a check" row has the same one.
  function needsCheckText(result) {
    var reasons = {};
    result.records.forEach(function (r) { if (r.group === 'needsCheck') reasons[r.checkReason] = true; });
    var keys = Object.keys(reasons);
    if (!keys.length) return 'none';
    return keys.length === 1 ? keys[0] : 'see below';
  }

  // -> [{ filter, kind, label, count, sub, icon }], in the order of the filters.
  function totals(result, settings) {
    var t = result.totals;
    return [
      { filter: 'stuck', icon: 'clock', count: t.stuck, sub: 'on this week\'s lists' },
      { filter: 'comingUp', icon: 'calendar', count: t.comingUp, sub: settings.rules.lookAheadDays === 1 ? 'stuck by tomorrow' : 'stuck in the next ' + count(settings.rules.lookAheadDays, 'day') },
      { filter: 'needsCheck', icon: 'flag', count: t.needsCheck, sub: needsCheckText(result) },
      { filter: 'fine', icon: 'tickCircle', count: t.fine, sub: 'not stuck yet, not emailed' },
      { filter: 'closed', icon: 'check', count: t.closed, sub: 'hired or rejected' },
      { filter: 'setAside', icon: 'duplicate', count: t.setAside, sub: duplicateText(result) }
    ].map(function (x) {
      var g = layout.GROUPS[x.filter];
      x.kind = g.kind;
      x.label = g.label;
      return x;
    });
  }

  function totalsHtml(list, filter) {
    return '<section aria-labelledby="totals-title" class="totals-wrap"><h2 id="totals-title" class="visually-hidden">Totals</h2>' +
      '<p class="totals-hint">Choose a total to see its rows in the Candidates table below.</p><div class="totals">' +
      list.map(function (t) {
        return '<button type="button" class="total total-' + t.kind + '" aria-pressed="' + (t.filter === filter) + '" data-action="check-filter" data-filter="' + t.filter + '" data-from="total">' +
          '<span class="total-top"><span class="total-icon">' + icon(t.icon, 18, 'currentColor', 2) + '</span><span class="total-label">' + esc(t.label) + '</span></span>' +
          '<span class="total-count">' + fmt(t.count) + '</span><span class="total-sub">' + esc(t.sub) + '</span>' +
          '<span class="total-shown">' + icon('tick', 14, 'currentColor', 3) + 'Shown below</span></button>';
      }).join('') + '</div></section>';
  }

  // ---------- who gets which list ----------

  function sortedJobs(jobs) {
    return (jobs || []).slice().sort();
  }

  // One line per email: who it goes to, what is on it, and the address.
  // "Coming up" counts only when the emails include it (QA-6).
  function whoGetsWhat(result, settings) {
    var withComing = !(settings && settings.email && settings.email.includeComingUp === false);
    return result.lists.map(function (list, i) {
      var c = list.counts || { stuck: 0, comingUp: 0, needsCheck: 0 };
      var chips = [];
      if (c.stuck) chips.push({ kind: 'stuck', text: messages.num(c.stuck) + ' stuck' });
      if (c.comingUp && withComing) chips.push({ kind: 'coming', text: messages.num(c.comingUp) + ' coming up' });
      if (c.needsCheck) chips.push({ kind: 'check', text: messages.num(c.needsCheck) + (c.needsCheck === 1 ? ' needs a check' : ' need a check') });
      return { manager: list.manager, isYou: list.isNoManager, email: list.email || '', chips: chips, jobs: sortedJobs(list.jobsWithoutManager), id: 'list-email-' + i };
    });
  }

  function whyLine(who) {
    var jobs = messages.joinAnd(who.jobs);
    if (who.isYou) return 'These ' + (jobs ? jobs + ' ' : '') + 'candidates have no hiring manager in the file, so they come to you.';
    if (!who.jobs.length) return '';
    return 'Also gets the ' + jobs + ' candidates, because ' + (who.jobs.length === 1 ? 'that job has' : 'those jobs have') + ' no hiring manager in the file.';
  }

  // problems: { manager: sentence } for addresses typed but refused (QA-29).
  function whoSub(people, problems) {
    var missing = people.filter(function (p) { return !p.isYou && !p.email; }).length;
    var youMissing = people.some(function (p) { return p.isYou && !p.email; });
    var refused = Object.keys(problems || {}).length;
    var lead = 'Each person below gets one email with their own list.';
    var yours = youMissing ? ' Your own email isn\'t set yet: add it in Settings.' : '';
    if (refused) return lead + ' ' + (refused === 1 ? '1 address needs' : refused + ' addresses need') + ' fixing before it can be saved: see the message under the box.' + yours;
    if (!missing) return lead + (youMissing ? yours : ' Every email address is filled in.');
    var one = missing === 1;
    return lead + ' ' + (one ? '1 manager\'s email is' : missing + ' managers\' emails are') + ' missing. Add ' + (one ? 'it' : 'them') +
      ' and save, and ' + (one ? 'it is' : 'they are') + ' remembered next time.' + yours;
  }

  function chipsHtml(chips) {
    if (!chips.length) return '<span class="chip chip-plain">Nothing on their list</span>';
    return chips.map(function (ch) { return '<span class="chip chip-' + ch.kind + '">' + esc(ch.text) + '</span>'; }).join('<span class="chip-dot" aria-hidden="true">·</span>');
  }

  // Under a box with no saved address: missing, or typed and waiting to be saved.
  function missingHint(value) {
    return String(value || '').trim() ? 'Not saved yet. Save emails or Next will save it.' : 'No email yet';
  }

  // typed: what she typed (kept across redraws); problems: { name: sentence }.
  // notSaved: the browser blocks saving, so a known address is in use but not saved (QA-31).
  function emailBoxHtml(who, typed, problems, notSaved) {
    if (who.isYou) {
      return '<div class="who-email who-you">' + (who.email ? '' : '<div class="who-missing">' + icon('warning', 16, 'currentColor', 2) + 'No email yet</div>') +
        '<button type="button" class="link" data-action="go" data-screen="settings">' + (who.email ? 'Change your email in Settings' : 'Add your email in Settings') + '</button></div>';
    }
    var value = typeof typed[who.manager] === 'string' ? typed[who.manager] : who.email;
    var problem = problems[who.manager];
    var known = who.email && value === who.email;
    var hintId = who.id + (problem ? '-problem' : '-missing');
    var described = problem || !who.email ? ' aria-describedby="' + hintId + '"' : '';
    return '<div class="who-email"><label for="' + who.id + '" class="field-label">Email<span class="visually-hidden"> for ' + esc(who.manager) + '</span></label>' +
      '<div class="who-input-wrap"><input id="' + who.id + '" type="email" class="input who-input' + (who.email ? '' : ' who-input-missing') + '" placeholder="name@company.com" autocomplete="off" spellcheck="false"' +
      ' data-list-email="' + esc(who.manager) + '" value="' + esc(value) + '"' + (problem ? ' aria-invalid="true"' : '') + described + '>' +
      (known ? '<span class="who-tick">' + icon('tickCircle', 18, 'currentColor', 2) + '<span class="visually-hidden">' + (notSaved ? 'Address in use for now, not saved' : 'Saved address') + '</span></span>' : '') + '</div>' +
      (problem ? '<div class="field-problem" id="' + hintId + '">' + esc(problem) + '</div>'
        : (who.email ? '' : '<div class="who-missing" id="' + hintId + '">' + icon('warning', 16, 'currentColor', 2) + esc(missingHint(value)) + '</div>')) + '</div>';
  }

  function whoRowHtml(who, view, notSaved) {
    var name = who.isYou ? 'You' + (who.email ? ' <span class="who-address">(' + esc(who.email) + ')</span>' : '') : esc(who.manager);
    var why = whyLine(who);
    return '<li class="who-row' + (!who.isYou && !who.email ? ' who-row-missing' : '') + '"><div class="who-main"><div class="who-name">' + name + '</div>' +
      '<div class="chips who-chips">' + chipsHtml(who.chips) + '</div>' + (why ? '<div class="who-why">' + esc(why) + '</div>' : '') + '</div>' +
      emailBoxHtml(who, (view.typed && view.typed.emails) || {}, (view.problems && view.problems.emails) || {}, notSaved) + '</li>';
  }

  function savedOrProblem(saved, problem) {
    if (problem) return '<div class="field-problem" role="alert">' + esc(problem) + '</div>';
    return saved ? layout.savedLine() : '';
  }

  function backupTipHtml() {
    return notice('info', '<div class="tip">' + esc(messages.ui.backupSuggested()) + '</div><div class="button-row tip-buttons">' +
      '<button type="button" class="btn btn-small" data-action="backup-download">' + icon('download', 16, 'currentColor', 2) + 'Download a backup</button>' +
      '<button type="button" class="btn btn-quiet btn-small" data-action="backup-tip-close">Not now</button></div>', 'status');
  }

  // view: { typed: { emails }, problems: { emails }, emailsSaved, emailsProblem }
  // extra: { backupTip, notSaved }
  function whoHtml(result, settings, view, extra) {
    var people = whoGetsWhat(result, settings);
    var askable = people.some(function (p) { return !p.isYou; });
    return '<section aria-labelledby="who-title" class="card stack-16 who-card"><div class="card-head"><div><h2 id="who-title">' +
      icon('users', 20, 'currentColor', 2) + 'Who gets which list</h2><p class="card-sub">' + esc(whoSub(people, view.problems && view.problems.emails)) + '</p></div></div>' +
      '<ul class="who-list">' + people.map(function (p) { return whoRowHtml(p, view, extra.notSaved); }).join('') + '</ul>' +
      (askable ? '<div class="card-foot"><div class="card-foot-note">' + savedOrProblem(view.emailsSaved, view.emailsProblem) + '</div>' +
        '<button type="button" class="btn btn-strong" data-action="check-save-emails">Save emails</button></div>' : '') +
      (extra.backupTip ? backupTipHtml() : '') + '</section>';
  }

  // ---------- new statuses ----------

  function newStatuses(result, settings) {
    return {
      statuses: (result.unknownStatuses || []).map(function (s) { return { status: s.status, rows: s.rows, rowsText: messages.listRows(s.rows) }; }),
      stages: settings.stages.map(function (st) {
        var names = [];
        settings.statuses.forEach(function (s) { if (s.stage === st.key) names.push.apply(names, [s.name].concat(s.aliases || [])); });
        return { key: st.key, label: st.label, statusNames: names, limitDays: st.limitDays, closed: st.closed === true };
      })
    };
  }

  // "Offer out (Offer Sent, Offer Made) · 7 days": the stage, with the names her file uses for it.
  function stageOption(st) {
    var names = st.statusNames || [];
    var shown = names.slice(0, 3).join(', ') + (names.length > 3 ? ', …' : '');
    return st.label + (shown ? ' (' + shown + ')' : '') + (st.closed ? ' · closed' : typeof st.limitDays === 'number' ? ' · ' + count(st.limitDays, 'day') : '');
  }

  function statusPicker(s, i, stages, chosen) {
    var id = 'new-status-' + i;
    var options = '<option value="">Pick a stage</option>' + stages.map(function (st) {
      return '<option value="' + esc(st.key) + '"' + (chosen === st.key ? ' selected' : '') + '>' + esc(stageOption(st)) + '</option>';
    }).join('');
    return '<div class="field"><label for="' + id + '" class="field-label">' + esc(s.status) + ' <span class="muted medium">(' + esc(s.rowsText) + ')</span></label>' +
      '<select id="' + id + '" class="input" data-new-status="' + esc(s.status) + '">' + options + '</select></div>';
  }

  // view: { typed: { stages }, stagesSaved, stagesProblem }. Shown only while there are new statuses, or just after saving them.
  function newStatusesHtml(data, view) {
    if (!data.statuses.length && !view.stagesSaved && !view.stagesProblem) return '';
    var one = data.statuses.length === 1;
    var head = '<div><h2 id="new-status-title">' + icon('flag', 20, 'currentColor', 2) + 'New statuses in this file</h2><p class="card-sub">' + esc(data.statuses.length
      ? 'The tool doesn\'t know ' + (one ? 'this status' : 'these statuses') + ' yet, so ' + (one ? 'its' : 'their') +
        ' candidates are under "Needs a check". ' + (one ? 'Pick the stage it belongs to, then save. It is remembered next time.'
        : 'Pick the stage each one belongs to, then save. They are remembered next time.')
      : 'Every status in this file has a stage now.') + '</p></div>';
    var chosen = (view.typed && view.typed.stages) || {};
    var pickers = data.statuses.length ? '<div class="status-grid">' + data.statuses.map(function (s, i) { return statusPicker(s, i, data.stages, chosen[s.status]); }).join('') + '</div>' +
      '<p class="card-sub">If no stage fits, add a new one in Settings, under Hiring stages, and put this status name on it. ' +
      '<button type="button" class="link" data-action="check-open-stages">Open Hiring stages in Settings</button></p>' : '';
    var foot = '<div class="card-foot"><div class="card-foot-note">' + savedOrProblem(view.stagesSaved, view.stagesProblem) + '</div>' +
      (data.statuses.length ? '<button type="button" class="btn btn-strong" data-action="check-save-stages">Save stages</button>' : '') + '</div>';
    return '<section aria-labelledby="new-status-title" class="card card-warn stack-16 status-card">' + head + pickers + foot + '</section>';
  }

  // ---------- the Candidates table (its rows, filters and pages are in ui/check-tables.js) ----------

  function filterChipsHtml(counts, filter) {
    return '<div class="filter-chips" role="group" aria-label="Show only">' + tables.FILTERS.map(function (key) {
      return '<button type="button" class="filter-chip chip-for-' + tables.filterKind(key) + '" aria-pressed="' + (key === filter) + '" data-action="check-filter" data-filter="' + key + '" data-from="chip">' +
        esc(tables.filterLabel(key)) + '<span class="filter-count">' + fmt(counts[key]) + '</span></button>';
    }).join('') + '</div>';
  }

  function searchHtml(search) {
    return '<div class="search-box">' + icon('search', 18, 'currentColor', 2) +
      '<label for="cand-search" class="visually-hidden">Search by name, email, job or hiring manager</label>' +
      '<input id="cand-search" type="search" class="input search-input" placeholder="Name, email, job or manager" autocomplete="off" spellcheck="false" value="' + esc(search) + '"></div>';
  }

  function candidateTable(rows, ctx) {
    var COL = tables.COL;
    var cell = tables.cells;
    var columns = [COL.row, COL.candidate, COL.job, COL.manager, COL.statusInFile, COL.date, COL.result, COL.next];
    return dataTable(columns, rows.map(function (e) {
      return [String(e.row), e.filter === 'blank' ? '' : cell.person(e.fields), esc(e.fields.job), e.filter === 'blank' ? '' : cell.orNone(e.fields.manager),
        esc(e.fields.status), cell.date(e, ctx), cell.result(e, ctx), esc(cell.nextAction(e))];
    }), { caption: 'Every row of the file', cls: 't-candidates' });
  }

  function emptyHtml(filter, search) {
    var where = filter === 'all' ? '' : ' under ' + tables.filterLabel(filter);
    if (search) {
      return '<div class="cand-empty">' + emptyState('Nobody' + where + ' matches "' + search + '"', 'Check the spelling, or clear the search to see more rows.') +
        '<button type="button" class="btn btn-small" data-action="check-clear-search">Clear the search</button></div>';
    }
    return '<div class="cand-empty">' + emptyState('No rows' + where, 'Nothing in this file ended up here.') +
      '<button type="button" class="btn btn-small" data-action="check-filter" data-filter="all" data-from="chip">Show all rows</button></div>';
  }

  function pagerHtml(page) {
    if (page.pages <= 1) return '';
    var last = page.page === page.pages - 1;
    var next = last ? tables.STEP : Math.min(tables.STEP, page.total - page.end);
    return '<nav class="pager" aria-label="Pages of the Candidates table">' +
      '<button type="button" class="btn btn-small" data-action="check-page" data-page="' + (page.page - 1) + '"' + (page.page === 0 ? ' disabled' : '') + '>' +
      icon('back', 16, 'currentColor', 2) + 'Previous ' + tables.STEP + '</button>' +
      '<span class="pager-where">Page ' + fmt(page.page + 1) + ' of ' + fmt(page.pages) + '</span>' +
      '<button type="button" class="btn btn-small" data-action="check-page" data-page="' + (page.page + 1) + '"' + (last ? ' disabled' : '') + '>' +
      'Next ' + next + icon('next', 16, 'currentColor', 2) + '</button></nav>';
  }

  // view: { filter, search, page }. ctx.items comes from candidateItems.
  function candidatesHtml(ctx, view) {
    var v = view || {};
    var filter = tables.FILTERS.indexOf(v.filter) >= 0 ? v.filter : 'all';
    var search = v.search || '';
    var page = tables.pageOf(tables.filterCandidates(ctx.items, filter, search), v.page);
    return '<section aria-labelledby="cand-title" class="card stack-16" id="candidates">' +
      '<div><h2 id="cand-title" tabindex="-1">Candidates</h2><p class="card-sub">Every row of the file, and where it went.</p></div>' +
      '<div class="cand-tools">' + filterChipsHtml(tables.candidateCounts(ctx.items), filter) + searchHtml(search) + '</div>' +
      '<div class="cand-showing" role="status">' + esc(tables.showingText(page, filter, search)) + '</div>' +
      (page.total ? candidateTable(page.rows, ctx) : emptyHtml(filter, search)) + pagerHtml(page) + '</section>';
  }

  // ---------- the action bar and the whole screen ----------

  function actionBarHtml(result) {
    var note = result.totals.balanced ? 'Nothing is sent yet. Next you\'ll see each manager\'s email and send it yourself.' : messages.ui.sendLocked();
    return '<div class="action-bar"><span class="action-bar-note' + (result.totals.balanced ? ' is-quiet' : '') + '">' + esc(note) + '</span>' +
      '<button type="button" class="btn" data-action="start-over">Start over</button>' +
      '<button type="button" class="btn btn-primary" data-action="check-next">Next: the emails' + icon('next', 18, '#FFFFFF', 2) + '</button></div>';
  }

  // c: { result, settings, dates, asOfIsToday, datePicked, editingDate, dateProblem, fileNote, sentSoFar, view, backupTip, storageProblem, table, prepared }
  // view (state.checkView): filter, search, page, typed, problems, saved flags, openCards, cardLimits.
  function checkScreen(c) {
    var view = c.view || {};
    var prepared = c.prepared || tables.prepare(c.result, c.table);
    var ctx = { result: c.result, dates: c.dates, settings: c.settings, table: c.table || null, book: prepared.book, items: prepared.items };
    var filter = tables.FILTERS.indexOf(view.filter) >= 0 ? view.filter : 'all';
    return '<main class="page check-page stack-24">' + headHtml(c) +
      totalsHtml(totals(c.result, c.settings), filter) +
      whoHtml(c.result, c.settings, view, { backupTip: c.backupTip, notSaved: !!c.storageProblem }) +
      newStatusesHtml(newStatuses(c.result, c.settings), view) +
      tables.knowHtml(ctx, view) +
      candidatesHtml(ctx, view) +
      actionBarHtml(c.result) + '</main>';
  }

  return {
    checkView: {
      accountedFor: accountedFor, balance: balance, totals: totals, whoGetsWhat: whoGetsWhat, whyLine: whyLine, whoSub: whoSub, missingHint: missingHint, stageOption: stageOption,
      newStatuses: newStatuses, candidatesHtml: candidatesHtml, checkScreen: checkScreen
    }
  };
});
