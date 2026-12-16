// What the Settings and Advanced screens do: keep a draft while she types, save it
// (after checkSettings), back up, load and reset. Browser only; installed by ui/app.js.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  // ctx: { ns, state, engine, render, goTo, app, root, applySettings, rerun, download }
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var sv = ns.settingsView;
    var messages = ns.messages;

    function startDraft() {
      state.draft = copy(state.settings);
      state.jobRows = jobRowsFor(state.settings);
      state.settingsView = {};
    }

    // Jobs with no manager in the loaded file, plus any already given a person, A to Z.
    function jobRowsFor(settings) {
      var perJob = settings.noManager.perJob || {};
      var jobs = Object.keys(perJob);
      (state.result ? state.result.records : []).forEach(function (r) {
        if (!r.manager && r.job && jobs.indexOf(r.job) < 0) jobs.push(r.job);
      });
      return jobs.sort().map(function (job) { return { job: job, sendTo: perJob[job] || '' }; });
    }

    function isDirty() {
      return JSON.stringify(state.draft) !== JSON.stringify(state.settings) ||
        JSON.stringify(state.jobRows) !== JSON.stringify(jobRowsFor(state.settings));
    }

    function confirmLeave() {
      return !isDirty() || ctx.root.confirm('Your changes aren\'t saved yet. Leave without saving them?');
    }

    // Called by goTo: entering the settings from a step remembers where to come back to.
    function beforeGoTo(next, current) {
      var inSettings = current === 'settings' || current === 'advanced';
      var toSettings = next === 'settings' || next === 'advanced';
      if (toSettings && !inSettings) { state.returnTo = current; startDraft(); }
      if (toSettings) state.settingsView = { active: state.settingsView && state.settingsView.active };
    }

    // A file that could not be used may work after a settings change (a new column name).
    function placeToReturnTo() {
      if (state.returnTo === 'error' && state.result) return 'check';
      return state.returnTo || 'upload';
    }

    function viewModel() {
      var v = state.settingsView || {};
      return {
        draft: state.draft, jobRows: state.jobRows, hasOverrides: Object.keys(state.overrides).length > 0,
        storageProblem: v.storageProblem || state.storageProblem, problems: v.problems, problemIntro: v.problemIntro,
        saved: v.saved, backupProblem: v.backupProblem, active: v.active
      };
    }

    // ---------- typing in the boxes ----------

    function onField(el, eventType) {
      if (el.hasAttribute('data-job-name')) { state.jobRows[+el.getAttribute('data-job-name')].job = el.value; return; }
      if (el.hasAttribute('data-job-send')) { state.jobRows[+el.getAttribute('data-job-send')].sendTo = el.value; return; }
      var path = el.getAttribute('data-bind');
      if (!path) return;
      var kind = el.getAttribute('data-kind');
      if (el.type === 'radio' && !el.checked) return;
      var raw = el.type === 'checkbox' ? el.checked : el.value;
      // Text keeps exactly what she typed until saving, so spaces are not lost mid-word.
      var value = kind === 'text' || kind === 'list' ? raw : sv.readValue(kind, raw, sv.getPath(state.draft, path));
      sv.setPath(state.draft, path, value);
      if (eventType === 'change') afterChange(el, path, value);
    }

    function afterChange(el, path, value) {
      if (el.hasAttribute('data-redraw')) return ctx.render();
      // Two statuses in one stage share a limit: show the new number in every box for it.
      ctx.app.querySelectorAll('[data-bind="' + path + '"][data-kind="limit"], [data-bind="' + path + '"][data-kind="number"]').forEach(function (box) {
        box.value = value === null ? '' : value;
      });
    }

    // ---------- saving ----------

    // The draft as settings: text cleaned, list boxes split, blank new rows left out.
    function finished() {
      var s = copy(state.draft);
      s.managers = sv.tidyManagers(s.managers.map(function (m) { return cleanRow(m, ['name', 'email']); }));
      s.statuses = s.statuses.filter(function (st) { return !st.isNew || ns.cleanDisplay(st.name); }).map(function (st) {
        var row = cleanRow(st, ['name', 'reason', 'action']);
        delete row.isNew;
        return row;
      });
      ['name', 'officeManagerName', 'officeManagerEmail'].forEach(function (k) { s.company[k] = ns.cleanDisplay(s.company[k]); });
      ['subject', 'opening', 'closing'].forEach(function (k) { s.email[k] = ns.cleanDisplay(s.email[k]); });
      ['scoreReason', 'scoreAction'].forEach(function (k) { s.rules[k] = ns.cleanDisplay(s.rules[k]); });
      Object.keys(s.columns).forEach(function (k) { s.columns[k] = asList(s.columns[k]); });
      s.noManager.perJob = {};
      state.jobRows.forEach(function (row) {
        var job = ns.cleanDisplay(row.job);
        if (job && row.sendTo) s.noManager.perJob[job] = row.sendTo;
      });
      return s;
    }

    function asList(value) { return Array.isArray(value) ? value : sv.splitList(value); }

    function cleanRow(row, textKeys) {
      var out = copy(row);
      textKeys.forEach(function (k) { out[k] = ns.cleanDisplay(out[k]); });
      out.aliases = asList(out.aliases || []);
      return out;
    }

    function emailProblems(s) {
      var problems = [];
      s.managers.forEach(function (m) {
        var checked = ns.uiStore.checkEmail(m.email);
        if (checked.problem) problems.push(checked.problem); else m.email = checked.email;
      });
      var office = ns.uiStore.checkEmail(s.company.officeManagerEmail);
      if (office.problem) problems.push(office.problem); else s.company.officeManagerEmail = office.email;
      return problems;
    }

    function useSettings(next, view) {
      var problems = emailProblems(next);
      var outcome = problems.length ? { ok: false, problems: [] } : ctx.applySettings(next);
      problems = problems.concat(outcome.problems || []);
      if (problems.length) {
        state.settingsView = Object.assign({}, view, { problems: problems, problemIntro: messages.ui.settingsProblems() });
        ctx.render();
        var box = ctx.app.querySelector('.save-problems');
        if (box) box.scrollIntoView({ block: 'center' });
        return;
      }
      startDraft();
      state.settingsView = Object.assign({}, view, { saved: outcome.ok, storageProblem: outcome.problem });
      if (state.table) ctx.rerun(); else ctx.render();
    }

    function save() {
      useSettings(finished(), { active: state.settingsView.active });
    }

    function backupFileName() {
      return 'stuck-candidates-settings-' + ctx.engine.todayIso() + '.json';
    }

    function loadBackup(file) {
      file.text().then(function (text) {
        var read = ns.uiStore.readBackup(text, file.name, ns.defaultSettings);
        if (read.problem) {
          state.settingsView = { backupProblem: read.problem };
          return ctx.render();
        }
        useSettings(read.settings, {});
      }).catch(ctx.showUnexpected);
    }

    function reset() {
      var sure = ctx.root.confirm('Go back to the settings in settings.js? The changes saved on this computer will be removed. ' +
        'Download a backup first if you might want them again.');
      if (sure) useSettings(copy(ns.defaultSettings), {});
    }

    function addRow(list, row, focusSelector) {
      list.push(row);
      ctx.render();
      var boxes = ctx.app.querySelectorAll(focusSelector);
      if (boxes.length) boxes[boxes.length - 1].focus();
    }

    return {
      draws: {
        settings: function () { return sv.settingsScreen(viewModel()); },
        advanced: function () { return ns.advancedView.advancedScreen(viewModel()); }
      },
      beforeGoTo: beforeGoTo,
      onField: onField,
      onBackupFile: loadBackup,
      actions: {
        'leave-settings': function () { if (confirmLeave()) ctx.goTo(placeToReturnTo()); },
        'advanced-cancel': function () { if (confirmLeave()) { startDraft(); ctx.goTo('settings'); } },
        'settings-save': save,
        'settings-reset': reset,
        'settings-jump': function (el) {
          var target = el.getAttribute('data-target');
          state.settingsView.active = target;
          ctx.render();
          var section = document.getElementById(target);
          if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
        'backup-download': function () { ctx.download(ns.uiStore.backupText(state.settings), backupFileName(), 'application/json'); },
        'backup-load': function () { var input = document.getElementById('backup-input'); if (input) input.click(); },
        'add-manager': function () { addRow(state.draft.managers, { name: '', aliases: [], email: '', isNew: true }, '[data-bind$=".name"]'); },
        'add-status': function () {
          addRow(state.draft.statuses, { name: '', aliases: [], stage: 'new', reason: '', action: '', isNew: true }, '[data-bind^="statuses."][data-bind$=".name"]');
        },
        'add-job': function () { addRow(state.jobRows, { job: '', sendTo: '', isNew: true }, '[data-job-name]'); }
      }
    };
  }

  return { uiSettingsActions: { install: install } };
});
