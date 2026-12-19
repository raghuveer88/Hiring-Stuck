// The date notices at the top of the Check screen: how the file writes its dates
// (DEFINITION decision 12), and the date picker or the old-file warning.
// Pure functions: the Check screen's view (c) in, HTML out.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('../src/messages.js'), require('./upload.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, messagesLib, uploadLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var notice = htmlLib.uiHtml.notice;
  var messages = messagesLib.messages;
  var uploadView = uploadLib.uploadView;

  function wayText(order) { return order === 'dayFirst' ? 'day first' : 'month first'; }

  function switchButton(order) {
    return '<button type="button" class="btn btn-small" data-action="date-order-switch" data-order="' + esc(order) + '">' +
      icon('calendar', 16, 'currentColor', 2) + esc('Read dates ' + wayText(order)) + '</button>';
  }

  function warning(worded, buttons) {
    return notice('warn', '<strong>' + esc(worded.headline) + '</strong> ' + esc(worded.text) +
      (buttons ? '<div class="notice-actions">' + buttons + '</div>' : ''), 'status');
  }

  // The file plainly writes dates the other way: she is asked, and nothing
  // changes until she presses the button. A file that writes them both ways
  // gets a warning with no button, since neither order is right. Either comes
  // before the old-file warning, whose dates are wrong until the order is right.
  function dateOrderHtml(c) {
    var v = c.view || {};
    var hint = c.result.dateOrderHint;
    if (v.dateOrderProblem) return notice('problem', esc(v.dateOrderProblem), 'alert');
    if (hint) return warning(messages.ui.dateOrderAsk(hint), switchButton(hint.order));
    if (c.result.mixedDates) return warning(messages.note.mixedDates(c.result.mixedDates), '');
    return v.dateOrderSwitched ? '<div id="date-order-note" tabindex="-1">' + notice('good', esc(messages.ui.dateOrderSwitched(v.dateOrderSwitched)), 'status') + '</div>' : '';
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
      return warning(messages.ui.dateFarAway(c.dates.formatLong(c.result.asOf), c.dates.formatLong(c.result.newestDate), farDays), changeDateButton());
    }
    // Once she has picked a date herself, the warning has done its job.
    if (!old || picked) return '';
    // Every date also reads the other way, and then the file isn't as old: she can switch.
    var other = c.result.otherOrderNewest;
    return warning(old, changeDateButton() + (other ? switchButton(other.order) : ''));
  }

  function changeDateButton() {
    return '<button type="button" class="btn btn-small" data-action="date-edit">' + icon('calendar', 16, 'currentColor', 2) + 'Change date</button>';
  }

  return { uiCheckDates: { dateOrderHtml: dateOrderHtml, dateHtml: dateHtml } };
});
