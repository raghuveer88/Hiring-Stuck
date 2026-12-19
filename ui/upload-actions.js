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
      if (!state.datePicked) state.asOf = engine.todayIso();
      return ns.uploadView.uploadScreen({
        asOf: state.asOf,
        asOfLabel: engine.formatLong(state.asOf),
        isToday: state.asOf === engine.todayIso(),
        editing: state.editingDate,
        dateProblem: state.dateProblem,
        dateOrder: state.settings.dateOrder,
        dateOrderProblem: state.dateOrderProblem,
        busyText: state.busyText,
        settingsProblem: state.storageProblem,
        setup: ctx.needsSetup() ? setupView : null,
        setupSaved: setupView.done ? setupView : null
      });
    }

    function drawError() {
      return ns.uploadView.errorScreen({ fatal: state.fatal, fileName: state.fileName, unexpected: state.unexpected });
    }

    // An empty box stays open with a message; a date she picks is kept for this visit.
    function useChosenDate() {
      var input = document.getElementById('as-of-input');
      var value = input ? input.value : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        state.dateProblem = ns.messages.ui.emptyDate();
        ctx.render();
        ctx.focusById('as-of-input');
        return;
      }
      state.editingDate = false;
      state.dateProblem = '';
      state.asOf = value;
      state.datePicked = true;
      if (state.table) return ctx.rerun();
      ctx.render();
    }

    function editDate(editing) {
      state.editingDate = editing;
      state.dateProblem = '';
      ctx.render();
      if (editing) ctx.focusById('as-of-input');
    }

    function readSetup() {
      function value(id) { var el = document.getElementById(id); return el ? el.value : ''; }
      return { name: value('setup-name'), email: value('setup-email'), company: value('setup-company') };
    }

    function saveSetup() {
      var typed = readSetup();
      var outcome = ctx.saveYourDetails(typed);
      // Nothing typed: nothing is saved, and the card stays (R2-16).
      if (outcome.empty) {
        state.setupView = { typed: typed, problem: ns.messages.ui.setupEmpty() };
        ctx.render();
        ctx.focusById('setup-name');
        return;
      }
      if (outcome.problems) {
        state.setupView = { typed: typed, problems: outcome.problems };
        ctx.render();
        ctx.focusById('setup-email');
        return;
      }
      state.setupView = { done: true, ok: outcome.ok, problem: outcome.problem };
      ctx.render();
    }

    // "Dates in my file are written": saved at once; a file already read is read again.
    function onChange(target) {
      if (target.name !== 'date-order') return;
      var outcome = ctx.setDateOrder(target.value);
      // A blocked browser is already told at the top of the screen.
      state.dateOrderProblem = outcome.ok || outcome.problem === state.storageProblem ? '' : outcome.problem;
      if (state.table) ctx.rerun(); else ctx.render();
      ctx.focusById(target.id);
    }

    // The card goes away; the keyboard moves on to "Choose a file", not to the top (QA-12).
    function skipSetup() {
      state.setupView = {};
      ctx.skipSetup();
      ctx.render();
      var choose = ctx.app.querySelector('.dropzone-button');
      if (choose) choose.focus();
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
      onChange: onChange,
      // The "Saved" line belongs to the visit when she saved; a new file clears it.
      onNewFile: function () { state.setupView = {}; state.dateOrderProblem = ''; },
      actions: {
        'choose-file': function () { var input = document.getElementById('file-input'); if (input) input.click(); },
        'date-edit': function () { editDate(true); },
        'date-cancel': function () { editDate(false); },
        'date-use': useChosenDate,
        'setup-save': saveSetup,
        'setup-skip': skipSetup
      }
    };
  }

  return { uiUploadActions: { install: install } };
});
