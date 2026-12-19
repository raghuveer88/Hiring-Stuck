// The Settings screen (your details, managers, hiring stages, emails) and the form
// helpers both settings screens use to turn boxes back into settings. Pure functions:
// tested in Node. The Hiring stages tiles come from ui/stages.js, which loads after
// this file, so the screen takes them ready-made as v.stagesHtml.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./layout.js'), require('../src/normalize.js'), require('./store.js'), require('../src/messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, layoutLib, normalize, storeLib, messagesLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var notice = htmlLib.uiHtml.notice;
  var emptyState = htmlLib.uiHtml.emptyState;
  var layout = layoutLib.uiLayout;
  var store = storeLib.uiStore;
  var messages = messagesLib.messages;

  // ---------- form helpers ----------

  // "New, Applied ,, " -> ['New', 'Applied']
  function splitList(text) {
    return String(text || '').split(',').map(normalize.cleanDisplay).filter(Boolean);
  }

  function joinList(items) {
    return (items || []).join(', ');
  }

  // setPath(settings, 'email.subject', 'Hi')
  function setPath(target, path, value) {
    var keys = path.split('.');
    var node = target;
    for (var i = 0; i < keys.length - 1; i++) node = node[keys[i]];
    node[keys[keys.length - 1]] = value;
  }

  function getPath(target, path) {
    return path.split('.').reduce(function (node, key) { return node === undefined || node === null ? undefined : node[key]; }, target);
  }

  // A box's text as the kind of value its setting holds.
  // 'weekends' is the "Count Saturdays and Sundays" box: ticked means calendar days.
  function readValue(kind, raw, old) {
    if (kind === 'bool') return !!raw;
    if (kind === 'weekends') return raw ? 'calendar' : 'working';
    if (kind === 'list') return splitList(raw);
    if (kind === 'text') return normalize.cleanDisplay(raw);
    // Anything but a whole number (blank, -3, 1.5) becomes null, so the check before
    // saving names the box instead of the old value coming back unseen (QA-11).
    if (kind === 'limit' || kind === 'number') {
      var text = String(raw).trim();
      return /^\d+$/.test(text) ? Number(text) : null;
    }
    return raw;
  }

  // Rows left completely blank (an "Add a manager" never filled in) are not kept,
  // and the screen's own "new row" mark is not saved.
  function tidyManagers(managers) {
    return managers
      .filter(function (m) { return normalize.cleanDisplay(m.name) || normalize.cleanDisplay(m.email) || (m.aliases || []).length; })
      .map(function (m) { return { name: m.name, aliases: m.aliases || [], email: m.email || '' }; });
  }

  // notSaved: saving failed or is blocked, so the changes last only until the page is closed (QA-27).
  function savedStatusText(hasOverrides, notSaved) {
    if (hasOverrides && notSaved) return 'Using <strong>your changes</strong> until this page is closed. They aren\'t saved in this browser.';
    return hasOverrides
      ? 'Using <strong>your changes</strong>, saved in this browser, and the standard settings for everything else.'
      : 'Using the <strong>standard settings</strong>. You haven\'t saved any changes yet.';
  }

  // ---------- inputs ----------

  // attrs: { id, type, label, placeholder, min, cls, describedBy }
  function input(path, kind, value, attrs) {
    var shown = kind === 'list' && Array.isArray(value) ? joinList(value) : (value === null || value === undefined ? '' : value);
    var type = kind === 'number' || kind === 'limit' ? 'number' : (attrs.type || 'text');
    return '<input class="f' + (attrs.cls ? ' ' + attrs.cls : '') + '" type="' + type + '" data-bind="' + esc(path) + '" data-kind="' + kind + '"' +
      (attrs.id ? ' id="' + esc(attrs.id) + '"' : '') + (attrs.label ? ' aria-label="' + esc(attrs.label) + '"' : '') +
      (attrs.placeholder ? ' placeholder="' + esc(attrs.placeholder) + '"' : '') + (attrs.min !== undefined ? ' min="' + attrs.min + '" max="365"' : '') +
      (attrs.describedBy ? ' aria-describedby="' + esc(attrs.describedBy) + '"' : '') + ' value="' + esc(shown) + '">';
  }

  // label is HTML (already escaped). kind defaults to 'bool'.
  function checkbox(path, checked, id, label, kind) {
    return '<div class="opt"><input id="' + id + '" type="checkbox" data-bind="' + esc(path) + '" data-kind="' + (kind || 'bool') + '"' + (checked ? ' checked' : '') + '>' +
      '<label for="' + id + '">' + label + '</label></div>';
  }

  // A labelled box with one plain sentence under it saying what it is used for.
  function field(s, id, label, path, hint, type, placeholder) {
    return '<div class="field"><label for="' + id + '" class="field-label">' + label + '</label>' +
      input(path, 'text', getPath(s, path), { id: id, type: type, describedBy: id + '-hint', placeholder: placeholder }) +
      '<div id="' + id + '-hint" class="field-hint">' + hint + '</div></div>';
  }

  function sectionHead(id, title, sub) {
    return '<div><h2 id="' + id + '">' + title + '</h2>' + (sub ? '<p class="sub sub-tight">' + sub + '</p>' : '') + '</div>';
  }

  // ---------- Settings screen ----------

  function detailsSection(s) {
    return '<section id="details" aria-labelledby="d-title" class="card stack-16">' +
      sectionHead('d-title', 'Your details', 'Used in the emails the tool writes for you.') +
      '<div class="grid-3">' +
      field(s, 'co-name', 'Company name', 'company.name', 'Shown at the top of every screen and on the printed report.', 'text', 'For example: Acme Home Services') +
      field(s, 'om-name', 'Your name', 'company.officeManagerName', 'Each email ends by asking managers to reply to you by name.', 'text', 'For example: Nora Diaz') +
      field(s, 'om-email', 'Your email', 'company.officeManagerEmail', 'Email drafts are from this address, and the list of candidates with no hiring manager comes to it.', 'email', 'you@company.com') +
      '</div></section>';
  }

  function managerRow(m, i) {
    var who = m.name || 'this manager';
    var name = m.isNew
      ? input('managers.' + i + '.name', 'text', m.name, { label: 'Name in your file', placeholder: 'Name as in your file' })
      : '<span class="mgr-name-text">' + esc(m.name) + '</span>';
    return '<div class="mgr-row">' +
      '<div class="mgr-cell"><span class="mgr-label" aria-hidden="true">Name in your file</span>' + name + '</div>' +
      '<div class="mgr-cell"><span class="mgr-label" aria-hidden="true">Other spellings</span>' +
      input('managers.' + i + '.aliases', 'list', m.aliases, { label: 'Other spellings for ' + who, placeholder: 'None' }) + '</div>' +
      '<div class="mgr-cell"><span class="mgr-label" aria-hidden="true">Email</span>' +
      input('managers.' + i + '.email', 'text', m.email, { type: 'email', label: 'Email for ' + who, placeholder: 'name@company.com' }) + '</div></div>';
  }

  function managersSection(s) {
    var mine = s.company.officeManagerEmail ? esc(s.company.officeManagerEmail) : 'add your email under Your details';
    var goesTo = s.noManager.sendTo === 'perJob'
      ? 'Goes to the person chosen for each job (see Advanced), or to you: ' + mine
      : 'Goes to you: ' + mine;
    var rows = s.managers.length
      ? '<div class="mgr-row mgr-head" aria-hidden="true"><span>Name in your file</span><span>Other spellings</span><span>Email</span></div>' + s.managers.map(managerRow).join('')
      : emptyState('No managers yet', 'Add them here, or type their emails on the Check screen after you upload a file.');
    return '<section id="managers" aria-labelledby="m-title" class="card stack-16">' +
      sectionHead('m-title', 'Managers', 'Write each name the way it appears in the Hiring Manager column of your file. ' +
        'Other spellings, like "Mike T", go to the same person, separated by commas.') +
      '<div class="mgr-list">' + rows +
      '<div class="mgr-row mgr-none"><div class="mgr-cell"><span class="mgr-name-text">No manager</span><span class="muted small-13">Rows with no hiring manager</span></div>' +
      '<div class="mgr-cell mgr-goes">' + goesTo + '</div></div></div>' +
      '<div><button type="button" class="btn" data-action="add-manager">' + icon('plus', 18, '#3D4350', 2) + 'Add a manager</button></div></section>';
  }

  function emailsSection(s) {
    function line(id, label, path) {
      return '<div class="field"><label for="' + id + '" class="field-label">' + label + '</label>' + input(path, 'text', getPath(s, path), { id: id }) + '</div>';
    }
    return '<section id="emails" aria-labelledby="e-title" class="card stack-16">' +
      sectionHead('e-title', 'Emails', 'Words in braces are filled in for each email: <span class="tpl">{manager_first_name}</span> is the manager\'s first name ' +
        '(<span class="tpl">{manager_name}</span> the full name), <span class="tpl">{as_of_date}</span> is the date the days are counted to, ' +
        '<span class="tpl">{office_manager_name}</span> is your name, and <span class="tpl">{company_name}</span> is the company name.') +
      line('subject', 'Subject', 'email.subject') + line('opening', 'Opening line', 'email.opening') +
      '<p class="field-hint no-margin">When a list has only "Needs a check" candidates, the greeting stays and the rest says that nothing is waiting on a next step, and that the candidates below need a check.</p>' +
      line('closing', 'Closing line', 'email.closing') +
      '<fieldset class="plain email-options"><legend class="field-label">What each email includes</legend>' +
      checkbox('email.includeComingUp', s.email.includeComingUp, 'inc-coming', '<strong>"Coming up this week"</strong>: candidates who will be stuck soon') +
      '<div class="opt-sub"><label for="ahead">How far ahead</label>' + input('rules.lookAheadDays', 'number', s.rules.lookAheadDays, { id: 'ahead', min: 1, cls: 'f-days' }) + '<span>days</span></div>' +
      '<div class="opt opt-fixed">' + icon('check', 16, '#1F6F43', 2.5) + '<span><strong>"Needs a check"</strong>: rows the tool couldn\'t judge, such as a missing date. ' +
        'Always included, so no candidate is left out.</span></div>' +
      checkbox('email.skipEmpty', s.email.skipEmpty, 'skip-empty', '<strong>Skip managers with nothing to report</strong>, so nobody gets an empty email') +
      '</fieldset></section>';
  }

  var ADD_PROBLEM = {
    noName: 'Type the stage\'s name first.',
    noLimit: 'Type how many days a candidate can wait in this stage before they are stuck: a whole number, from 0 to 365.'
  };

  // Where a new stage goes: below any stage, starting below the last open one (above Hired).
  function afterPicker(stages, chosen) {
    var open = stages.filter(function (st) { return !st.closed; });
    var start = chosen || (open.length ? open[open.length - 1].key : '');
    return '<div class="field"><label for="new-stage-after" class="field-label">Put it after</label>' +
      '<select id="new-stage-after" class="f" data-new-stage="after">' + stages.map(function (st) {
        return '<option value="' + esc(st.key) + '"' + (st.key === start ? ' selected' : '') + '>' + esc(st.label) + '</option>';
      }).join('') + '</select></div>';
  }

  // The "Add a stage" form under the tiles. add: { label, limitDays, after, problem } as typed.
  function addStageForm(add, stages) {
    add = add || {};
    var problem = add.problem ? '<div class="field-problem" role="alert">' + esc(ADD_PROBLEM[add.problem]) + '</div>' : '';
    return '<div class="stage-add"><h3 class="stage-add-title">Add a stage</h3><div class="stage-add-row">' +
      '<div class="field stage-add-name"><label for="new-stage-name" class="field-label">Stage name</label>' +
      '<input id="new-stage-name" class="f" type="text" data-new-stage="label" placeholder="For example: Phone screen" value="' + esc(add.label || '') + '"' +
      (add.problem === 'noName' ? ' aria-invalid="true"' : '') + '></div>' +
      '<div class="field"><label for="new-stage-days" class="field-label">Stuck after</label><div class="days">' +
      '<input id="new-stage-days" class="f f-days" type="number" min="0" max="365" data-new-stage="limitDays" value="' + esc(add.limitDays === undefined ? '7' : add.limitDays) + '"' +
      (add.problem === 'noLimit' ? ' aria-invalid="true"' : '') + '><span>days</span></div></div>' +
      (stages && stages.length ? afterPicker(stages, add.after) : '') +
      '<button type="button" class="btn" data-action="stage-add">' + icon('plus', 18, '#3D4350', 2) + 'Add a stage</button></div>' + problem +
      '<p class="field-hint">Then add the status names from your file that belong to it, and its next action. ' +
      'Check that the stage before it still has the right next action.</p></div>';
  }

  // Under the tiles: how days are counted, and when to suggest closing.
  function countingRules(s) {
    var r = s.rules;
    return '<div class="stage-rules">' +
      '<div>' + checkbox('rules.countDays', r.countDays !== 'working', 'weekends', '<strong>Count Saturdays and Sundays</strong>', 'weekends') +
      '<p class="field-hint opt-hint">Ticked, every day counts. Not ticked, only Monday to Friday count.</p></div>' +
      '<div><label class="stage-limit" for="close-after"><span>Suggest closing a candidate who has waited more than</span>' +
      input('rules.considerClosingAfterDays', 'number', r.considerClosingAfterDays, { id: 'close-after', min: 1, cls: 'f-days' }) + '<span>days</span></label>' +
      '<p class="field-hint">Counted from the last status change. They go at the end of each email, under "consider closing these".</p></div></div>';
  }

  function advancedCard() {
    return '<section id="advanced" aria-labelledby="a-title" class="card"><div class="advanced-row"><div>' +
      sectionHead('a-title', 'Advanced (for setup)', 'How the file is read, how records are matched, and special rules. Usually set once, by whoever sets up the tool.') +
      '</div><button type="button" class="btn" data-action="go" data-screen="advanced">Open advanced settings</button></div></section>';
  }

  // ---------- saving ----------

  function asList(value) { return Array.isArray(value) ? value : splitList(value); }

  function cleanText(row, keys) {
    keys.forEach(function (k) { if (typeof row[k] === 'string') row[k] = normalize.cleanDisplay(row[k]); });
    return row;
  }

  // A status keeps its own reason or next action only when it has one.
  function cleanStatus(status) {
    delete status.isNew;
    cleanText(status, ['name', 'reason', 'action']);
    ['reason', 'action'].forEach(function (k) { if (k in status && !status[k]) delete status[k]; });
  }

  // The draft as settings: text cleaned, list boxes split, blank new rows left out.
  // jobRows: [{ job, sendTo }] from Advanced, the person for each job with no manager.
  function finishDraft(draft, jobRows) {
    var s = JSON.parse(JSON.stringify(draft));
    s.managers = tidyManagers(s.managers.map(function (m) { m.aliases = asList(m.aliases || []); return cleanText(m, ['name', 'email']); }));
    s.stages.forEach(function (stage) { cleanText(stage, ['label', 'reason', 'action']); });
    s.statuses.forEach(cleanStatus);
    cleanText(s.company, ['name', 'officeManagerName', 'officeManagerEmail']);
    cleanText(s.email, ['subject', 'opening', 'closing']);
    cleanText(s.rules, ['scoreReason', 'scoreAction']);
    Object.keys(s.columns).forEach(function (k) { s.columns[k] = asList(s.columns[k]); });
    s.noManager.perJob = {};
    (jobRows || []).forEach(function (row) {
      var job = normalize.cleanDisplay(row.job);
      if (job && row.sendTo) s.noManager.perJob[job] = row.sendTo;
    });
    return s;
  }

  // Every email box, checked: a good address is tidied in place. -> plain-English problems.
  function emailProblems(s) {
    var problems = [];
    s.managers.forEach(function (m) {
      var checked = store.checkEmail(m.email);
      if (checked.problem) problems.push(checked.problem); else m.email = checked.email;
    });
    var office = store.checkEmail(s.company.officeManagerEmail);
    if (office.problem) problems.push(office.problem); else s.company.officeManagerEmail = office.email;
    return problems;
  }

  // What the bar at the bottom says: saved, or not saved yet. The mode lets the
  // page change the note as she types, without drawing the screen again.
  function noteMode(v) {
    return v.saved ? 'saved' : (v.dirty ? 'dirty' : '');
  }

  function barNote(v) {
    if (v.saved) return layout.savedLine();
    if (v.dirty) return '<span class="unsaved-note">' + icon('edit', 16, '#5C3D06', 2) + 'Changes not saved yet.</span>';
    return '';
  }

  // Save problems and storage problems above the bar, then the bar with its buttons.
  function saveArea(v, buttons) {
    var problems = v.problems && v.problems.length
      ? '<div class="save-problems" role="alert"><div>' + esc(v.problemIntro) + '</div><ul>' + v.problems.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>'
      : '';
    var storage = v.storageProblem ? notice('warn', esc(v.storageProblem), 'alert') : '';
    return problems + storage + '<div class="action-bar"><div class="action-bar-note" data-settings-note="' + noteMode(v) + '">' + barNote(v) + '</div>' + buttons + '</div>';
  }

  var NAV = [['details', 'Your details'], ['managers', 'Managers'], ['stages', 'Hiring stages'], ['emails', 'Emails']];

  function sideNav(active) {
    return '<nav aria-label="Settings sections" class="side-nav">' + NAV.map(function (item) {
      var on = (active || 'details') === item[0];
      return '<button type="button" class="side-link' + (on ? ' is-active' : '') + '" data-action="settings-jump" data-target="' + item[0] + '"' +
        (on ? ' aria-current="true"' : '') + '>' + item[1] + '</button>';
    }).join('') + '<button type="button" class="side-link" data-action="go" data-screen="advanced">Advanced (for setup)</button></nav>';
  }

  // v: { draft, stagesHtml, hasOverrides, storageProblem, problems, problemIntro, saved, dirty, backupProblem, backupDone, active }
  function settingsScreen(v) {
    var s = v.draft;
    return '<main class="page page-settings">' +
      '<h1 class="h1-tight">Settings</h1><p class="lead lead-20">Changes are saved on this computer and used every time you run the tool.</p>' +
      '<div class="saved-bar"><span>' + savedStatusText(v.hasOverrides, !!(v.storageProblem)) + '</span><span class="saved-bar-links">' +
      '<button type="button" class="link" data-action="backup-download">Download a backup</button>' +
      '<button type="button" class="link" data-action="backup-load">Load from a file</button>' +
      '<button type="button" class="link" data-action="settings-reset">Go back to the standard settings</button>' +
      '<input type="file" id="backup-input" class="visually-hidden" tabindex="-1" accept=".json,application/json"></span>' +
      '<div class="saved-bar-help">' + layout.howSaving() + '</div>' +
      (v.backupDone ? '<div class="backup-done" role="status">' + esc(messages.ui.backupDownloading()) + '</div>' : '') +
      (v.backupProblem ? '<div class="field-problem" role="alert">' + esc(v.backupProblem) + '</div>' : '') + '</div>' +
      '<div class="settings-layout">' + sideNav(v.active) +
      '<div class="settings-main">' + detailsSection(s) + managersSection(s) + (v.stagesHtml || '') + emailsSection(s) + advancedCard() +
      saveArea(v, '<button type="button" class="btn btn-primary" data-action="settings-save">Save changes</button>') +
      '</div></div></main>';
  }

  return {
    settingsView: {
      splitList: splitList, joinList: joinList, setPath: setPath, getPath: getPath, readValue: readValue,
      tidyManagers: tidyManagers, savedStatusText: savedStatusText, input: input, checkbox: checkbox,
      addStageForm: addStageForm, countingRules: countingRules, ADD_PROBLEM: ADD_PROBLEM,
      finishDraft: finishDraft, emailProblems: emailProblems, noteMode: noteMode, barNote: barNote, saveArea: saveArea, settingsScreen: settingsScreen, NAV: NAV
    }
  };
});
