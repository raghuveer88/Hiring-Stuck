// The sending record on the Send screen: the Sent ticks (on the card and beside the
// buttons), lists already sent from an earlier file or date, and how a list has
// changed since it went out (QA round 2, R2-1). Pure functions: data in, HTML out.
// ui/send.js puts them on the screen. See PLAN.md sections 10 and 11.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('../src/messages.js'), require('../src/send-log.js'),
      require('../src/send-record.js'), require('../src/dates.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, messagesLib, sendLogLib, recordLib, dates) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var notice = htmlLib.uiHtml.notice;
  var messages = messagesLib.messages;
  var sendLog = sendLogLib.sendLog;
  var record = recordLib.sendRecord;

  // "Sent at 10:42" on the day itself, "Sent Mon 30 Nov, 10:42" on another day.
  function sentLabel(entry, today) {
    if (!entry.at) return messages.ui.sentLabel('', false);
    var sameDay = entry.at.slice(0, 10) === today;
    return messages.ui.sentLabel(today ? dates.formatSentAt(entry.at, today) : dates.formatStamp(entry.at), sameDay);
  }

  // A list sent from an earlier file or date: short on the card, with where by the buttons.
  function earlierText(e, today, onPanel) {
    var sameDay = e.at.slice(0, 10) === today;
    var when = today ? dates.formatSentAt(e.at, today) : dates.formatStamp(e.at);
    return onPanel ? messages.ui.earlierPanelHelp(when, sameDay, sendLog.earlierWhere(e)) : messages.ui.earlierCard(when, sameDay, e.sameFile);
  }

  // c: a card from sendView.cards: { index, entry, earlier, changes, sent }.
  function cardRecordHtml(c, today) {
    var id = 'sent-' + c.index;
    var changed = (c.entry || c.earlier) && c.changes ? messages.ui.listChangedCard(record.changesText(c.changes)) : '';
    return (c.earlier ? '<div class="list-card-earlier">' + esc(earlierText(c.earlier, today, false)) + '</div>' : '') +
      (changed ? '<div class="list-card-earlier">' + esc(changed) + '</div>' : '') +
      '<div class="sent-tick' + (c.sent ? ' is-sent' : '') + '"><input id="' + id + '" type="checkbox" data-sent="' + c.index + '"' + (c.sent ? ' checked' : '') + '>' +
      '<label for="' + id + '">' + (c.entry ? sentLabel(c.entry, today) : 'Mark as sent') + '</label></div>';
  }

  // The help under the tick by the buttons. kept: false when this browser can't save the ticks (R2-6).
  function panelHelp(entry, earlier, changes, today, kept) {
    if (entry) {
      var help = kept === false ? messages.ui.markedNotKeptHelp() : messages.ui.markedSentHelp();
      return changes ? messages.ui.listChangedPanel(record.changesText(changes), changes.toChanged ? entry.to : '') + ' ' + help : help;
    }
    if (!earlier) return messages.ui.markSentHelp();
    var text = earlierText(earlier, today, true);
    return changes ? text + ' ' + messages.ui.listChangedSince(record.changesText(changes)) : text;
  }

  // The second Sent tick, beside the buttons, in step with the one on the card. A list ticked
  // for this file and date that has changed since gets a link to mark it as it is now.
  function markSentHtml(list, index, entry, today, earlier, changes, kept) {
    var label = entry ? sentLabel(entry, today) + (entry.to ? ' to ' + entry.to : '') : 'Mark as sent';
    var again = entry && changes ? '<button type="button" class="link" data-action="sent-again" data-index="' + index + '">' +
      esc(messages.ui.markAgainLink()) + '</button>' : '';
    return '<div class="panel-sent' + (entry ? ' is-sent' : '') + '"><div class="sent-tick' + (entry ? ' is-sent' : '') + '">' +
      '<input id="sent-panel" type="checkbox" data-sent="' + index + '" aria-describedby="sent-panel-help"' + (entry ? ' checked' : '') + '>' +
      '<label for="sent-panel">' + esc(label) + '</label></div>' +
      '<p class="send-help" id="sent-panel-help">' + esc(panelHelp(entry, earlier, changes, today, kept)) + '</p>' + again + '</div>';
  }

  // Lists already marked as sent from another file counted up to the same date, or
  // from this same file counted up to another date.
  // Only lists not ticked for this date: once she has sent one again, it needs no warning.
  function earlierSentHtml(earlier, today, sent) {
    var left = sendLog.earlierLeft(earlier, sent);
    if (!left.length) return '';
    var items = left.map(function (e) {
      return { fileName: e.fileName, sameFile: e.sameFile, asOfText: dates.formatLong(e.asOf),
        sent: e.sent.map(function (x) { return x.name + ' (' + (today ? dates.formatSentAt(x.at, today) : dates.formatStamp(x.at)) + ')'; }) };
    });
    var k = sendLog.earlierKind(left);
    var back = k.asOf && !Object.keys(sent || {}).length;
    var w = messages.ui.earlierSent(items, messages.joinAnd, k, back ? dates.formatLong(k.asOf) : '');
    return notice('warn', '<strong>' + esc(w.headline) + '</strong> ' + esc(w.text) +
      (back ? ' <button type="button" class="link" data-action="go" data-screen="check">Change the date on the Check screen</button>' : ''), 'status');
  }

  return {
    sendRecordView: {
      sentLabel: sentLabel, earlierText: earlierText, cardRecordHtml: cardRecordHtml, panelHelp: panelHelp,
      markSentHtml: markSentHtml, earlierSentHtml: earlierSentHtml
    }
  };
});
