// The Send screen: one card per manager with counts and a "Sent" tick, the
// email preview with its three buttons, and Keep a record. Pure functions.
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

  function hasSomething(list) {
    return list.counts.stuck + list.counts.comingUp + list.counts.needsCheck > 0;
  }

  // The lists that get an email: all of them, or only those with something in them (email.skipEmpty).
  function sendable(result, settings) {
    return result.lists
      .map(function (list, index) { return { list: list, index: index }; })
      .filter(function (x) { return !settings.email.skipEmpty || hasSomething(x.list); });
  }

  function chips(counts) {
    var out = [];
    if (counts.stuck) out.push({ kind: 'stuck', text: counts.stuck + ' stuck' });
    if (counts.comingUp) out.push({ kind: 'coming', text: counts.comingUp + ' coming up' });
    if (counts.needsCheck) out.push({ kind: 'check', text: counts.needsCheck + (counts.needsCheck === 1 ? ' needs a check' : ' need a check') });
    return out;
  }

  // sent: { listIndex: true }, showing: a list index
  function cards(result, settings, sent, showing) {
    return sendable(result, settings).map(function (x) {
      var l = x.list;
      return {
        index: x.index,
        title: l.isNoManager ? 'No manager' : l.manager,
        address: l.isNoManager ? 'To you: ' + l.email : (l.email || messages.ui.noEmailYet()),
        noEmail: !l.email,
        chips: chips(l.counts),
        sent: !!(sent && sent[x.index]),
        showing: x.index === showing
      };
    });
  }

  function sentText(cardList) {
    var done = cardList.filter(function (c) { return c.sent; }).length;
    return { done: done, total: cardList.length };
  }

  // Lists left out because there is nothing in them.
  function skippedText(result, settings) {
    var skipped = result.lists.length - sendable(result, settings).length;
    if (!skipped) return '';
    return skipped === 1 ? '1 manager has nothing to report, so there is no email for them.'
      : skipped + ' managers have nothing to report, so there are no emails for them.';
  }

  function firstShowing(result, settings, wanted) {
    var all = sendable(result, settings);
    if (all.some(function (x) { return x.index === wanted; })) return wanted;
    return all.length ? all[0].index : -1;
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

  function cardHtml(c) {
    var id = 'sent-' + c.index;
    return '<div class="list-card' + (c.showing ? ' is-showing' : '') + '" data-action="show-list" data-index="' + c.index + '">' +
      '<div class="list-card-top"><button type="button" class="list-card-name" data-action="show-list" data-index="' + c.index + '"' +
      (c.showing ? ' aria-current="true"' : '') + '>' + esc(c.title) + '</button>' +
      (c.showing ? '<span class="showing-tag">Showing</span>' : '') + '</div>' +
      '<div class="list-card-address' + (c.noEmail ? ' is-missing' : '') + '">' + esc(c.address) + '</div>' +
      '<div class="chips">' + c.chips.map(function (ch) { return '<span class="chip chip-' + ch.kind + '">' + esc(ch.text) + '</span>'; }).join('') + '</div>' +
      '<div class="sent-tick"><input id="' + id + '" type="checkbox" data-sent="' + c.index + '"' + (c.sent ? ' checked' : '') + '>' +
      '<label for="' + id + '">Sent</label></div></div>';
  }

  function recordHtml(rowsRead) {
    return '<div class="record-card"><div class="record-title">Keep a record</div>' +
      '<button type="button" class="record-link" data-action="download-spreadsheet">' + icon('download', 18, '#2D5BD7') + 'Download spreadsheet (all ' + rowsRead + ' rows)</button>' +
      '<button type="button" class="record-link" data-action="print-report">' + icon('print', 18, '#2D5BD7') + 'Print report</button></div>';
  }

  // status: { kind: 'good' | 'problem', text, mailto? }
  function statusHtml(status) {
    if (!status || !status.text) return '';
    if (status.kind === 'good') return '<div class="saved-note" role="status">' + icon('tickCircle', 18, '#1E6B3A', 2) + esc(status.text) + '</div>';
    return '<div class="field-problem" role="alert">' + esc(status.text) +
      (status.mailto ? ' <a href="' + esc(status.mailto) + '">Open the email</a>' : '') + '</div>';
  }

  function emailHtml(list, email, status) {
    var who = list.isNoManager ? 'No manager' : list.manager;
    var to = email.to ? esc(email.to) : '<span class="is-missing">' + esc(messages.ui.noEmailYet()) + '</span>';
    return '<section aria-label="Email to ' + esc(who) + '" class="email-panel">' +
      '<div class="email-head"><div class="email-meta"><div><span class="muted">To</span> ' + to + '</div>' +
      '<div><span class="muted">Subject</span> <strong class="ink">' + esc(email.subject) + '</strong></div></div>' +
      '<div class="button-row-10">' +
      '<button type="button" class="btn btn-primary btn-send" data-action="copy-open">' + icon('mail', 18, '#FFFFFF') + 'Copy and open email</button>' +
      '<button type="button" class="btn btn-send-quiet" data-action="copy-only">' + icon('copy', 18, '#3F4552') + 'Copy email</button>' +
      '<button type="button" class="btn btn-send-quiet" data-action="download-draft">' + icon('download', 18, '#3F4552') + 'Download draft</button>' +
      '</div>' + statusHtml(status) + '</div>' +
      '<div class="email-body" id="email-body">' + email.html + '</div></section>';
  }

  function lockedHtml() {
    return '<section class="card card-warn locked" role="alert"><div class="problem-head"><div class="problem-icon">' + icon('lock', 22, '#9A3A0B', 1.9) + '</div>' +
      '<div><div class="problem-title">Sending is locked</div><div class="ink2 mt-4">' + esc(messages.ui.sendLocked()) + '</div></div></div>' +
      '<div class="button-row"><button type="button" class="btn" data-action="go" data-screen="check">Back to the check</button></div></section>';
  }

  // s: { result, settings, dates, sent, showing, email (built for the showing list), status }
  function sendScreen(s) {
    var r = s.result;
    var head = '<h1 class="h1-tight">Send each manager their list</h1>' +
      '<p class="lead lead-24">Nothing is sent for you. Open each email, look it over, and press send in your own email app.</p>';
    if (!r.totals.balanced) {
      return '<main class="page">' + head + '<div class="send-layout"><aside class="send-side">' + recordHtml(r.rowsRead) + '</aside>' +
        '<div class="send-main">' + lockedHtml() + '</div></div></main>';
    }
    var list = cards(r, s.settings, s.sent, s.showing);
    var count = sentText(list);
    var skipped = skippedText(r, s.settings);
    var main = s.email
      ? emailHtml(r.lists[s.showing], s.email, s.status)
      : '<section class="email-panel email-empty muted">Nobody has anything to report this week, so there are no emails to send.</section>';
    return '<main class="page">' + head + '<div class="send-layout"><aside class="send-side">' +
      '<div class="send-count"><span><strong>' + count.done + ' of ' + count.total + '</strong> sent</span><span>' + esc(s.dates.formatLong(r.asOf)) + '</span></div>' +
      list.map(cardHtml).join('') + (skipped ? '<div class="muted small">' + esc(skipped) + '</div>' : '') +
      recordHtml(r.rowsRead) + '</aside><div class="send-main">' + main + '</div></div></main>';
  }

  return {
    sendView: {
      cards: cards, chips: chips, sentText: sentText, skippedText: skippedText, firstShowing: firstShowing,
      draftFileName: draftFileName, spreadsheetFileName: spreadsheetFileName, sendScreen: sendScreen
    }
  };
});
