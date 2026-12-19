// The Upload screen (with the first-visit "Set up once" card) and the
// "This file can't be used yet" screen. The page header is in ui/layout.js.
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

  // ---------- the date line ----------

  // d: { asOfLabel, isToday } -> { lead, date, tail }, so the date can be shown in bold.
  function dateWords(d) {
    if (d.isToday) return { lead: 'Days are counted up to today, ', date: d.asOfLabel, tail: '.' };
    return { lead: 'Days are counted up to ', date: d.asOfLabel, tail: ' (a date you picked).' };
  }

  // "Days are counted up to today, Wed 16 Dec 2026."
  function dateText(d) {
    var w = dateWords(d);
    return w.lead + w.date + w.tail;
  }

  // The sentence with a "Change date" link, or a date box while she changes it.
  // d.problem: what was wrong with the last try, such as an empty box.
  function dateLine(d) {
    if (d.editing) {
      var problem = d.problem ? '<div class="field-problem date-problem" id="as-of-problem" role="alert">' + esc(d.problem) + '</div>' : '';
      return '<div class="date-line"><label class="date-edit" for="as-of-input">' + icon('calendar', 20, '#3D4350') +
        '<span>Count days up to</span></label><input type="date" id="as-of-input" class="input date-input" value="' + esc(d.asOf) + '" required' +
        (d.problem ? ' aria-invalid="true" aria-describedby="as-of-problem"' : '') + '>' +
        '<span class="date-actions"><button type="button" class="btn btn-quiet btn-small" data-action="date-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary btn-small" data-action="date-use">Use this date</button></span>' + problem + '</div>';
    }
    var w = dateWords(d);
    return '<div class="date-line"><div class="date-text">' + icon('calendar', 20, '#3D4350') +
      '<span>' + esc(w.lead) + '<strong>' + esc(w.date) + '</strong>' + esc(w.tail) + '</span></div>' +
      '<button type="button" class="link" data-action="date-edit">Change date</button></div>';
  }

  // "Dates in my file are written: (•) Month first 11/25/2026 ( ) Day first 25/11/2026".
  // The same setting as Date order in Advanced; nothing changes it but her.
  function dateOrderHtml(order, problem) {
    var w = messages.ui.dateOrderChoice();
    var chosen = order === 'dayFirst' ? 'dayFirst' : 'monthFirst';
    function option(value, label, example) {
      var id = 'date-order-' + (value === 'dayFirst' ? 'day' : 'month');
      return '<label class="date-order-opt" for="' + id + '"><input type="radio" id="' + id + '" name="date-order" value="' + value + '"' +
        (chosen === value ? ' checked' : '') + '><span>' + esc(label) + ' <span class="date-order-example">' + esc(example) + '</span></span></label>';
    }
    return '<div class="date-order" role="radiogroup" aria-labelledby="date-order-label" aria-describedby="date-order-hint">' +
      '<span class="date-order-label" id="date-order-label">' + esc(w.legend) + '</span>' +
      '<span class="date-order-opts">' + option('monthFirst', w.monthFirst, w.monthFirstExample) + option('dayFirst', w.dayFirst, w.dayFirstExample) + '</span>' +
      '<span class="date-order-hint" id="date-order-hint">' + esc(w.hint) + '</span></div>' +
      (problem ? notice('problem', esc(problem), 'alert') : '');
  }

  // ---------- "Set up once" ----------

  function setupField(id, label, value, type, autocomplete, problem, placeholder) {
    var problemId = id + '-problem';
    return '<div class="field"><label class="field-label" for="' + id + '">' + esc(label) + '</label>' +
      '<input id="' + id + '" type="' + type + '" class="input" autocomplete="' + autocomplete + '" value="' + esc(value || '') + '"' +
      (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '') +
      (problem ? ' aria-invalid="true" aria-describedby="' + problemId + '"' : '') + '>' +
      (problem ? '<div class="field-problem" id="' + problemId + '">' + esc(problem) + '</div>' : '') + '</div>';
  }

  // setup: null (the card is not shown), or { typed: { name, email, company }, problems: { email }, problem }
  function setupCard(setup) {
    if (!setup) return '';
    var typed = setup.typed || {};
    var problems = setup.problems || {};
    return '<section class="card setup-card" aria-labelledby="setup-title">' +
      '<div class="setup-head"><span class="setup-icon">' + icon('users', 22, '#1F47B0', 1.9) + '</span><div>' +
      '<h2 id="setup-title">Set up once</h2>' +
      '<p class="setup-why">Each manager\'s email is signed with your name, and candidates with no hiring manager come to your email.</p>' +
      '</div></div>' +
      '<div class="setup-fields">' +
      setupField('setup-name', 'Your name', typed.name, 'text', 'name', '') +
      setupField('setup-email', 'Your email', typed.email, 'email', 'email', problems.email, 'you@company.com') +
      setupField('setup-company', 'Company name', typed.company, 'text', 'organization', '') +
      '</div>' +
      (setup.problem ? '<div class="field-problem" role="alert">' + esc(setup.problem) + '</div>' : '') +
      '<div class="setup-foot"><span class="setup-later">' + icon('info', 18, '#5B6271') + 'You can change these later in Settings.</span>' +
      '<span class="button-row"><button type="button" class="btn btn-quiet" data-action="setup-skip">Skip for now</button>' +
      '<button type="button" class="btn btn-primary" data-action="setup-save">Save</button></span></div></section>';
  }

  // After the card is saved: where it was saved, or what went wrong (unless the
  // saved-settings warning above already says the same thing).
  function setupSavedLine(saved, settingsProblem) {
    if (!saved) return '';
    if (saved.ok) return '<div class="setup-saved">' + layout.savedLine() + '</div>';
    if (saved.problem && saved.problem !== settingsProblem) return notice('problem', esc(saved.problem), 'alert');
    return '';
  }

  // ---------- the drop zone ----------

  function dropZone(busyText) {
    if (busyText) {
      return '<div class="dropzone dropzone-busy" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span>' +
        '<div class="dropzone-title">' + esc(busyText) + '</div><div class="dropzone-sub">This can take a few seconds for a big file.</div></div>';
    }
    // The whole box opens the file picker. The file input sits outside it, so its own click is not caught by the box.
    return '<div class="dropzone" data-dropzone data-action="choose-file">' +
      '<span class="dropzone-icon">' + icon('upload', 32, '#2D5BD7', 1.8) + '</span>' +
      '<div class="dropzone-title">Drop this week\'s Discovered export here</div>' +
      '<div class="dropzone-sub">CSV or Excel file</div>' +
      '<button type="button" class="btn btn-primary dropzone-button" data-action="choose-file">Choose a file</button></div>' +
      '<input type="file" id="file-input" class="visually-hidden" tabindex="-1" accept=".csv,.xlsx,.xls,text/csv">';
  }

  // ---------- how it works ----------

  // The same numbers and names as the header's step bar.
  var HOW = {
    upload: { icon: 'upload', text: 'Drop the export. The tool reads every row.' },
    check: { icon: 'check', text: 'See the totals and fix anything flagged.' },
    send: { icon: 'mail', text: 'Copy each manager\'s list into an email and send it.' }
  };

  function howSteps() {
    return layout.STEPS.map(function (s) {
      return { number: s.number, title: s.label, icon: HOW[s.screen].icon, text: HOW[s.screen].text };
    });
  }

  function howHtml() {
    return '<section class="how" aria-labelledby="how-title"><h2 id="how-title" class="how-heading">How it works</h2><ol class="how-grid">' +
      howSteps().map(function (s) {
        return '<li class="how-step"><div class="how-top"><span class="how-dot">' + s.number + '</span>' +
          '<span class="how-icon">' + icon(s.icon, 22, '#2D5BD7') + '</span></div>' +
          '<div class="how-title">' + esc(s.title) + '</div><div class="how-text">' + esc(s.text) + '</div></li>';
      }).join('') + '</ol></section>';
  }

  // ---------- the Upload screen ----------

  // Saved settings that are blocked or damaged: she must see it before she relies on them.
  function settingsNotice(text) {
    return text ? notice('problem', esc(text), 'alert') : '';
  }

  // u: { asOf, asOfLabel, isToday, editing, dateProblem, dateOrder, dateOrderProblem, busyText, settingsProblem, setup, setupSaved }
  function uploadScreen(u) {
    return '<main class="page page-narrow upload-page">' +
      '<div><h1>Find this week\'s stuck candidates</h1>' +
      '<p class="lead">Drop the export from Discovered. You\'ll see the results and fix anything flagged before any email goes out.</p></div>' +
      settingsNotice(u.settingsProblem) +
      setupSavedLine(u.setupSaved, u.settingsProblem) +
      setupCard(u.setup) +
      '<section aria-label="Upload" class="card card-roomy upload-card">' + dropZone(u.busyText) + dateLine({ asOf: u.asOf, asOfLabel: u.asOfLabel, isToday: u.isToday, editing: u.editing, problem: u.dateProblem }) + dateOrderHtml(u.dateOrder, u.dateOrderProblem) +
      '<div class="privacy">' + icon('lock', 18, '#5B6271') + 'Your file is read on this computer. Nothing is uploaded.</div></section>' +
      howHtml() + '</main>';
  }

  // ---------- "This file can't be used yet" ----------

  function namesBox(title, names) {
    return '<div class="fatal-box"><div class="fatal-box-title">' + esc(title) + '</div><ul class="fatal-names">' +
      names.map(function (n) { return '<li class="fatal-name">' + esc(n) + '</li>'; }).join('') + '</ul></div>';
  }

  function stepsHtml(steps) {
    return '<ol class="fatal-steps">' + steps.map(function (s, i) {
      return '<li><span class="fatal-step-num" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(s) + '</span></li>';
    }).join('') + '</ol>';
  }

  // "Open Settings" only where the advice points there: a column the tool could not find.
  function errorButtons(f) {
    return '<div class="button-row"><button type="button" class="btn btn-primary" data-action="start-over">' + icon('upload', 18, '#FFFFFF', 2) + 'Try another file</button>' +
      (f.columnsFound ? '<button type="button" class="btn" data-action="go" data-screen="settings">' + icon('gear', 18, '#3D4350') + 'Open Settings</button>' : '') +
      '</div>';
  }

  // e: { fatal: { problem, detail, whatToDo[], columnsFound?, namesLookedFor? }, fileName, unexpected }
  function errorScreen(e) {
    var f = e.fatal;
    var boxes = f.columnsFound
      ? '<div class="fatal-boxes">' + namesBox('Columns found in ' + e.fileName, f.columnsFound) + namesBox('Names the tool looked for', f.namesLookedFor || []) + '</div>'
      : '';
    var alsoStops = e.unexpected ? '' :
      '<section class="fatal-also" aria-labelledby="also-title"><div class="fatal-also-icon">' + icon('info', 20, '#5B6271') + '</div><div>' +
      '<h2 id="also-title" class="fatal-also-title">The tool also stops, with its own message, when</h2>' +
      '<div class="fatal-also-text">the file is not CSV or Excel · the file is empty · it has headers but no candidates · it has no Status date column · it has neither a name nor an email column</div></div></section>';
    return '<main class="page page-narrow upload-page">' +
      '<div><h1>' + esc(messages.FATAL_INTRO.title) + '</h1><p class="lead">' + esc(messages.FATAL_INTRO.subtitle) + '</p></div>' +
      '<section aria-label="Problem with the file" class="card card-roomy card-warn fatal-card" role="alert">' +
      '<div class="problem-head"><div class="problem-icon">' + icon('warning', 24, '#9A3A0B', 1.9) + '</div>' +
      '<div><h2 class="problem-title">' + esc(f.problem) + '</h2><p class="problem-detail">' + esc(f.detail) + '</p></div></div>' +
      boxes +
      '<div><div class="fatal-label">What to do</div>' + stepsHtml(f.whatToDo || []) + '</div>' +
      errorButtons(f) + '</section>' + alsoStops + '</main>';
  }

  return {
    uploadView: {
      uploadScreen: uploadScreen, errorScreen: errorScreen, dateLine: dateLine, dateText: dateText, dateOrderHtml: dateOrderHtml,
      setupCard: setupCard, howSteps: howSteps
    }
  };
});
