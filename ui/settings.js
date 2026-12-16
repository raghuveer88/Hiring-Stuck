// The Settings screen (managers, day limits, emails) and the helpers both settings
// screens use to turn form boxes back into settings. Pure functions: tested in Node.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('../src/normalize.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, normalize) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;

  // ---------- form helpers ----------

  // "New, Applied ,, " -> ['New', 'Applied']
  function splitList(text) {
    return String(text || '').split(',').map(normalize.cleanDisplay).filter(Boolean);
  }

  function joinList(items) {
    return (items || []).join(', ');
  }

  // setPath(settings, 'stages.2.limitDays', 3)
  function setPath(target, path, value) {
    var keys = path.split('.');
    var node = target;
    for (var i = 0; i < keys.length - 1; i++) node = node[keys[i]];
    node[keys[keys.length - 1]] = value;
  }

  function getPath(target, path) {
    return path.split('.').reduce(function (node, key) { return node === undefined || node === null ? undefined : node[key]; }, target);
  }

  // A box's text as the kind of value its setting holds. A day limit left blank is
  // null, so the check before saving names it; other numbers keep their old value.
  function readValue(kind, raw, old) {
    if (kind === 'bool') return !!raw;
    if (kind === 'list') return splitList(raw);
    if (kind === 'text') return normalize.cleanDisplay(raw);
    if (kind === 'limit' || kind === 'number') {
      var text = String(raw).trim();
      if (text === '' && kind === 'limit') return null;
      return /^\d+$/.test(text) ? Number(text) : old;
    }
    return raw;
  }

  // Stage key -> its index in settings.stages, so each limit box edits the stage's limit.
  function stageIndex(settings, key) {
    for (var i = 0; i < settings.stages.length; i++) if (settings.stages[i].key === key) return i;
    return -1;
  }

  function isClosedStage(settings, key) {
    var i = stageIndex(settings, key);
    return i >= 0 && settings.stages[i].turn === 'closed';
  }

  // Rows left completely blank (an "Add a manager" never filled in) are not kept,
  // and the screen's own "new row" mark is not saved.
  function tidyManagers(managers) {
    return managers
      .filter(function (m) { return normalize.cleanDisplay(m.name) || normalize.cleanDisplay(m.email) || (m.aliases || []).length; })
      .map(function (m) { return { name: m.name, aliases: m.aliases || [], email: m.email || '' }; });
  }

  function savedStatusText(hasOverrides) {
    return hasOverrides
      ? 'Using <strong>your saved changes</strong> on this computer, with settings.js for everything else.'
      : 'Using <strong>settings from the file</strong> (settings.js). No changes saved yet.';
  }

  // ---------- inputs ----------

  function input(path, kind, value, attrs) {
    var shown = kind === 'list' && Array.isArray(value) ? joinList(value) : (value === null || value === undefined ? '' : value);
    var type = kind === 'number' || kind === 'limit' ? 'number' : (attrs.type || 'text');
    return '<input class="f' + (attrs.cls ? ' ' + attrs.cls : '') + '" type="' + type + '" data-bind="' + esc(path) + '" data-kind="' + kind + '"' +
      (attrs.id ? ' id="' + esc(attrs.id) + '"' : '') + (attrs.label ? ' aria-label="' + esc(attrs.label) + '"' : '') +
      (attrs.placeholder ? ' placeholder="' + esc(attrs.placeholder) + '"' : '') + (attrs.min !== undefined ? ' min="' + attrs.min + '"' : '') +
      ' value="' + esc(shown) + '">';
  }

  function checkbox(path, checked, id, label) {
    return '<div class="opt"><input id="' + id + '" type="checkbox" data-bind="' + esc(path) + '" data-kind="bool"' + (checked ? ' checked' : '') + '>' +
      '<label for="' + id + '">' + label + '</label></div>';
  }

  // ---------- Settings screen ----------

  function managersSection(s) {
    var rows = s.managers.map(function (m, i) {
      var name = m.isNew
        ? '<th scope="row">' + input('managers.' + i + '.name', 'text', m.name, { label: 'Name in the export', placeholder: 'Name as in the export' }) + '</th>'
        : '<th scope="row" class="strong">' + esc(m.name) + '</th>';
      return '<tr>' + name +
        '<td>' + input('managers.' + i + '.aliases', 'list', m.aliases, { label: 'Other spellings for ' + (m.name || 'this manager'), placeholder: 'None' }) + '</td>' +
        '<td>' + input('managers.' + i + '.email', 'text', m.email, { type: 'email', label: 'Email for ' + (m.name || 'this manager'), placeholder: 'name@company.com' }) + '</td></tr>';
    }).join('');
    var goesTo = s.noManager.sendTo === 'perJob'
      ? 'Goes to the person chosen for each job (see Advanced), or to you: ' + esc(s.company.officeManagerEmail)
      : 'Goes to you: ' + esc(s.company.officeManagerEmail);
    return '<section id="managers" aria-labelledby="m-title" class="card">' +
      '<h2 id="m-title">Managers</h2><p class="sub">The name must match the export. Other spellings catch variants like "Mike T".</p>' +
      '<table class="t"><thead><tr><th scope="col" style="width:26%">Name in the export</th><th scope="col" style="width:30%">Other spellings</th>' +
      '<th scope="col" style="width:44%">Email</th></tr></thead><tbody>' + rows +
      '<tr><th scope="row" class="strong">No manager</th><td><span class="muted">Rows with a blank manager</span></td><td><span class="ink2">' + goesTo + '</span></td></tr>' +
      '</tbody></table><button type="button" class="btn btn-add" data-action="add-manager">Add a manager</button></section>';
  }

  function limitsSection(s) {
    var rows = s.statuses.map(function (st) {
      var i = stageIndex(s, st.stage);
      var stage = s.stages[i];
      var limit = !stage || stage.turn === 'closed'
        ? '<span class="muted">Never stuck</span>'
        : '<div class="days">' + input('stages.' + i + '.limitDays', 'limit', stage.limitDays, { label: 'Day limit for ' + st.name, min: 0, cls: 'f-days' }) + '<span>days</span></div>';
      return '<tr><th scope="row" class="medium">' + esc(st.name) + '</th><td>' + esc(stage ? (stage.turn === 'closed' ? 'Closed' : stage.label) : '') + '</td><td>' + limit + '</td></tr>';
    }).join('');
    var weekends = s.rules.countDays === 'working' ? '<strong>No</strong> (working days only)' : '<strong>Yes</strong> (calendar days)';
    return '<section id="limits" aria-labelledby="l-title" class="card">' +
      '<h2 id="l-title">Day limits</h2><p class="sub">A candidate is stuck when they\'ve been in a status for more than this many days.</p>' +
      '<table class="t"><thead><tr><th scope="col" style="width:38%">Status</th><th scope="col" style="width:32%">Stage</th><th scope="col" style="width:30%">Stuck when over</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<div class="limits-foot"><span>Count weekends: ' + weekends + '</span><span>Consider closing after: <strong>' + s.rules.considerClosingAfterDays + ' days</strong></span></div></section>';
  }

  function emailsSection(s) {
    function line(id, label, path) {
      return '<div class="field"><label for="' + id + '" class="field-label">' + label + '</label>' + input(path, 'text', getPath(s, path), { id: id }) + '</div>';
    }
    return '<section id="emails" aria-labelledby="e-title" class="card stack-14">' +
      '<div><h2 id="e-title">Emails</h2><p class="sub sub-tight">Words in braces are filled in for each manager.</p></div>' +
      line('subject', 'Subject', 'email.subject') + line('opening', 'Opening line', 'email.opening') + line('closing', 'Closing line', 'email.closing') +
      '<div class="email-options">' +
      checkbox('email.includeComingUp', s.email.includeComingUp, 'inc-coming', 'Include "Coming up this week"') +
      '<div class="opt opt-center"><label for="ahead">Look ahead</label>' + input('rules.lookAheadDays', 'number', s.rules.lookAheadDays, { id: 'ahead', min: 1, cls: 'f-days' }) + '<span>days</span></div>' +
      checkbox('email.includeNeedsCheck', s.email.includeNeedsCheck, 'inc-check', 'Include "Needs a check"') +
      checkbox('email.skipEmpty', s.email.skipEmpty, 'skip-empty', 'Skip managers with nothing to report') +
      '</div></section>';
  }

  // Save problems above the button, or a short "Saved" line.
  function saveArea(view, label) {
    var problems = view.problems && view.problems.length
      ? '<div class="save-problems" role="alert"><div>' + esc(view.problemIntro) + '</div><ul>' + view.problems.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>'
      : '';
    var note = view.storageProblem ? '<div class="field-problem" role="alert">' + esc(view.storageProblem) + '</div>'
      : (view.saved ? '<div class="saved-note" role="status">Saved. These settings are used from now on.</div>' : '');
    return problems + '<div class="save-row">' + note + label + '</div>';
  }

  // v: { draft, hasOverrides, storageProblem, problems, problemIntro, saved, backupProblem, active }
  function settingsScreen(v) {
    var s = v.draft;
    var nav = [['managers', 'Managers'], ['limits', 'Day limits'], ['emails', 'Emails']].map(function (item) {
      return '<button type="button" class="side-link' + ((v.active || 'managers') === item[0] ? ' is-active' : '') + '" data-action="settings-jump" data-target="' + item[0] + '">' + item[1] + '</button>';
    }).join('') + '<button type="button" class="side-link" data-action="go" data-screen="advanced">Advanced (for setup)</button>';
    return '<main class="page">' +
      '<h1 class="h1-tight">Settings</h1><p class="lead lead-20">Changes are saved on this computer and used every time you run the tool.</p>' +
      '<div class="saved-bar"><span>' + savedStatusText(v.hasOverrides) + '</span><span class="saved-bar-links">' +
      '<button type="button" class="link" data-action="backup-download">Download a backup</button>' +
      '<button type="button" class="link" data-action="backup-load">Load from a file</button>' +
      '<button type="button" class="link" data-action="settings-reset">Reset to the file</button>' +
      '<input type="file" id="backup-input" class="visually-hidden" tabindex="-1" accept=".json,application/json"></span>' +
      (v.backupProblem ? '<div class="field-problem" role="alert">' + esc(v.backupProblem) + '</div>' : '') + '</div>' +
      '<div class="settings-layout"><nav aria-label="Settings sections" class="side-nav">' + nav + '</nav>' +
      '<div class="settings-main">' + managersSection(s) + limitsSection(s) + emailsSection(s) +
      '<section id="advanced" aria-labelledby="a-title" class="card"><div class="advanced-row"><span><span id="a-title" class="h2-text">Advanced (for setup)</span>' +
      '<span class="sub-block">Company details, statuses and their stages, column names, date order, matching rules, special rules. Usually set once per company.</span></span>' +
      '<button type="button" class="btn" data-action="go" data-screen="advanced">Open advanced settings</button></div></section>' +
      saveArea(v, '<button type="button" class="btn btn-primary" data-action="settings-save">Save changes</button>') +
      '</div></div></main>';
  }

  return {
    settingsView: {
      splitList: splitList, joinList: joinList, setPath: setPath, getPath: getPath, readValue: readValue,
      stageIndex: stageIndex, isClosedStage: isClosedStage, tidyManagers: tidyManagers, savedStatusText: savedStatusText,
      input: input, checkbox: checkbox, saveArea: saveArea, settingsScreen: settingsScreen
    }
  };
});
