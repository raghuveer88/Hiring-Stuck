// What the Check screen does: save the managers' emails and the stages picked
// for new statuses, and remember which notes are open. Browser only; installed by ui/app.js.
// Owned by the check-v2 worktree (see PLAN.md, Revision round 1).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // ctx: see ui/app.js (state, engine, render, app, saveFixes, ...)
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var engine = ctx.engine;

    function draw() {
      return ns.checkView.checkScreen({
        result: state.result,
        settings: state.settings,
        dates: engine,
        asOfIsToday: state.result.asOf === engine.todayIso(),
        fixView: state.fixView,
        openNotes: state.openNotes
      });
    }

    function readFixInputs() {
      var typed = { emails: {}, stages: {} };
      ctx.app.querySelectorAll('[data-fix-email]').forEach(function (el) { typed.emails[el.getAttribute('data-fix-email')] = el.value; });
      ctx.app.querySelectorAll('[data-fix-status]').forEach(function (el) { typed.stages[el.getAttribute('data-fix-status')] = el.value; });
      return typed;
    }

    function saveFixFirst() {
      var typed = readFixInputs();
      var outcome = ctx.saveFixes(typed);
      if (outcome.emailProblems) {
        state.fixView = { typed: typed, problems: { emails: outcome.emailProblems } };
        ctx.render();
        var invalid = ctx.app.querySelector('[aria-invalid="true"]');
        if (invalid) invalid.focus();
        return;
      }
      state.fixView = { typed: typed, saved: outcome.ok, saveProblem: outcome.problem };
      ctx.rerun();
    }

    return {
      draw: draw,
      // Remember which "Show rows" lists are open, so they stay open when the screen is redrawn.
      onToggle: function (el) {
        if (el.matches && el.matches('details[data-note]')) state.openNotes[el.getAttribute('data-note')] = el.open;
      },
      actions: {
        'save-fix': saveFixFirst
      }
    };
  }

  return { uiCheckActions: { install: install } };
});
