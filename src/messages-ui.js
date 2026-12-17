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
    }
  };

  return { ui: ui };
});
