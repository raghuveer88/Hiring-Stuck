// Wording only the page itself needs: saving settings, backups, copying.
// It becomes messages.ui: in Node through src/messages.js, on the page by
// adding itself after src/messages.js has loaded (index.html order).
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; ns.messages = ns.messages || {}; ns.messages.ui = api.ui; }
})(this, function () {
  'use strict';

  // Where earlier sends came from, for Check: "for this date, from another file", "from this
  // same file, with days counted up to Fri 18 Dec 2026 and Sat 19 Dec 2026", or "from another file or date".
  function earlierFrom(where, joinAnd) {
    if (where.kind === 'otherDate') return 'from this same file, with days counted up to ' + joinAnd(where.days);
    if (where.kind === 'both') return 'from another file or date';
    return 'for this date, from ' + (where.files > 1 ? 'other files' : 'another file');
  }

  var ui = {
    storageUnavailable: function () {
      return 'Settings can\'t be saved on this computer, because the browser is blocking it. ' +
        'Your changes work for now, but will be gone when you close the page. Use "Download a backup" to keep them.';
    },
    storageFailed: function () {
      return 'Your settings couldn\'t be saved just now. Please try again, or use "Download a backup" to keep them.';
    },
    storageUnreadable: function () {
      return 'Your saved settings couldn\'t be read, so the standard settings are being used for now. ' +
        'If you have a backup, load it in Settings. Otherwise, set your changes again and save them.';
    },
    emailLooksWrong: function (text) {
      return '"' + text + '" doesn\'t look like an email address. Check it and try again.';
    },
    backupUnreadable: function (fileName) {
      return '"' + fileName + '" isn\'t a settings backup from this tool, so nothing was changed. ' +
        'Choose the file you saved with "Download a backup".';
    },
    // A backup whose settings would be refused on Save: nothing is loaded, and every problem is named.
    backupHasProblems: function (fileName, problems) {
      return 'Nothing was loaded from "' + fileName + '". ' + (problems.length === 1 ? 'It has a problem: ' : 'It has these problems: ') +
        problems.join(' ') + ' Your settings are as they were.';
    },
    backupReplaceQuestion: function (fileName) {
      return 'Use the settings in "' + fileName + '"? What the file holds replaces what you have now. ' +
        'Download a backup first if you might want your current settings again.';
    },
    settingsProblems: function () {
      return 'These settings weren\'t saved yet. Please fix:';
    },
    copyBlocked: function () {
      return 'The browser didn\'t let the tool copy the email. It is selected for you: press Ctrl+C to copy it, then paste it into your email.';
    },
    sendLocked: function () {
      return 'Sending is locked because the totals don\'t add up. Nothing goes out while a candidate might be missing.';
    },
    spreadsheetMissing: function () {
      return 'The spreadsheet couldn\'t be made, because part of the tool is missing (vendor/xlsx.full.min.js). The emails still work. Please tell whoever set up this tool.';
    },
    spreadsheetMaking: function () {
      return 'Making the spreadsheet. A big file can take a few seconds.';
    },
    spreadsheetFailed: function (rows) {
      return 'The spreadsheet couldn\'t be made: ' + rows.toLocaleString('en-US') + ' rows is more than it can hold. ' +
        'The emails and the printed report still work.';
    },
    // Shown beside every save, and behind the "How saving works" link.
    savedHere: function () {
      return 'Saved in this browser on this computer.';
    },
    backupDownloading: function () {
      return 'The backup is downloading. Keep it somewhere safe, such as your Documents folder. To use it later, choose "Load from a file".';
    },
    savingExplained: function () {
      return [
        'Your changes stay saved after you close the page or the browser.',
        'They are lost if you clear your browsing history, use a private window, or switch to another browser or computer.',
        'To be safe, keep a backup: in Settings, choose "Download a backup".'
      ];
    },
    backupSuggested: function () {
      return 'Tip: download a backup of your settings, so you can get them back if this browser is ever cleared.';
    },
    // The Upload screen's choice, the same setting as Date order in Advanced (DEFINITION decision 12).
    dateOrderChoice: function () {
      return {
        legend: 'Dates in my file are written',
        monthFirst: 'Month first', monthFirstExample: '11/25/2026',
        dayFirst: 'Day first', dayFirstExample: '25/11/2026',
        hint: 'The tool remembers your choice.'
      };
    },
    // hint: { order, example, count }: the file plainly writes dates the other way. She decides.
    dateOrderAsk: function (hint) {
      var way = hint.order === 'dayFirst' ? 'day first' : 'month first';
      var now = hint.order === 'dayFirst' ? 'month first' : 'day first';
      var n = hint.count;
      return {
        headline: 'This file seems to write dates ' + way + ', for example ' + hint.example + '.',
        text: 'Right now they are read ' + now + ', so ' + (n ? n.toLocaleString('en-US') + (n === 1 ? ' date is' : ' dates are') +
          ' under "Needs a check" and other' : 'some') + ' days may be counted wrong. Read the dates ' + way + '?',
        button: 'Read dates ' + way
      };
    },
    // A date she picked more than a year after the file's latest status change.
    dateFarAway: function (asOfLabel, newestLabel, days) {
      return {
        headline: 'Is ' + asOfLabel + ' the date you meant?',
        text: 'It is ' + days.toLocaleString('en-US') + ' days after the latest status change in the file, ' + newestLabel + ', so nearly everyone looks stuck.'
      };
    },
    emptyDate: function () {
      return 'The date box was empty. Pick a date, or press Cancel to keep the date you had.';
    },
    // Two files dropped at once.
    oneFileAtATime: function (fileName) {
      return 'Drop one file at a time. Only ' + fileName + ' was read.';
    },
    dateOrderSwitched: function (order) {
      return 'Dates are now read ' + (order === 'dayFirst' ? 'day first' : 'month first') + '. You can change this on the Upload screen.';
    },

    // ---------- the sending record (revision 2) ----------

    // when: '10:42' (sameDay) or 'Mon 30 Nov, 10:42'.
    sentLabel: function (when, sameDay) {
      return when ? 'Sent ' + (sameDay ? 'at ' : '') + when : 'Sent';
    },
    markSentHelp: function () {
      return 'Tick it once you\'ve pressed Send in your email app. It\'s the same tick as on the card.';
    },
    markedSentHelp: function () {
      return 'Kept in this browser, so it\'s still here if you close the page and drop the same file again.';
    },
    // When this browser can't save the ticks (R2-6), so the line under the tick never promises it.
    markedNotKeptHelp: function () {
      return 'This browser can\'t save, so this tick is lost when you close the page. Download the report before you close it.';
    },
    // changed: "3 new candidates, 2 no longer on it" (src/send-record.js changesText). On the card.
    listChangedCard: function (changed) {
      return 'Changed since it was sent: ' + changed + '.';
    },
    // By the buttons, for a list ticked for this file and date. oldTo: the address it went to, when that changed.
    listChangedPanel: function (changed, oldTo) {
      return 'The list has changed since it was sent: ' + changed + '.' + (oldTo ? ' It went to ' + oldTo + '.' : '') +
        ' To send it as it is now, send the email again, then press "' + ui.markAgainLink() + '".';
    },
    // By the buttons, for a list sent from an earlier file: ticking it here marks the list as it is now.
    listChangedSince: function (changed) {
      return 'Since then, the list has changed: ' + changed + '.';
    },
    markAgainLink: function () {
      return 'Mark the list as it is now as sent';
    },
    // Asked before a tick is taken off (R2-5).
    // Save on the set-up card with nothing typed (R2-16).
    setupEmpty: function () { return 'Type your details first, or press Skip for now.'; },
    untickQuestion: function (name, isNoManager) {
      return 'Untick ' + (isNoManager ? 'your own list (No manager)' : name + '\'s list') + '? The record will say it wasn\'t sent. ' +
        'Do this only if the email didn\'t go out.';
    },
    allSentKeepRecord: function () {
      return 'Download the spreadsheet or the report now to keep a record of what went out.';
    },
    // A list not ticked for this file, but sent from an earlier one: on its card, and by the buttons.
    earlierCard: function (when, sameDay, sameFile) {
      return 'Already sent ' + (sameDay ? 'at ' : '') + when + (sameFile ? ', with another date.' : ', from another file.');
    },
    earlierPanelHelp: function (when, sameDay, where) {
      return 'Already sent ' + (sameDay ? 'at ' : '') + when + ', ' + where + '. Tick it only if you send it again.';
    },
    // earlier: [{ fileName, sameFile, asOfText, sent: ['Dana Wu (10:42)', ...] }], each another file counted
    // up to the same date or this same file counted up to another date. where: sendLog.earlierKind.
    // backText: the one other date to go back to, given only while nothing is ticked for this date.
    earlierSent: function (earlier, joinAnd, where, backText) {
      var w = where || { kind: 'otherFile', files: 1, days: [] };
      var names = 0;
      var parts = earlier.map(function (e) {
        names += e.sent.length;
        var from = !e.sameFile ? 'From "' + e.fileName + '"'
          : (w.kind === 'otherDate' ? 'With' : 'From this same file, with') + ' days counted up to ' + e.asOfText + ',';
        return from + ' you marked ' + joinAnd(e.sent) + ' as sent.';
      });
      var one = names === 1;
      var headline = w.kind === 'otherDate' ? (one ? 'A list was already sent from this file, with another date.' : 'Some lists were already sent from this file, with ' + (w.days.length > 1 ? 'other dates.' : 'another date.'))
        : w.kind === 'both' ? (one ? 'A list was already marked as sent.' : 'Some lists were already marked as sent.')
        : (one ? 'A list was already sent for this date, from another file.' : 'Some lists were already sent for this date, from ' + (w.files > 1 ? 'other files.' : 'another file.'));
      var next = backText ? ' To carry on with those ticks, change the date to ' + backText + '.' : ' Tick ' + (one ? 'it' : 'a list') + ' here only if you send it again.';
      return { headline: headline, text: parts.join(' ') + ' Check your sent emails before sending ' + (one ? 'it' : 'them') + ' again.' + next };
    },
    // The note in Check's bottom bar.
    checkBarNote: function (anySent) {
      return anySent ? 'Next you\'ll see each manager\'s email, and which lists were already marked as sent.'
        : 'Nothing is sent yet. Next you\'ll see each manager\'s email and send it yourself.';
    },
    // On Check: done of total lists marked as sent for this file and date, and n more not ticked
    // for it but sent from an earlier file or date. where: sendLog.earlierKind, its days as text.
    // changed: how many of the lists sent (for this file and date, or from another file) have changed since (R2-1).
    sentSoFar: function (done, total, n, where, joinAnd, changed) {
      if (!done && !n) return '';
      var from = n ? earlierFrom(where, joinAnd) : '';
      var since = changed ? ' ' + (changed === 1 ? '1 list has' : changed + ' lists have') + ' changed since ' + (changed === 1 ? 'it was' : 'they were') +
        ' sent: the Send screen shows how.' : '';
      if (!done) {
        var lists = n === total ? (total === 1 ? 'The list was' : 'All ' + total + ' lists were') : n + ' of ' + total + ' lists ' + (n === 1 ? 'was' : 'were');
        var back = where.kind === 'otherDate' && where.days.length === 1;
        return lists + ' already marked as sent ' + from + '.' + (back ? ' To carry on with those ticks, press Change date above and pick ' + where.days[0] + '.'
          : ' The Send screen shows which, and when, so nobody gets theirs twice.') + since;
      }
      var mine = 'You\'ve already marked ' + (done === total ? (total === 1 ? 'the list' : 'all ' + total + ' lists') : done + ' of ' + total + ' lists') + ' as sent for this file and date.';
      var more = n ? ' ' + (n === 1 ? '1 more was' : n + ' more were') + ' already marked as sent ' + from + '.' : '';
      return mine + more + since + (done + (n || 0) < total ? ' The Send screen shows who\'s left.' : '');
    },
    sendLogNotSaved: function () {
      return 'This browser can\'t save the Sent ticks, so they\'ll be gone if you close the page. ' +
        'Before you close it, download the report or the spreadsheet to keep a record of what went out.';
    },
    sendLogUnreadable: function () {
      return 'The record of lists already sent couldn\'t be read, so the ticks start empty. Check your sent emails before sending a list again.';
    }
  };

  return { ui: ui };
});
