// Combining and checking settings. Used by the screens (saved changes on this
// computer), the command line (--settings file) and the tests.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Returns a new settings object: overrides win, objects merge key by key,
  // arrays (statuses, managers, column names) are replaced whole.
  function mergeSettings(base, overrides) {
    var result = copy(base);
    if (!isPlainObject(overrides)) return result;
    Object.keys(overrides).forEach(function (key) {
      var value = overrides[key];
      if (isPlainObject(value) && isPlainObject(result[key])) result[key] = mergeSettings(result[key], value);
      else if (value !== undefined) result[key] = copy(value);
    });
    return result;
  }

  function normalizeName(text) {
    return String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  // Checks run before settings are saved. Returns plain-English problems; empty means fine.
  function checkSettings(settings) {
    var problems = [];
    var stageByKey = {};
    (settings.stages || []).forEach(function (stage) {
      stageByKey[stage.key] = stage;
      var closed = stage.turn === 'closed';
      if (!closed && !(typeof stage.limitDays === 'number' && stage.limitDays >= 0)) {
        problems.push('The stage "' + stage.label + '" needs a day limit.');
      }
    });

    var seen = {};
    (settings.statuses || []).forEach(function (status) {
      [status.name].concat(status.aliases || []).forEach(function (spelling) {
        var key = normalizeName(spelling);
        if (!key) return;
        if (seen[key]) problems.push('"' + spelling + '" is used for both "' + seen[key] + '" and "' + status.name + '". Use each name once.');
        else seen[key] = status.name;
      });
      if (!stageByKey[status.stage]) problems.push('The status "' + status.name + '" needs a stage.');
    });

    var hasHired = (settings.statuses || []).some(function (s) { return s.stage === 'hired'; });
    var hasRejected = (settings.statuses || []).some(function (s) { return s.stage === 'rejected'; });
    if (!hasHired) problems.push('At least one status must mean Hired.');
    if (!hasRejected) problems.push('At least one status must mean Rejected.');

    var columns = settings.columns || {};
    if (!columns.status || !columns.status.length) problems.push('The Status column needs at least one name.');
    if ((!columns.name || !columns.name.length) && (!columns.email || !columns.email.length)) {
      problems.push('The name or email column needs at least one name.');
    }
    return problems;
  }

  return { mergeSettings: mergeSettings, checkSettings: checkSettings, normalizeName: normalizeName };
});
