// Placeholder from main: the Candidates table (filters, search, pages) and the grouped tables under Things to know.
// Owned by the check-v2 worktree (see PLAN.md, Revision round 1), which fills it in.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';
  return { uiCheckTables: {} };
});
