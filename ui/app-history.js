// The browser's Back and Forward buttons move between the steps, and closing or
// reloading the page asks first while some lists aren't marked as sent and the
// ticks couldn't be kept in this browser (QA-10, revision 2). When they are kept,
// nothing is lost: the same file brings them back.
// Browser only; installed by ui/app.js.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // env: { ns, root (the window), state, show(screen), canLeave(), guarded(fn) }
  function install(env) {
    var ns = env.ns;
    var state = env.state;
    var history = env.root.history;

    // Each step is an entry in the browser's history, without changing the address,
    // so it works on a page opened from disk.
    function remember(screen, replace) {
      try {
        if (replace) history.replaceState({ stuckScreen: screen }, '');
        else history.pushState({ stuckScreen: screen }, '');
      } catch (error) {
        if (env.root.console) env.root.console.error('Stuck candidates: the browser\'s Back button could not be set up', error);
      }
    }

    // Back from Settings with unsaved changes asks first, as the page's own button does.
    function onPopState(event) {
      var screen = event.state && event.state.stuckScreen;
      if (!screen || screen === state.screen) return;
      if (!env.canLeave()) { remember(state.screen); return; }
      env.show(screen);
    }

    function unsentLists() {
      return state.result ? ns.sendView.unsentCount(state.result, state.settings, state.sent) : 0;
    }

    // The browser shows its own "Leave this page?" words; the page can't change them.
    function onBeforeUnload(event) {
      if (!ns.sendView.shouldWarnOnLeave(unsentLists(), state.sendLogKept !== false)) return;
      event.preventDefault();
      event.returnValue = '';
    }

    env.root.addEventListener('popstate', env.guarded(onPopState));
    env.root.addEventListener('beforeunload', onBeforeUnload);
    remember(state.screen, true);
    return { remember: remember, unsentLists: unsentLists };
  }

  return { uiHistory: { install: install } };
});
