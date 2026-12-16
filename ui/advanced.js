// The Advanced settings screen, for whoever sets the tool up: company, statuses and
// stages, column names, date order, matching, special rules, no-manager routing.
// Pure functions: settings in, HTML out.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./settings.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, settingsLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var sv = settingsLib.settingsView;

  var TURNS = [
    { turn: 'company', label: 'Company\'s turn' },
    { turn: 'candidate', label: 'Candidate\'s turn' },
    { turn: 'onPurpose', label: 'Waiting on purpose' },
    { turn: 'closed', label: 'Closed, never stuck' }
  ];

  var FIELDS = [
    { key: 'status', label: 'Status', needed: '<span class="chip chip-stuck">Required</span>' },
    { key: 'name', label: 'Candidate name', needed: 'A name or an email' },
    { key: 'email', label: 'Email', needed: 'A name or an email' },
    { key: 'statusDate', label: 'Status date', needed: 'Needed to count days' },
    { key: 'manager', label: 'Hiring manager', needed: 'Optional' },
    { key: 'job', label: 'Job title', needed: 'Optional' },
    { key: 'score', label: 'Assessment score', needed: 'Optional' },
    { key: 'phone', label: 'Phone', needed: 'Optional' }
  ];

  function radio(name, path, value, current, id, label) {
    return '<div class="opt"><input id="' + id + '" type="radio" name="' + name + '" data-bind="' + path + '" data-kind="raw" value="' + esc(value) + '"' +
      (current === value ? ' checked' : '') + '><label for="' + id + '">' + label + '</label></div>';
  }

  function select(path, options, current, label, attrs) {
    return '<select class="f" data-bind="' + esc(path) + '" data-kind="raw" aria-label="' + esc(label) + '"' + (attrs || '') + '>' +
      options.map(function (o) { return '<option value="' + esc(o.value) + '"' + (o.value === current ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') +
      '</select>';
  }

  function section(id, title, note, body) {
    return '<section aria-labelledby="' + id + '" class="card stack-16"><div><h2 id="' + id + '">' + title + '</h2>' +
      (note ? '<p class="sub sub-tight">' + note + '</p>' : '') + '</div>' + body + '</section>';
  }

  function companySection(s) {
    function field(id, label, path, type) {
      return '<div class="field"><label for="' + id + '" class="field-label">' + label + '</label>' + sv.input(path, 'text', sv.getPath(s, path), { id: id, type: type }) + '</div>';
    }
    return section('co-t', '1. Company', 'The office manager gets the "No manager" list and is named in every email.',
      '<div class="grid-3">' + field('co-name', 'Company name', 'company.name') + field('om-name', 'Office manager\'s name', 'company.officeManagerName') +
      field('om-email', 'Office manager\'s email', 'company.officeManagerEmail', 'email') + '</div>');
  }

  function statusRow(s, st, i) {
    var stageOptions = s.stages.map(function (g) { return { value: g.key, label: g.label }; });
    var k = sv.stageIndex(s, st.stage);
    var closed = sv.isClosedStage(s, st.stage);
    var who = st.name || 'this status';
    var nameCell = st.isNew
      ? sv.input('statuses.' + i + '.name', 'text', st.name, { label: 'Status name in the export', placeholder: 'Status as in the export' })
      : '<div class="status-name">' + esc(st.name) + '</div>';
    var spellings = closed && !(st.aliases || []).length && !st.isNew
      ? '<span class="muted small-13">No other spellings</span>'
      : sv.input('statuses.' + i + '.aliases', 'list', st.aliases, { label: 'Other spellings for ' + who, placeholder: 'None', cls: 'f-normal' });
    var stage = select('statuses.' + i + '.stage', stageOptions, st.stage, 'Stage for ' + who, ' data-redraw');
    if (closed) {
      return '<tr><th scope="row" class="strong top">' + nameCell + spellings + '</th><td class="top">' + stage + '</td>' +
        '<td class="top"><span class="muted">Never</span></td><td class="top"><span class="muted">Nothing: closed candidates are never on a list</span></td></tr>';
    }
    var limit = k >= 0
      ? '<div class="days">' + sv.input('stages.' + k + '.limitDays', 'limit', s.stages[k].limitDays, { label: 'Day limit for ' + who, min: 0, cls: 'f-days-sm' }) + '<span>days</span></div>'
      : '';
    return '<tr><th scope="row" class="strong top">' + nameCell + spellings + '</th>' +
      '<td class="top pad-34">' + stage + '</td><td class="top pad-34">' + limit + '</td>' +
      '<td class="top"><div class="told">' +
      '<label class="told-label">Reason' + sv.input('statuses.' + i + '.reason', 'text', st.reason, {}) + '</label>' +
      '<label class="told-label">Next action' + sv.input('statuses.' + i + '.action', 'text', st.action, {}) + '</label>' +
      '</div></td></tr>';
  }

  function stageChips(s) {
    return '<div class="stage-box"><div class="field-label">The stages a status can belong to</div><div class="grid-4 small-13">' +
      TURNS.map(function (t) {
        var chips = s.stages.filter(function (g) { return g.turn === t.turn; }).map(function (g) {
          var text = t.turn === 'onPurpose' ? g.label + ' (stuck after ' + g.limitDays + ' days)' : g.label;
          return '<span class="chip chip-turn-' + t.turn + '">' + esc(text) + '</span>';
        }).join('');
        return '<div class="turn-col"><span class="turn-title">' + t.label + '</span>' + chips + '</div>';
      }).join('') + '</div></div>';
  }

  function statusesSection(s) {
    return section('st-t', '2. Statuses and stages',
      'Every status this company uses, the stage it belongs to, and what managers are told. Names are matched ignoring capitals and extra spaces.',
      '<div class="rows-wrap rows-wrap-0"><table class="t"><thead><tr><th scope="col" style="width:24%">Status in the export, and other spellings</th>' +
      '<th scope="col" style="width:21%">Stage</th><th scope="col" style="width:10%">Stuck when over</th><th scope="col" style="width:45%">What the manager is told</th></tr></thead>' +
      '<tbody>' + s.statuses.map(function (st, i) { return statusRow(s, st, i); }).join('') + '</tbody></table></div>' +
      '<div class="add-row"><button type="button" class="btn btn-add-0" data-action="add-status">Add a status</button>' +
      '<span class="muted small">A new status found in a file can also be added from the Check screen.</span></div>' +
      stageChips(s) +
      '<div class="ink2 small"><strong>Checked before saving:</strong> every open stage has a day limit · each name and spelling is used once · at least one status is Hired and one is Rejected.</div>');
  }

  function readingSection(s) {
    var rows = FIELDS.map(function (f) {
      return '<tr><th scope="row" class="strong">' + f.label + '</th><td>' + f.needed + '</td><td>' +
        sv.input('columns.' + f.key, 'list', s.columns[f.key], { label: 'Names for ' + f.label }) + '</td></tr>';
    }).join('');
    return section('rf-t', '3. Reading the file',
      'The tool finds each column by its name, so the order of columns never matters. Capitals, spaces and punctuation are ignored.',
      '<table class="t"><thead><tr><th scope="col" style="width:20%">Field</th><th scope="col" style="width:22%">Needed?</th>' +
      '<th scope="col" style="width:58%">Column names the tool accepts</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="muted small">Any other column is ignored and named on the Check screen.</div>' +
      '<fieldset class="plain"><legend class="field-label">Date order, for dates like 11/12/2026</legend>' +
      radio('dates', 'dateOrder', 'monthFirst', s.dateOrder, 'd-us', '<strong>Month first</strong>: 11/12/2026 is 12 November (usual in the US)') +
      radio('dates', 'dateOrder', 'dayFirst', s.dateOrder, 'd-eu', '<strong>Day first</strong>: 11/12/2026 is 11 December') +
      '<div class="muted small">Dates like 2026-11-12 and 12 Nov 2026 are always read correctly.</div></fieldset>');
  }

  // The "same person" rule is fixed (PLAN 4.2), so the menu has its one choice and saves nothing.
  function matchingSection(s) {
    return section('mp-t', '4. Matching people and records', '',
      '<div class="grid-2"><div class="field"><label for="match" class="field-label">Treat rows as the same person when they share</label>' +
      '<select id="match" class="f"><option>The same email address (name and job if there\'s no email)</option></select>' +
      '<div class="muted small">Exact copies of a row are always merged and reported.</div></div>' +
      '<fieldset class="plain"><legend class="field-label">When one person has two records for the same job</legend>' +
      radio('conflict', 'matching.conflictKeep', 'newer', s.matching.conflictKeep, 'c-new', 'Keep the record with the newer status date') +
      radio('conflict', 'matching.conflictKeep', 'furtherAlong', s.matching.conflictKeep, 'c-far', 'Keep the record that is further along') +
      '<div class="muted small">Both records are always shown on the Check screen.</div></fieldset></div>' +
      sv.checkbox('matching.showAlsoApplied', s.matching.showAlsoApplied, 'also', 'Show "also applied for" when someone applied for more than one job'));
  }

  function rulesSection(s) {
    var r = s.rules;
    return section('sr-t', '5. Special rules', '',
      '<div class="rule-box">' + sv.checkbox('rules.scoreMeansDone', r.scoreMeansDone, 'score',
        '<strong>A score means the assessment is done.</strong> A candidate with a score but an earlier status is treated as "Assessment done" and flagged.') +
      '<div class="grid-2"><div class="field"><label for="s-reason" class="field-label">Reason shown</label>' + sv.input('rules.scoreReason', 'text', r.scoreReason, { id: 's-reason' }) + '</div>' +
      '<div class="field"><label for="s-action" class="field-label">Next action</label>' + sv.input('rules.scoreAction', 'text', r.scoreAction, { id: 's-action' }) + '</div></div></div>' +
      '<div class="grid-3 gap-24"><div class="field"><label for="close" class="field-label">Consider closing after</label>' +
      '<div class="days">' + sv.input('rules.considerClosingAfterDays', 'number', r.considerClosingAfterDays, { id: 'close', min: 1, cls: 'f-days' }) + '<span>days stuck</span></div>' +
      '<div class="muted small">Listed in their own section at the end of the email.</div></div>' +
      '<fieldset class="plain gap-8"><legend class="field-label">Count days as</legend>' +
      radio('days', 'rules.countDays', 'calendar', r.countDays, 'cal', 'Calendar days, weekends included') +
      radio('days', 'rules.countDays', 'working', r.countDays, 'work', 'Working days only') + '</fieldset>' +
      '<div class="field"><label for="oldfile" class="field-label">Old-file note</label>' +
      '<div class="days">' + sv.input('rules.oldFileNoteDays', 'number', r.oldFileNoteDays, { id: 'oldfile', min: 1, cls: 'f-days' }) + '<span>days</span></div>' +
      '<div class="muted small">Shown when the newest date in the file is this far before the date counted to.</div></div></div>');
  }

  // jobRows: [{ job, sendTo, isNew }]; sendTo '' means the office manager.
  function noManagerSection(s, jobRows) {
    var people = [{ value: '', label: 'The office manager' }].concat((s.managers || []).filter(function (m) { return m.name; }).map(function (m) { return { value: m.name, label: m.name }; }));
    var rows = jobRows.map(function (row, i) {
      var job = row.isNew
        ? '<input class="f" type="text" data-job-name="' + i + '" aria-label="Job title" placeholder="Job title as in the export" value="' + esc(row.job) + '">'
        : esc(row.job);
      return '<tr><th scope="row" class="medium">' + job + '</th><td><select class="f" data-job-send="' + i + '" aria-label="Send ' + esc(row.job || 'these') + ' candidates to">' +
        people.map(function (p) { return '<option value="' + esc(p.value) + '"' + (p.value === row.sendTo ? ' selected' : '') + '>' + esc(p.label) + '</option>'; }).join('') +
        '</select></td></tr>';
    }).join('');
    return section('nm-t', '6. Candidates with no hiring manager', 'They are never dropped. This decides whose list they go on.',
      '<fieldset class="plain"><legend class="field-label">Send them to</legend>' +
      radio('nomgr', 'noManager.sendTo', 'officeManager', s.noManager.sendTo, 'nm-om', 'The office manager') +
      radio('nomgr', 'noManager.sendTo', 'perJob', s.noManager.sendTo, 'nm-job', 'A chosen person for each job, and the office manager for any job not listed') + '</fieldset>' +
      (rows ? '<table class="t t-narrow"><thead><tr><th scope="col" style="width:45%">Job</th><th scope="col" style="width:55%">Send to</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '<div class="muted small">Used only with the second choice. <button type="button" class="link link-inline" data-action="add-job">Add a job</button></div>');
  }

  // v: { draft, jobRows, problems, problemIntro, saved, storageProblem }
  function advancedScreen(v) {
    var s = v.draft;
    return '<main class="page page-advanced stack-20">' +
      '<div><div class="crumbs"><button type="button" class="link link-muted" data-action="go" data-screen="settings">Settings</button> / Advanced</div>' +
      '<h1 class="h1-tight">Advanced settings</h1>' +
      '<p class="muted no-margin">For whoever sets the tool up for a company. These decide how the file is read and how each candidate is judged. Usually set once.</p></div>' +
      '<div class="amber-bar"><span><strong>Changes here affect every run.</strong> Download a backup before you change anything.</span>' +
      '<button type="button" class="link link-amber" data-action="backup-download">Download a backup</button></div>' +
      companySection(s) + statusesSection(s) + readingSection(s) + matchingSection(s) + rulesSection(s) + noManagerSection(s, v.jobRows || []) +
      '<section aria-labelledby="ao-t" class="always-on"><h2 id="ao-t">Always on</h2>' +
      '<p class="sub sub-tight ink2">These protect against candidates going missing, so no setting can turn them off.</p><ul>' +
      '<li>Every row is counted. If the totals don\'t add up, Send is locked.</li>' +
      '<li>Unknown statuses, and missing, unreadable or impossible dates, always go to "Needs a check".</li>' +
      '<li>Exact copies of a row are always merged and reported.</li>' +
      '<li>A file needs a Status column, and a name or an email column.</li></ul></section>' +
      sv.saveArea(v, '<button type="button" class="btn" data-action="advanced-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary" data-action="settings-save">Save changes</button>') +
      '</main>';
  }

  return { advancedView: { advancedScreen: advancedScreen, FIELDS: FIELDS } };
});
