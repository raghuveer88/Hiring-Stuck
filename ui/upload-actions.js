// What the Upload screen does: choose a file, change the date, and the
// first-visit "Set up once" card. Browser only; installed by ui/app.js.
// Owned by the send-upload-v2 worktree (see PLAN.md, Revision round 1).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  var SETUP_BOXES = ['setup-name', 'setup-email', 'setup-company'];

  // ctx: see ui/app.js (state, engine, render, rerun, focusById, needsSetup, saveYourDetails, skipSetup, ...)
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var engine = ctx.engine;

    // state.setupView: {} at first; { typed, problems, problem } after a bad email;
    // { done: true, ok, problem } once saved, which shows the "Saved" line in the card's place.
    function drawUpload() {
      var setupView = state.setupView || {};
      return ns.uploadView.uploadScreen({
        asOf: state.asOf,
        asOfLabel: engine.formatLong(state.asOf),
        isToday: state.asOf === engine.todayIso(),
        editing: state.editingDate,
        busyText: state.busyText,
        settingsProblem: state.storageProblem,
        setup: ctx.needsSetup() ? setupView : null,
        setupSaved: setupView.done ? setupView : null
      });
    }

    function drawError() {
      return ns.uploadView.errorScreen({ fatal: state.fatal, fileName: state.fileName, unexpected: state.unexpected });
    }

    // An empty date box keeps the date already in use.
    function useChosenDate() {
      var input = document.getElementById('as-of-input');
      var value = input ? input.value : '';
      state.editingDate = false;
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) state.asOf = value;
      if (state.table && value) return ctx.rerun();
      ctx.render();
    }

    function readSetup() {
      function value(id) { var el = document.getElementById(id); return el ? el.value : ''; }
      return { name: value('setup-name'), email: value('setup-email'), company: value('setup-company') };
    }

    function saveSetup() {
      var typed = readSetup();
      var outcome = ctx.saveYourDetails(typed);
      if (outcome.problems) {
        state.setupView = { typed: typed, problems: outcome.problems };
        ctx.render();
        ctx.focusById('setup-email');
        return;
      }
      state.setupView = { done: true, ok: outcome.ok, problem: outcome.problem };
      ctx.render();
    }

    function onKeydown(event) {
      var id = event.target.id;
      if (event.key !== 'Enter') return;
      if (id === 'as-of-input') { event.preventDefault(); useChosenDate(); }
      else if (SETUP_BOXES.indexOf(id) >= 0) { event.preventDefault(); saveSetup(); }
    }

    return {
      draws: { upload: drawUpload, error: drawError },
      onKeydown: onKeydown,
      // The "Saved" line belongs to the visit when she saved; a new file clears it.
      onNewFile: function () { state.setupView = {}; },
      actions: {
        'choose-file': function () { var input = document.getElementById('file-input'); if (input) input.click(); },
        'date-edit': function () { state.editingDate = true; ctx.render(); ctx.focusById('as-of-input'); },
        'date-cancel': function () { state.editingDate = false; ctx.render(); },
        'date-use': useChosenDate,
        'setup-save': saveSetup,
        'setup-skip': function () { state.setupView = {}; ctx.skipSetup(); ctx.render(); }
      }
    };
  }

  return { uiUploadActions: { install: install } };
});
