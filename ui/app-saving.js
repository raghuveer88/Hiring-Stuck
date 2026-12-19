// Saving settings, for every screen: checks them, saves what differs from
// settings.js, keeps what another tab saved meanwhile, and saves the small
// page preferences. Browser only; installed by ui/app.js.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // env: { ns, state, storage, root (the window), render, rerun }
  function install(env) {
    var ns = env.ns;
    var state = env.state;
    var storage = env.storage;
    var messages = ns.messages;

    // Checks, saves the overrides and uses the new settings. Even when saving fails,
    // the new settings work until the page is closed (the message says so).
    function applySettings(next) {
      var problems = ns.checkSettings(next);
      if (problems.length) return { ok: false, problems: problems, problem: messages.ui.settingsProblems() };
      var overrides = ns.uiStore.diffSettings(ns.defaultSettings, withOtherTabs(next));
      var saving = ns.uiStore.save(storage, overrides);
      state.overrides = overrides;
      state.settings = ns.uiStore.combine(ns.defaultSettings, overrides);
      if (saving.ok) state.savedSettings = state.settings;
      state.storageProblem = saving.problem;
      return saving;
    }

    function problemText(outcome) {
      return outcome.problems ? outcome.problem + ' ' + outcome.problems.join(' ') : outcome.problem;
    }

    // ---------- two tabs (QA-5) ----------

    function savedNow() {
      var saved = ns.uiStore.load(storage);
      return saved.problem ? null : ns.uiStore.combine(ns.defaultSettings, saved.overrides);
    }

    // Another tab may have saved since this one last read the settings: its changes
    // are kept, with this tab's on top. If the two can't be combined, this tab's win.
    // The base is what storage held when this tab last read or saved it, not what this
    // tab is using: after a save that failed (storage full), her unsaved changes are
    // hers, not another tab's clearing them (R2-2).
    function withOtherTabs(next) {
      var fresh = savedNow();
      if (!fresh) return next;
      var merged = ns.uiStore.rebase(state.savedSettings || state.settings, next, fresh);
      return ns.checkSettings(merged).length ? next : merged;
    }

    // Another tab saved: use its settings here too. An open Settings draft keeps her
    // unsaved changes on top. Nothing is redrawn under her while she is typing.
    function onOtherTabSaved(event) {
      if (event.key === ns.uiStore.PREFS_KEY) { state.prefs = ns.uiStore.loadPrefs(storage); return; }
      if (event.key !== ns.uiStore.KEY && event.key !== null) return;
      var fresh = savedNow();
      if (!fresh) return;
      if (state.draft) state.draft = ns.uiStore.rebase(state.settings, state.draft, fresh);
      state.overrides = ns.uiStore.diffSettings(ns.defaultSettings, fresh);
      state.settings = fresh;
      state.savedSettings = fresh;
      var active = env.root.document && env.root.document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
      if (state.table && state.result) env.rerun(); else env.render();
    }

    // ---------- what the screens save ----------

    function setPrefs(patch) {
      state.prefs = Object.assign({}, state.prefs, patch);
      var saving = ns.uiStore.savePrefs(storage, state.prefs);
      if (!saving.ok) state.storageProblem = saving.problem;
    }

    // The Upload choice and the Check card's button (DEFINITION decision 12). Only she changes it.
    function setDateOrder(order) {
      var next = Object.assign({}, state.settings, { dateOrder: order === 'dayFirst' ? 'dayFirst' : 'monthFirst' });
      var outcome = applySettings(next);
      return { ok: outcome.ok, problem: problemText(outcome) };
    }

    // Manager emails and the stages picked for new statuses, from Check or Send.
    // typed: { emails: { 'Dana Wu': 'text' }, stages: { 'Phone Screen': 'new' } }
    // -> { ok, problem } or { ok: false, emailProblems: { name: sentence } }, saving nothing.
    // The caller runs the file again (ctx.rerun) so the lists pick up the change.
    function saveFixes(typed) {
      var fixes = { emails: {}, stages: typed.stages || {} };
      var emailProblems = {};
      var bad = false;
      Object.keys(typed.emails || {}).forEach(function (name) {
        var checked = ns.uiStore.checkEmail(typed.emails[name]);
        if (checked.problem) { emailProblems[name] = checked.problem; bad = true; } else fixes.emails[name] = checked.email;
      });
      if (bad) return { ok: false, emailProblems: emailProblems };
      var outcome = applySettings(ns.uiStore.applyFixFirst(state.settings, fixes));
      var addedEmail = Object.keys(fixes.emails).some(function (name) { return !!fixes.emails[name]; });
      if (outcome.ok && addedEmail && !state.prefs.backupSuggested) {
        state.backupTip = true;
        setPrefs({ backupSuggested: true });
      }
      return { ok: outcome.ok, problem: problemText(outcome) };
    }

    // Her name, email and company, from the first-visit card.
    // -> { ok, problem } or { ok: false, problems: { email: sentence } }.
    function saveYourDetails(details) {
      var applied = ns.uiStore.applyYourDetails(state.settings, details);
      if (applied.empty) return { ok: false, empty: true };
      if (applied.problems) return { ok: false, problems: applied.problems };
      var outcome = applySettings(applied.settings);
      setPrefs({ setupDone: true });
      return { ok: outcome.ok, problem: problemText(outcome) };
    }

    return {
      applySettings: applySettings, setDateOrder: setDateOrder, saveFixes: saveFixes, saveYourDetails: saveYourDetails,
      setPrefs: setPrefs, onOtherTabSaved: onOtherTabSaved
    };
  }

  return { uiSaving: { install: install } };
});
