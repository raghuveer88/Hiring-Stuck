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
    }
  };

  return { ui: ui };
});
