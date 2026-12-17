// The Upload screen and the "This file can't be used yet" screen.
// The page header is in ui/layout.js. Pure functions: data in, HTML out.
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


  // "Counting days up to Wed 16 Dec 2026 (today)", or a date box while she changes it.
  function dateLine(d) {
    if (d.editing) {
      return '<div class="date-line"><label class="date-edit">' + icon('calendar', 20, '#3F4552') +
        '<span>Count days up to</span><input type="date" id="as-of-input" value="' + esc(d.asOf) + '" required></label>' +
        '<span class="date-actions"><button type="button" class="btn btn-quiet btn-small" data-action="date-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary btn-small" data-action="date-use">Use this date</button></span></div>';
    }
    return '<div class="date-line"><div class="date-text">' + icon('calendar', 20, '#3F4552') +
      '<span>Counting days up to <strong>' + esc(d.asOfLabel) + '</strong> <span class="muted">' + (d.isToday ? '(today)' : '(you changed the date)') + '</span></span></div>' +
      '<button type="button" class="link" data-action="date-edit">Change date</button></div>';
  }

  // u: { asOf, asOfLabel, isToday, editing, busyText }
  function uploadScreen(u) {
    var zone = u.busyText
      ? '<div class="dropzone dropzone-busy" role="status" aria-live="polite"><div class="dropzone-title">' + esc(u.busyText) + '</div>' +
        '<div class="muted">This can take a few seconds for a big file.</div></div>'
      : '<div class="dropzone" data-dropzone>' + icon('upload', 40, '#2D5BD7', 1.6) +
        '<div class="dropzone-title">Drop this week\'s Discovered export here</div><div class="muted">CSV or Excel file</div>' +
        '<button type="button" class="btn btn-primary dropzone-button" data-action="choose-file">Choose a file</button>' +
        '<input type="file" id="file-input" class="visually-hidden" tabindex="-1" accept=".csv,.xlsx,.xls,text/csv"></div>';
    return '<main class="page page-narrow">' +
      '<h1>Find this week\'s stuck candidates</h1>' +
      '<p class="lead">Drop the export from Discovered. You\'ll see the results and fix anything flagged before any email goes out.</p>' +
      settingsNotice(u.settingsProblem) +
      '<section aria-label="Upload" class="card card-roomy stack-20">' + zone + dateLine(u) +
      '<div class="privacy">' + icon('lock', 18, '#5B6170') + 'Your file is read on this computer. Nothing is uploaded.</div></section>' +
      '<div class="how-grid">' +
      howStep('1. Upload', 'Drop the export. The tool reads every row.') +
      howStep('2. Check', 'See the totals and fix anything flagged.') +
      howStep('3. Send', 'Copy each manager\'s list into an email and send it.') +
      '</div></main>';
  }

  // Saved settings that are blocked or damaged: she must see it before she relies on them.
  function settingsNotice(text) {
    return text ? '<div class="save-problems notice-gap" role="alert">' + esc(text) + '</div>' : '';
  }

  function howStep(title, text) {
    return '<div class="how-step"><div class="how-title">' + title + '</div><div class="muted small">' + text + '</div></div>';
  }

  function infoBox(title, items) {
    return '<div class="info-box"><div class="info-title">' + esc(title) + '</div><div class="small">' + esc(items.join(', ')) + '</div></div>';
  }

  // e: { fatal: { problem, detail, whatToDo[], columnsFound?, namesLookedFor? }, fileName, unexpected }
  function errorScreen(e) {
    var f = e.fatal;
    var boxes = f.columnsFound
      ? '<div class="two-col">' + infoBox('Columns found in ' + e.fileName, f.columnsFound) + infoBox('Names the tool looked for', f.namesLookedFor || []) + '</div>'
      : '';
    var steps = (f.whatToDo || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var alsoStops = e.unexpected ? '' :
      '<div class="note-box"><div class="info-title-lg">The tool also stops, with its own message, when</div>' +
      '<div class="ink2 small">the file is not CSV or Excel · the file is empty · it has headers but no candidates · it has neither a name nor an email column</div></div>';
    return '<main class="page page-narrow">' +
      '<h1>' + esc(messages.FATAL_INTRO.title) + '</h1><p class="lead">' + esc(messages.FATAL_INTRO.subtitle) + '</p>' +
      '<section aria-label="Problem with the file" class="card card-roomy card-warn stack-20" role="alert">' +
      '<div class="problem-head"><div class="problem-icon">' + icon('warning', 22, '#9A3A0B', 1.9) + '</div>' +
      '<div><div class="problem-title">' + esc(f.problem) + '</div><div class="ink2 mt-4">' + esc(f.detail) + '</div></div></div>' +
      boxes +
      '<div><div class="label-strong">What to do</div><ol class="steps-list">' + steps + '</ol></div>' +
      '<div class="button-row"><button type="button" class="btn btn-primary" data-action="start-over">Try another file</button>' +
      '<button type="button" class="btn btn-quiet" data-action="go" data-screen="settings">Open Settings</button></div>' +
      '</section>' + alsoStops + '</main>';
  }

  return { uploadView: { uploadScreen: uploadScreen, errorScreen: errorScreen, dateLine: dateLine } };
});
