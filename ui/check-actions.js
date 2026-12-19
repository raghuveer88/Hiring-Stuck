// What the Check screen does: filter and search the Candidates table, turn its
// pages, save the managers' emails and the stages picked for new statuses, and
// remember which cards are open. Browser only; installed by ui/app.js.
// The view state lives in state.checkView. Owned by the check-v2 worktree (see PLAN.md, section 8).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  function freshView() {
    return {
      filter: 'all', search: '', page: 0,
      typed: { emails: {}, stages: {} }, problems: { emails: {} },
      emailsSaved: false, emailsProblem: '', stagesSaved: false, stagesProblem: '',
      dateOrderSwitched: '', dateOrderProblem: '',
      openCards: {}, cardLimits: {}
    };
  }

  // ctx: see ui/app.js (ns, state, engine, render, rerun, saveFixes, app, ...)
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var engine = ctx.engine;
    state.checkView = freshView();

    // The rows of the table are built once for each result, not on every redraw.
    var cache = { result: null, prepared: null };
    function prepared() {
      if (cache.result !== state.result) {
        cache.result = state.result;
        cache.prepared = ns.uiCheckTables.prepare(state.result, state.table);
      }
      return cache.prepared;
    }

    function draw() {
      return ns.checkView.checkScreen({
        result: state.result,
        settings: state.settings,
        dates: engine,
        asOfIsToday: state.result.asOf === engine.todayIso(),
        datePicked: state.datePicked,
        editingDate: state.editingDate,
        dateProblem: state.dateProblem,
        fileNote: state.fileNote,
        sentSoFar: ns.sendView.sentSoFarText(state.result, state.settings, state.sent, state.earlier),
        view: state.checkView,
        backupTip: state.backupTip,
        storageProblem: state.storageProblem,
        table: state.table,
        prepared: prepared()
      });
    }

    function find(selector) {
      return ctx.app.querySelector(selector);
    }

    function focusOn(selector) {
      var el = find(selector);
      if (el) el.focus();
      return el;
    }

    // After a total or a page is chosen: move to the top of the Candidates table.
    function showCandidates() {
      var heading = find('#cand-title');
      if (!heading) return;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
    }

    // A total button: choose its rows, or (pressed again) show every row. A chip: the same, staying on the chip.
    function chooseFilter(el) {
      var view = state.checkView;
      var filter = el.getAttribute('data-filter');
      var fromTotal = el.getAttribute('data-from') === 'total';
      if (fromTotal && view.filter === filter) filter = 'all';
      view.filter = filter;
      view.page = 0;
      ctx.render();
      if (fromTotal) showCandidates();
      else focusOn('.filter-chip[data-filter="' + filter + '"]');
    }

    function turnPage(el) {
      state.checkView.page = Number(el.getAttribute('data-page')) || 0;
      ctx.render();
      showCandidates();
    }

    // Redraws while she types, keeping the focus and the caret where they were.
    function search(el, event) {
      state.checkView.search = el.value;
      state.checkView.page = 0;
      if (event && event.isComposing) return;
      var start = el.selectionStart;
      var end = el.selectionEnd;
      ctx.render();
      var box = find('#cand-search');
      if (!box) return;
      box.focus({ preventScroll: true });
      box.setSelectionRange(start, end);
    }

    function clearSearch() {
      state.checkView.search = '';
      state.checkView.page = 0;
      ctx.render();
      focusOn('#cand-search');
    }

    function showMoreRows(el) {
      var key = el.getAttribute('data-card');
      var view = state.checkView;
      view.cardLimits[key] = (view.cardLimits[key] || ns.uiCheckTables.STEP) + ns.uiCheckTables.STEP;
      view.openCards[key] = true;
      ctx.render();
      if (!focusOn('[data-card="' + key + '"] [data-action="check-note-more"]')) focusOn('[data-card="' + key + '"] > summary');
    }

    function readAll(attribute) {
      var values = {};
      ctx.app.querySelectorAll('[' + attribute + ']').forEach(function (el) { values[el.getAttribute(attribute)] = el.value; });
      return values;
    }

    // Typed emails are checked first: one that looks wrong shows its sentence and nothing is saved.
    // -> true when they were saved (or saving was blocked, which the card then says).
    function storeEmails() {
      var view = state.checkView;
      var typed = readAll('data-list-email');
      var outcome = ctx.saveFixes({ emails: typed, stages: {} });
      view.typed.emails = typed;
      if (outcome.emailProblems) {
        view.problems.emails = outcome.emailProblems;
        view.emailsSaved = false;
        view.emailsProblem = '';
        ctx.render();
        focusOn('[data-list-email][aria-invalid="true"]');
        return false;
      }
      view.problems.emails = {};
      view.emailsSaved = outcome.ok;
      view.emailsProblem = outcome.ok ? '' : outcome.problem;
      view.typed.emails = {};
      ctx.rerun();
      return outcome.ok;
    }

    function saveEmails() {
      if (storeEmails()) focusOn('[data-action="check-save-emails"]');
    }

    // Settings, scrolled to Hiring stages, where a stage for a new status can be added.
    function openStages() {
      ctx.goTo('settings');
      state.settingsView.active = 'stages'; // so the side menu marks Hiring stages
      ctx.render();
      var heading = document.getElementById('st-title');
      if (!heading) return;
      heading.setAttribute('tabindex', '-1');
      heading.scrollIntoView({ block: 'start' });
      heading.focus({ preventScroll: true });
    }

    // Next and Start over: addresses typed but not saved yet are saved on the way, so
    // none is lost (R2-15). One that looks wrong, or a save the browser blocked, keeps her here to see why.
    function keepTypedEmails() {
      return !Object.keys(state.checkView.typed.emails).length || storeEmails();
    }

    function startOver() {
      if (keepTypedEmails()) ctx.startOver();
    }

    function next() {
      if (!keepTypedEmails()) return;
      ctx.goTo('send');
    }

    function saveStages() {
      var view = state.checkView;
      var stages = readAll('data-new-status');
      if (!Object.keys(stages).some(function (status) { return stages[status]; })) {
        view.stagesSaved = false;
        view.stagesProblem = 'Pick a stage first, then save.';
        ctx.render();
        focusOn('[data-new-status]');
        return;
      }
      var outcome = ctx.saveFixes({ emails: {}, stages: stages });
      view.typed.stages = stages;
      view.stagesSaved = outcome.ok;
      view.stagesProblem = outcome.ok ? '' : (outcome.problem || '');
      ctx.rerun();
      if (focusOn('[data-action="check-save-stages"]')) return;
      var heading = find('#new-status-title');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus(); }
    }

    // The card at the top: "This file seems to write dates day first … Read dates day first".
    // Saved like the Upload choice, then the file is read again.
    function switchDateOrder(el) {
      var order = el.getAttribute('data-order');
      var outcome = ctx.setDateOrder(order);
      var view = state.checkView;
      view.dateOrderSwitched = order;
      view.dateOrderProblem = outcome.ok || outcome.problem === state.storageProblem ? '' : outcome.problem;
      ctx.rerun();
      focusOn('#date-order-note');
    }

    return {
      draw: draw,
      onInput: function (el, event) {
        if (el.id === 'cand-search') return search(el, event);
        if (!el.hasAttribute('data-list-email')) return;
        state.checkView.typed.emails[el.getAttribute('data-list-email')] = el.value;
        // The hint under the box follows what she types, without a redraw that would move the caret.
        var hint = document.getElementById(el.id + '-missing');
        if (hint && hint.lastChild) hint.lastChild.nodeValue = ns.checkView.missingHint(el.value);
      },
      onChange: function (el) {
        if (el.hasAttribute('data-new-status')) state.checkView.typed.stages[el.getAttribute('data-new-status')] = el.value;
      },
      // Remember which cards are open, so they stay open when the screen is redrawn.
      onToggle: function (el) {
        if (el.matches && el.matches('details[data-card]')) state.checkView.openCards[el.getAttribute('data-card')] = el.open;
      },
      // Enter in an email box saves, as a form would; in the date box it uses the date.
      onKeydown: function (event) {
        var el = event.target;
        if (event.key !== 'Enter' || !el.hasAttribute) return;
        if (el.hasAttribute('data-list-email')) { event.preventDefault(); saveEmails(); }
        if (el.id === 'as-of-input') { event.preventDefault(); var use = find('[data-action="date-use"]'); if (use) use.click(); }
      },
      onNewFile: function () {
        state.checkView = freshView();
        cache.result = null;
        cache.prepared = null;
      },
      actions: {
        'check-filter': chooseFilter,
        'check-page': turnPage,
        'check-clear-search': clearSearch,
        'check-note-more': showMoreRows,
        'check-save-emails': saveEmails,
        'check-next': next,
        'check-start-over': startOver,
        'check-open-stages': openStages,
        'check-save-stages': saveStages,
        'date-order-switch': switchDateOrder
      }
    };
  }

  return { uiCheckActions: { install: install, freshView: freshView } };
});
