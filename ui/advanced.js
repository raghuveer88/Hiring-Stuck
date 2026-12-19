// The Advanced settings screen, for whoever sets the tool up: reading the file,
// matching people and records, special rules, candidates with no hiring manager,
// and what is always on. Pure functions: settings in, HTML out.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./settings.js'), require('../src/settings-tools.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, settingsLib, tools) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var sv = settingsLib.settingsView;

  var FIELDS = [
    { key: 'status', label: 'Status', needed: '<span class="badge badge-stuck">Required</span>' },
    { key: 'name', label: 'Candidate name', needed: 'A name or an email is required' },
    { key: 'email', label: 'Email', needed: 'A name or an email is required' },
    { key: 'statusDate', label: 'Status date', needed: '<span class="badge badge-stuck">Required</span>' },
    { key: 'manager', label: 'Hiring manager', needed: 'Optional' },
    { key: 'job', label: 'Job title', needed: 'Optional' },
    { key: 'score', label: 'Assessment score', needed: 'Optional' },
    { key: 'phone', label: 'Phone', needed: 'Optional' }
  ];

  // label is HTML (already escaped). redraw: the screen is drawn again after a change.
  function radio(name, path, value, current, id, label, redraw) {
    return '<div class="opt"><input id="' + id + '" type="radio" name="' + name + '" data-bind="' + path + '" data-kind="raw" value="' + esc(value) + '"' +
      (current === value ? ' checked' : '') + (redraw ? ' data-redraw' : '') + '><label for="' + id + '">' + label + '</label></div>';
  }

  function section(id, title, note, body) {
    return '<section aria-labelledby="' + id + '" class="card stack-16"><div><h2 id="' + id + '">' + title + '</h2>' +
      (note ? '<p class="sub sub-tight">' + note + '</p>' : '') + '</div>' + body + '</section>';
  }

  function stageLabel(s, key) {
    for (var i = 0; i < s.stages.length; i++) if (s.stages[i].key === key) return s.stages[i].label;
    return key;
  }

  function readingSection(s) {
    var rows = FIELDS.map(function (f) {
      return '<div class="col-row"><div class="col-field"><span class="strong">' + f.label + '</span><span class="col-needed">' + f.needed + '</span></div>' +
        sv.input('columns.' + f.key, 'list', s.columns[f.key], { label: 'Column names for ' + f.label }) + '</div>';
    }).join('');
    return section('rf-t', '1. Reading the file',
      'The tool finds each column by its name, so the columns can be in any order.',
      '<div class="col-list"><div class="col-row col-head" aria-hidden="true"><span>What the tool reads</span><span>Column names it accepts</span></div>' + rows + '</div>' +
      '<p class="field-hint no-margin">Separate the names with commas. Capitals, spaces and punctuation don\'t matter. The Check screen names any column the tool ignores.</p>' +
      '<fieldset class="plain"><legend class="field-label">How to read a date like 11/12/2026</legend>' +
      radio('dates', 'dateOrder', 'monthFirst', s.dateOrder, 'd-us', '<strong>Month first</strong>: 12 November, as usual in the US') +
      radio('dates', 'dateOrder', 'dayFirst', s.dateOrder, 'd-eu', '<strong>Day first</strong>: 11 December') +
      '<p class="field-hint no-margin">Dates like 2026-11-12 or 12 Nov 2026 are always read correctly.</p></fieldset>');
  }

  function matchingSection(s) {
    return section('mp-t', '2. Matching people and records',
      'Rows with the same email address are the same person. Rows with no email are merged only when they are exact copies: two people can share a name, so the same name and job keeps both records, and the Check screen names them.',
      '<fieldset class="plain"><legend class="field-label">When one person has two records for the same job, keep</legend>' +
      radio('conflict', 'matching.conflictKeep', 'furtherAlong', s.matching.conflictKeep, 'c-far', 'The one further along the hiring stages, in their order on the Settings screen') +
      radio('conflict', 'matching.conflictKeep', 'newer', s.matching.conflictKeep, 'c-new', 'The one whose status changed most recently') +
      '<p class="field-hint no-margin">The Check screen always shows both records.</p></fieldset>' +
      sv.checkbox('matching.showAlsoApplied', s.matching.showAlsoApplied, 'also', 'Say "also applied" with the other jobs when someone applied for more than one'));
  }

  function rulesSection(s) {
    var r = s.rules;
    var from = (r.scoreStatuses || []).map(function (key) { return '"' + esc(stageLabel(s, key)) + '"'; }).join(' or ') || 'an earlier stage';
    return section('sr-t', '3. Special rules', '',
      '<div class="rule-box">' + sv.checkbox('rules.scoreMeansDone', r.scoreMeansDone, 'score',
        '<strong>A score means the assessment is done.</strong> A candidate with a score whose stage is still ' + from +
        ' is treated as "' + esc(stageLabel(s, tools.SCORE_TARGET)) + '", with this wording:') +
      '<div class="grid-2"><div class="field"><label for="s-reason" class="field-label">Reason</label>' + sv.input('rules.scoreReason', 'text', r.scoreReason, { id: 's-reason' }) + '</div>' +
      '<div class="field"><label for="s-action" class="field-label">Next action</label>' + sv.input('rules.scoreAction', 'text', r.scoreAction, { id: 's-action' }) + '</div></div></div>' +
      '<label class="inline-sentence" for="oldfile"><span><strong>Warn me when the file looks old:</strong> when nothing in it changed in the last</span>' +
      sv.input('rules.oldFileNoteDays', 'number', r.oldFileNoteDays, { id: 'oldfile', min: 1, cls: 'f-days' }) + '<span>days.</span></label>');
  }

  // The jobs for "a chosen person for each job": those with no manager in the loaded
  // file (records), plus any already given a person, A to Z. sendTo '' means the office manager.
  function jobRowsFor(settings, records) {
    var perJob = settings.noManager.perJob || {};
    var jobs = Object.keys(perJob);
    (records || []).forEach(function (r) { if (!r.manager && r.job && jobs.indexOf(r.job) < 0) jobs.push(r.job); });
    return jobs.sort().map(function (job) { return { job: job, sendTo: perJob[job] || '' }; });
  }

  // jobRows: [{ job, sendTo, isNew }]; sendTo '' means the office manager.
  function noManagerSection(s, jobRows) {
    var perJob = s.noManager.sendTo === 'perJob';
    var people = [{ value: '', label: 'Me (the office manager)' }].concat((s.managers || []).filter(function (m) { return m.name; }).map(function (m) { return { value: m.name, label: m.name }; }));
    var rows = jobRows.map(function (row, i) {
      var job = row.isNew
        ? '<input class="f" type="text" data-job-name="' + i + '" aria-label="Job title" placeholder="Job title as in your file" value="' + esc(row.job) + '">'
        : '<span class="medium">' + esc(row.job) + '</span>';
      return '<div class="job-row">' + job + '<select class="f" data-job-send="' + i + '" aria-label="Send ' + esc(row.job || 'these') + ' candidates to">' +
        people.map(function (p) { return '<option value="' + esc(p.value) + '"' + (p.value === row.sendTo ? ' selected' : '') + '>' + esc(p.label) + '</option>'; }).join('') +
        '</select></div>';
    }).join('');
    var jobs = !perJob ? '' : '<div class="job-list">' + (rows || '<p class="field-hint no-margin">No jobs without a manager yet. Upload a file, or add a job.</p>') + '</div>' +
      '<div><button type="button" class="btn btn-small" data-action="add-job">Add a job</button></div>';
    return section('nm-t', '4. Candidates with no hiring manager', 'They are never dropped. Choose whose list they go on.',
      '<fieldset class="plain"><legend class="field-label">Send them to</legend>' +
      radio('nomgr', 'noManager.sendTo', 'officeManager', s.noManager.sendTo, 'nm-om', 'Me (the office manager): ' + esc(s.company.officeManagerEmail), true) +
      radio('nomgr', 'noManager.sendTo', 'perJob', s.noManager.sendTo, 'nm-job', 'A chosen person for each job. Jobs not listed come to me.', true) + '</fieldset>' + jobs);
  }

  function alwaysOn() {
    return '<section aria-labelledby="ao-t" class="always-on"><h2 id="ao-t">5. Always on</h2>' +
      '<p class="sub sub-tight ink2">These keep candidates from going missing, so no setting can turn them off.</p><ul>' +
      '<li>Every row is counted. If the totals don\'t add up, Send is locked.</li>' +
      '<li>A status the tool doesn\'t know, or a missing, unreadable or impossible date, always goes to "Needs a check".</li>' +
      '<li>Exact copies of a row are always merged and reported.</li>' +
      '<li>A file needs a Status column, a Status date column, and a name or an email column.</li></ul></section>';
  }

  // v: { draft, jobRows, problems, problemIntro, saved, dirty, storageProblem }
  function advancedScreen(v) {
    var s = v.draft;
    return '<main class="page page-advanced stack-20">' +
      '<div><div class="crumbs"><button type="button" class="link link-muted" data-action="go" data-screen="settings">Settings</button> / Advanced</div>' +
      '<h1 class="h1-tight">Advanced settings</h1>' +
      '<p class="muted no-margin">For whoever sets up the tool. These decide how the file is read and how each candidate is judged. Usually set once.</p></div>' +
      '<div class="amber-bar"><span><strong>Changes here affect every run.</strong> Download a backup before you change anything.</span>' +
      '<button type="button" class="link link-amber" data-action="backup-download">Download a backup</button></div>' +
      readingSection(s) + matchingSection(s) + rulesSection(s) + noManagerSection(s, v.jobRows || []) + alwaysOn() +
      sv.saveArea(v, '<button type="button" class="btn" data-action="advanced-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary" data-action="settings-save">Save changes</button>') +
      '</main>';
  }

  return { advancedView: { advancedScreen: advancedScreen, jobRowsFor: jobRowsFor, FIELDS: FIELDS } };
});
