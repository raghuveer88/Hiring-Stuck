// The Send screen: one card per manager (counts, a Sent tick) under a progress
// line; the email with its "To" line (an email box when the address is missing),
// three buttons with a line of help each, and the preview; and Keep a record.
// Pure functions: data in, HTML out.
// Owned by the send-upload-v2 worktree (see PLAN.md, Revision round 1).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./layout.js'), require('../src/messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, layoutLib, messagesLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var notice = htmlLib.uiHtml.notice;
  var layout = layoutLib.uiLayout;
  var messages = messagesLib.messages;
  var count = messages.count;

  // ---------- which lists get an email ----------

  // What the email holds: "Coming up" only when the emails include it (QA-6).
  function inEmail(counts, settings) {
    var c = counts || { stuck: 0, comingUp: 0, needsCheck: 0 };
    var coming = settings && settings.email && settings.email.includeComingUp === false ? 0 : c.comingUp;
    return { stuck: c.stuck, comingUp: coming, needsCheck: c.needsCheck };
  }

  function hasSomething(list, settings) {
    var c = inEmail(list.counts, settings);
    return c.stuck + c.comingUp + c.needsCheck > 0;
  }

  // The lists that get an email: all of them, or only those with something in them (email.skipEmpty).
  function sendable(result, settings) {
    return result.lists
      .map(function (list, index) { return { list: list, index: index }; })
      .filter(function (x) { return !settings.email.skipEmpty || hasSomething(x.list, settings); });
  }

  // How many of those lists aren't ticked "Mark as sent" yet. sent: { index: true }
  function unsentCount(result, settings, sent) {
    return sendable(result, settings).filter(function (x) { return !(sent || {})[x.index]; }).length;
  }

  function firstShowing(result, settings, wanted) {
    var all = sendable(result, settings);
    if (all.some(function (x) { return x.index === wanted; })) return wanted;
    return all.length ? all[0].index : -1;
  }

  // The list for this manager after a re-run, so the same email stays showing. -1 if gone.
  function findList(result, manager) {
    for (var i = 0; i < result.lists.length; i++) {
      if (!result.lists[i].isNoManager && result.lists[i].manager === manager) return i;
    }
    return -1;
  }

  // Lists left out because there is nothing in them.
  function skippedText(result, settings) {
    var skipped = result.lists.length - sendable(result, settings).length;
    if (!skipped) return '';
    return skipped === 1 ? '1 manager has nothing to report, so there is no email for them.'
      : skipped + ' managers have nothing to report, so there are no emails for them.';
  }

  // The same first name the email greets ("Hi Dana,").
  function firstName(list) {
    return String(list.manager).split(' ')[0];
  }

  // ---------- the cards and the progress line ----------

  function chips(counts) {
    var out = [];
    if (counts.stuck) out.push({ kind: 'stuck', text: messages.num(counts.stuck) + ' stuck' });
    if (counts.comingUp) out.push({ kind: 'coming', text: messages.num(counts.comingUp) + ' coming up' });
    if (counts.needsCheck) out.push({ kind: 'check', text: messages.num(counts.needsCheck) + (counts.needsCheck === 1 ? ' needs a check' : ' need a check') });
    return out;
  }

  function cardAddress(list) {
    if (list.isNoManager) return list.email ? 'To you: ' + list.email : 'Your email isn\'t set yet';
    return list.email || 'No email yet';
  }

  // sent: { listIndex: true }, showing: a list index
  function cards(result, settings, sent, showing) {
    return sendable(result, settings).map(function (x) {
      var l = x.list;
      return {
        index: x.index,
        title: l.isNoManager ? 'No manager' : l.manager,
        address: cardAddress(l),
        noEmail: !l.email,
        chips: chips(inEmail(l.counts, settings)),
        sent: !!(sent && sent[x.index]),
        showing: x.index === showing
      };
    });
  }

  // "2 of 3 lists sent", with the share done for the bar.
  function progress(cardList) {
    var done = cardList.filter(function (c) { return c.sent; }).length;
    var total = cardList.length;
    var allDone = total > 1 && done === total;
    return {
      done: done,
      total: total,
      allDone: total > 0 && done === total,
      percent: total ? Math.round((done * 100) / total) : 0,
      text: allDone ? 'All ' + total + ' lists sent' : done + ' of ' + count(total, 'list') + ' sent'
    };
  }

  // ---------- the email: To line, buttons and their help ----------

  // view: the To box for the showing list: { editing, typed, problem, saved, saveProblem }.
  // -> { kind: 'known' | 'missing' | 'editing' | 'you' | 'youMissing', address, first, typed, problem }
  function toLine(list, view) {
    var v = view || {};
    if (list.isNoManager) return { kind: list.email ? 'you' : 'youMissing', address: list.email || '' };
    var first = firstName(list);
    if (!list.email) return { kind: 'missing', address: '', first: first, typed: v.typed || '', problem: v.problem || '' };
    if (v.editing) {
      return { kind: 'editing', address: list.email, first: first, typed: v.typed === undefined ? list.email : v.typed, problem: v.problem || '' };
    }
    return { kind: 'known', address: list.email, first: first };
  }

  var BUTTONS = [
    { action: 'copy-open', label: 'Copy and open email', icon: 'mail', primary: true,
      help: 'Copies the list and opens a new email in your email app. Paste it with Ctrl+V.' },
    { action: 'copy-only', label: 'Copy email', icon: 'copy',
      help: 'Copies the list, to paste into any email.' },
    { action: 'download-draft', label: 'Download draft', icon: 'download',
      help: 'A file Outlook opens as a draft, ready to send.' }
  ];

  function buttons() {
    return BUTTONS.map(function (b) { return Object.assign({}, b); });
  }

  // Said above the buttons when the email has nobody to go to yet.
  function noAddressText(list) {
    if (list.email) return '';
    var start = 'There\'s no address yet, so the email will open without one. ';
    if (list.isNoManager) return start + 'Add your email in Settings, or type it in your email app.';
    return start + 'Type ' + firstName(list) + '\'s email above, or add it in your email app.';
  }

  // What happened after a button. kind: 'copied-open' | 'copied' | 'draft' | 'spreadsheet' | 'report'
  function doneText(kind, list) {
    if (kind === 'copied-open') {
      return list && !list.email ? 'Copied. Paste it into the email that just opened with Ctrl+V, and add the address.'
        : 'Copied. Paste it into the email that just opened with Ctrl+V.';
    }
    if (kind === 'copied') return 'Copied. Paste it into a new email with Ctrl+V.';
    if (kind === 'draft') return 'The draft is downloading. Open it from your downloads in Outlook, look it over, and press Send.';
    if (kind === 'spreadsheet') return 'The spreadsheet is downloading. Open it from your downloads in Excel to see every row.';
    return 'The report is downloading. Open it from your downloads and print it from there.';
  }

  // "Dana Wu - stuck candidates 2026-11-30.eml", safe as a file name.
  function draftFileName(list, asOf) {
    var who = list.isNoManager ? 'No manager' : String(list.manager);
    return (who + ' - stuck candidates ' + asOf).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.eml';
  }

  function spreadsheetFileName(asOf) {
    return 'Stuck candidates ' + asOf + ' (all rows).xlsx';
  }

  // ---------- HTML ----------

  function progressHtml(p) {
    return '<div class="send-progress' + (p.allDone ? ' is-done' : '') + '">' +
      '<div class="send-progress-text">' + (p.allDone ? icon('tickCircle', 18, '#1E6B3A', 2) : '') + esc(p.text) + '</div>' +
      '<div class="progress" role="progressbar" aria-label="Lists sent" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.done + '">' +
      '<span class="progress-fill" style="width: ' + p.percent + '%"></span></div></div>';
  }

  function cardHtml(c) {
    var id = 'sent-' + c.index;
    var tick = c.sent ? 'Sent' : 'Mark as sent';
    return '<div class="list-card' + (c.showing ? ' is-showing' : '') + (c.sent ? ' is-sent' : '') + '" data-action="show-list" data-index="' + c.index + '">' +
      '<div class="list-card-top"><button type="button" class="list-card-name" data-action="show-list" data-index="' + c.index + '"' +
      (c.showing ? ' aria-current="true"' : '') + '>' + esc(c.title) + '</button>' +
      (c.showing ? '<span class="showing-tag">Showing</span>' : '') + '</div>' +
      '<div class="list-card-address' + (c.noEmail ? ' is-missing' : '') + '">' + (c.noEmail ? icon('warning', 16, '#9A3A0B', 2) : '') + esc(c.address) + '</div>' +
      (c.chips.length ? '<div class="chips">' + c.chips.map(function (ch) { return '<span class="chip chip-' + ch.kind + '">' + esc(ch.text) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="sent-tick' + (c.sent ? ' is-sent' : '') + '"><input id="' + id + '" type="checkbox" data-sent="' + c.index + '"' + (c.sent ? ' checked' : '') + '>' +
      '<label for="' + id + '">' + tick + '</label></div></div>';
  }

  // status: { kind: 'good' | 'busy' | 'problem', text, mailto?, where?: 'email' | 'record' }
  function statusHtml(status) {
    if (!status || !status.text) return '';
    if (status.kind === 'good') return '<div class="saved-note" role="status">' + icon('tickCircle', 18, '#1E6B3A', 2) + esc(status.text) + '</div>';
    if (status.kind === 'busy') return '<div class="saved-note busy-note" role="status"><span class="spinner spinner-small" aria-hidden="true"></span>' + esc(status.text) + '</div>';
    return '<div class="field-problem" role="alert">' + esc(status.text) +
      (status.mailto ? ' <a href="' + esc(status.mailto) + '">Open the email</a>' : '') + '</div>';
  }

  function statusFor(status, where) {
    return status && (status.where || 'email') === where ? statusHtml(status) : '';
  }

  function recordHtml(rowsRead, status) {
    return '<section class="record-card" aria-labelledby="record-title"><h2 id="record-title" class="record-title">Keep a record</h2>' +
      '<div class="record-item"><button type="button" class="record-link" data-action="download-spreadsheet">' + icon('download', 18, '#2D5BD7') +
      'Download spreadsheet (all ' + messages.num(rowsRead) + ' rows)</button><div class="record-help">Every row and what happened to it.</div></div>' +
      '<div class="record-item"><button type="button" class="record-link" data-action="print-report">' + icon('print', 18, '#2D5BD7') +
      'Download report to print</button><div class="record-help">The totals and every problem found, as a page to print.</div></div>' +
      '<div id="record-status">' + statusFor(status, 'record') + '</div></section>';
  }

  function emailBox(t) {
    var describedBy = t.problem ? 'to-problem' : 'to-hint';
    var hint = t.kind === 'missing' ? 'No address for ' + t.first + ' yet. Type it here and it is saved for next time.'
      : 'The new address is saved for next time.';
    return '<div class="meta-row meta-row-edit"><label class="meta-label" for="to-email">To</label><div class="to-edit">' +
      '<div class="to-box"><input id="to-email" type="email" class="input" autocomplete="off" placeholder="' + esc('Type ' + t.first + '\'s email') + '"' +
      ' value="' + esc(t.typed) + '" aria-describedby="' + describedBy + '"' + (t.problem ? ' aria-invalid="true"' : '') + '>' +
      '<button type="button" class="btn btn-strong btn-small" data-action="to-save">Save</button>' +
      (t.kind === 'editing' ? '<button type="button" class="btn btn-quiet btn-small" data-action="to-cancel">Cancel</button>' : '') + '</div>' +
      (t.problem ? '<div class="field-problem" id="to-problem" role="alert">' + esc(t.problem) + '</div>' : '<div class="field-hint" id="to-hint">' + esc(hint) + '</div>') +
      '</div></div>';
  }

  function toLineHtml(t) {
    if (t.kind === 'missing' || t.kind === 'editing') return emailBox(t);
    var value;
    if (t.kind === 'known') {
      value = esc(t.address) + '<button type="button" class="link meta-link" data-action="to-change">Change<span class="visually-hidden"> ' + esc(t.first) + '\'s email</span></button>';
    } else if (t.kind === 'you') {
      value = esc(t.address) + ' <span class="muted">(you)</span><button type="button" class="link meta-link" data-action="go" data-screen="settings">Change in Settings</button>';
    } else {
      value = '<span class="is-missing">Your email isn\'t set yet.</span><button type="button" class="link meta-link" data-action="go" data-screen="settings">Add it in Settings</button>';
    }
    return '<div class="meta-row"><span class="meta-label">To</span><span class="meta-value">' + value + '</span></div>';
  }

  // After saving the To box: where it was saved, then the backup tip once.
  function afterSaveHtml(view, backupTip) {
    var v = view || {};
    var line = v.saveProblem ? '<div class="field-problem" role="alert">' + esc(v.saveProblem) + '</div>' : (v.saved ? layout.savedLine() : '');
    var tip = backupTip ? notice('info', esc(messages.ui.backupSuggested()) +
      '<div class="button-row tip-buttons"><button type="button" class="btn btn-small" data-action="backup-download">' + icon('download', 18, '#3D4350') + 'Download a backup</button>' +
      '<button type="button" class="btn btn-quiet btn-small" data-action="backup-tip-close">Not now</button></div>', 'status') : '';
    return line || tip ? '<div class="after-save">' + line + tip + '</div>' : '';
  }

  function buttonsHtml(list) {
    var warning = noAddressText(list);
    return (warning ? notice('warn', esc(warning)) : '') +
      '<div class="send-options">' + buttons().map(function (b) {
        var helpId = 'help-' + b.action;
        return '<div class="send-option"><button type="button" class="btn' + (b.primary ? ' btn-primary' : '') + '" data-action="' + b.action + '" aria-describedby="' + helpId + '">' +
          icon(b.icon, 18, b.primary ? '#FFFFFF' : '#3D4350') + esc(b.label) + '</button>' +
          '<p class="send-help" id="' + helpId + '">' + esc(b.help) + '</p></div>';
      }).join('') + '</div>';
  }

  function emailHtml(list, email, s) {
    var who = list.isNoManager ? 'No manager' : list.manager;
    return '<section aria-label="' + esc('Email to ' + who) + '" class="email-panel" id="email-panel" tabindex="-1">' +
      '<div class="email-head">' +
      toLineHtml(toLine(list, s.toView)) + afterSaveHtml(s.toView, s.backupTip) +
      '<div class="meta-row"><span class="meta-label">Subject</span><strong class="meta-value ink">' + esc(email.subject) + '</strong></div>' +
      buttonsHtml(list) +
      '<div id="send-status">' + statusFor(s.status, 'email') + '</div></div>' +
      '<div class="email-frame"><div class="email-frame-label">Preview</div>' +
      '<div class="email-body" id="email-body">' + email.html + '</div></div></section>';
  }

  function lockedHtml() {
    return '<section class="card card-warn locked" role="alert"><div class="locked-head"><div class="locked-icon">' + icon('lock', 22, '#9A3A0B', 1.9) + '</div>' +
      '<div><h2 class="locked-title">Sending is locked</h2><p>' + esc(messages.ui.sendLocked()) + '</p>' +
      '<p>You can still download the spreadsheet under Keep a record to see every row. Please send the file to whoever set up this tool.</p></div></div>' +
      '<div class="button-row"><button type="button" class="btn" data-action="go" data-screen="check">' + icon('back', 18, '#3D4350') + 'Back to the check</button></div></section>';
  }

  function headHtml(r, dates, asOfIsToday) {
    return '<div class="send-intro"><h1>Send each manager their list</h1>' +
      '<p class="lead">Nothing is sent for you. Open each email, look it over, and press send in your own email app.</p>' +
      '<p class="send-date">' + icon('calendar', 18, '#3D4350') + 'Days counted up to <strong>' + esc(dates.formatLong(r.asOf)) + '</strong></p>' + oldFileHtml(r, asOfIsToday) + '</div>';
  }

  // A file that looks old is said again here, because the day counts go out in every email,
  // unless she has already picked the date herself.
  function oldFileHtml(r, asOfIsToday) {
    var old = (r.notes || []).filter(function (n) { return n.kind === 'oldFile'; })[0];
    if (!old || !asOfIsToday) return '';
    return htmlLib.uiHtml.notice('warn', '<strong>' + esc(old.headline) + '</strong> ' + esc(old.text) +
      ' <button type="button" class="link" data-action="go" data-screen="check">Change the date on the Check screen</button>', 'status');
  }

  // s: { result, settings, dates, asOfIsToday, sent, showing, email (built for the showing list), status, toView, backupTip }
  function sendScreen(s) {
    var r = s.result;
    if (!r.totals.balanced) {
      return '<main class="page">' + headHtml(r, s.dates, s.asOfIsToday) + '<div class="send-layout"><aside class="send-side">' + recordHtml(r.rowsRead, s.status) + '</aside>' +
        '<div class="send-main">' + lockedHtml() + '</div></div></main>';
    }
    var list = cards(r, s.settings, s.sent, s.showing);
    var skipped = skippedText(r, s.settings);
    var main = s.email
      ? emailHtml(r.lists[s.showing], s.email, s)
      : htmlLib.uiHtml.emptyState('No emails this week', 'Nobody has anything to report, so there are no emails to send.');
    return '<main class="page">' + headHtml(r, s.dates, s.asOfIsToday) + '<div class="send-layout"><aside class="send-side" aria-label="Lists to send">' +
      (list.length ? progressHtml(progress(list)) : '') +
      list.map(cardHtml).join('') + (skipped ? '<div class="send-skipped">' + esc(skipped) + '</div>' : '') +
      recordHtml(r.rowsRead, s.status) + '</aside><div class="send-main">' + main + '</div></div></main>';
  }

  return {
    sendView: {
      cards: cards, chips: chips, inEmail: inEmail, progress: progress, skippedText: skippedText, firstShowing: firstShowing, findList: findList, unsentCount: unsentCount,
      toLine: toLine, buttons: buttons, noAddressText: noAddressText, doneText: doneText, statusHtml: statusHtml,
      draftFileName: draftFileName, spreadsheetFileName: spreadsheetFileName, sendScreen: sendScreen
    }
  };
});
