// Combining and checking settings. Used by the screens (saved changes on this
// computer), the command line (--settings file) and the tests.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize) {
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

  var SCORE_TARGET = 'assessmentDone';
  var NEEDED_CLOSED = { hired: 'Hired', rejected: 'Rejected' };
  var REASON_FIELDS = ['reason', 'action'];

  function has(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  // Settings saved before version 2 put "turn" on each stage and the reason and
  // next action on each status. Version 2 marks a closed stage with closed: true
  // and keeps the reason and next action on the stage.
  function needsUpgrade(settings) {
    return (settings.stages || []).some(function (stage) {
      return !!stage && (has(stage, 'turn') || typeof stage.closed !== 'boolean' ||
        typeof stage.reason !== 'string' || typeof stage.action !== 'string');
    });
  }

  // Returns version 2 settings. Settings already in version 2 come back as the
  // same object, untouched. defaults (optional) fill the reason and next action
  // of an old stage from the stage with the same key.
  function upgradeSettings(settings, defaults) {
    if (!isPlainObject(settings) || !needsUpgrade(settings)) return settings;
    var next = copy(settings);
    var model = {};
    ((defaults && defaults.stages) || []).forEach(function (stage) { model[stage.key] = stage; });
    var stageByKey = {};
    next.stages.forEach(function (stage) {
      var wasOld = has(stage, 'turn');
      if (typeof stage.closed !== 'boolean') stage.closed = stage.turn === 'closed';
      delete stage.turn;
      REASON_FIELDS.forEach(function (field) {
        if (typeof stage[field] !== 'string' || (wasOld && !stage[field])) stage[field] = (model[stage.key] || {})[field] || '';
      });
      stageByKey[stage.key] = stage;
    });
    (next.statuses || []).forEach(function (status) { moveReasonsToStage(status, stageByKey[status.stage]); });
    next.version = 2;
    return next;
  }

  // A status keeps its own reason or next action only when it differs from its stage's.
  function moveReasonsToStage(status, stage) {
    REASON_FIELDS.forEach(function (field) {
      if (!status[field]) { delete status[field]; return; }
      if (!stage) return;
      if (!stage[field]) stage[field] = status[field];
      if (status[field] === stage[field]) delete status[field];
    });
  }

  // A key for a stage the office manager adds: "stage1", "stage2", ...
  function newStageKey(settings) {
    var used = {};
    (settings.stages || []).forEach(function (stage) { used[stage.key] = true; });
    var n = 1;
    while (used['stage' + n]) n++;
    return 'stage' + n;
  }

  // A settings backup has at least one of these at its top level.
  var KNOWN_KEYS = ['version', 'company', 'managers', 'stages', 'statuses', 'columns', 'dateOrder', 'matching', 'rules', 'noManager', 'email'];
  function looksLikeSettings(parsed) {
    return isPlainObject(parsed) && Object.keys(parsed).some(function (k) { return KNOWN_KEYS.indexOf(k) >= 0; });
  }

  // An address the emails can be sent to: no spaces, commas or second "@" (so no "?bcc=" tricks).
  function isEmailAddress(text) {
    return /^[^\s@<>,;?]+@[^\s@<>,;?]+\.[^\s@<>,;?]+$/.test(normalize.normalizeEmail(text));
  }

  // The words in braces the emails fill in (src/email.js).
  var FILLED_IN = ['manager_first_name', 'manager_name', 'as_of_date', 'office_manager_name', 'company_name'];

  // Checks run before settings are saved, and on a --settings file. Returns
  // plain-English problems, each once; empty means fine.
  function checkSettings(raw) {
    var settings = upgradeSettings(raw);
    var problems = [];
    var stageByKey = checkStages(settings, problems);
    checkStatuses(settings, stageByKey, problems);
    checkColumns(settings, problems);
    checkNumbers(settings, problems);
    checkEmailWords(settings, problems);
    checkAddresses(settings, problems);
    return problems.filter(function (p, i) { return problems.indexOf(p) === i; });
  }

  var NUMBERS = [
    { key: 'considerClosingAfterDays', label: 'The "Suggest closing" box under Hiring stages', min: 1 },
    { key: 'lookAheadDays', label: '"How far ahead" for Coming up', min: 1 },
    { key: 'oldFileNoteDays', label: '"Warn me when the file looks old"', min: 1 }
  ];

  function isWholeNumber(value, min) {
    return typeof value === 'number' && Math.floor(value) === value && value >= min;
  }

  function checkNumbers(settings, problems) {
    var rules = settings.rules || {};
    NUMBERS.forEach(function (n) {
      if (!isWholeNumber(rules[n.key], n.min)) problems.push(n.label + ' needs a whole number of days, ' + n.min + ' or more.');
    });
  }

  function checkEmailWords(settings, problems) {
    var email = settings.email || {};
    var allowed = FILLED_IN.map(function (k) { return '{' + k + '}'; });
    [['subject', 'The subject'], ['opening', 'The opening line'], ['closing', 'The closing line']].forEach(function (part) {
      var unknown = [];
      String(email[part[0]] || '').replace(/\{(\w+)\}/g, function (whole, key) {
        if (FILLED_IN.indexOf(key) < 0 && unknown.indexOf(whole) < 0) unknown.push(whole);
        return whole;
      });
      if (unknown.length) {
        problems.push(part[1] + ' of the emails has ' + unknown.join(' and ') + ', which the tool can\'t fill in. It can fill in ' +
          allowed.slice(0, -1).join(', ') + ' and ' + allowed[allowed.length - 1] + '.');
      }
    });
  }

  function checkAddresses(settings, problems) {
    var company = settings.company || {};
    var mine = normalize.cleanDisplay(company.officeManagerEmail || '');
    if (mine && !isEmailAddress(mine)) problems.push('Your email, "' + mine + '", doesn\'t look like an email address.');
    var owners = {};
    (settings.managers || []).forEach(function (m) {
      var email = normalize.cleanDisplay(m.email || '');
      if (email && !isEmailAddress(email)) problems.push('The email for ' + (m.name || 'a manager') + ', "' + email + '", doesn\'t look like an email address.');
      var key = normalize.normalizeEmail(email);
      if (key) (owners[key] = owners[key] || { email: email, names: [] }).names.push(m.name || 'a manager');
    });
    // One slip of copy and paste would send one manager's list to another (QA-9).
    Object.keys(owners).forEach(function (key) {
      var o = owners[key];
      if (o.names.length < 2) return;
      problems.push(o.names.slice(0, -1).join(', ') + ' and ' + o.names[o.names.length - 1] + ' have the same email, ' + o.email +
        '. Each manager needs their own, so nobody gets another manager\'s list.');
    });
  }

  function checkStages(settings, problems) {
    var stageByKey = {};
    var names = {};
    var unnamed = false;
    (settings.stages || []).forEach(function (stage) {
      stageByKey[stage.key] = stage;
      var name = normalize.cleanDisplay(stage.label);
      var key = normalize.normalizeKey(name);
      if (!name) unnamed = true;
      else if (names[key]) problems.push('Two stages are called "' + name + '". Give each stage its own name.');
      names[key] = true;
      if (!stage.closed && !isWholeNumber(stage.limitDays, 0)) {
        problems.push('The stage "' + (name || 'with no name') + '" needs a day limit: a whole number of days, 0 or more.');
      }
      // An open stage's next action heads its group in each manager's email.
      if (!stage.closed && !normalize.cleanDisplay(stage.action || '')) {
        problems.push('The stage "' + (name || 'with no name') + '" needs a next action: it heads the list in each manager\'s email.');
      }
    });
    if (unnamed) problems.push('Every stage needs a name.');
    Object.keys(NEEDED_CLOSED).forEach(function (key) {
      var stage = stageByKey[key];
      if (!stage) problems.push('The ' + NEEDED_CLOSED[key] + ' stage is needed. Put it back with "Go back to the standard settings" or load a backup.');
      else if (!stage.closed) problems.push('The stage "' + stage.label + '" must stay closed, so those candidates are never listed as stuck.');
    });
    var rules = settings.rules || {};
    if (rules.scoreMeansDone !== false) {
      (rules.scoreStatuses || []).concat([SCORE_TARGET]).forEach(function (key) {
        if (!stageByKey[key]) problems.push('The score rule needs the stage it uses. Keep that stage, or turn the score rule off under Advanced.');
      });
    }
    return stageByKey;
  }

  function checkStatuses(settings, stageByKey, problems) {
    var seen = {};
    (settings.statuses || []).forEach(function (status) {
      [status.name].concat(status.aliases || []).forEach(function (spelling) {
        var key = normalize.normalizeKey(spelling);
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
  }

  function checkColumns(settings, problems) {
    var columns = settings.columns || {};
    if (!columns.status || !columns.status.length) problems.push('The Status column needs at least one name.');
    if ((!columns.name || !columns.name.length) && (!columns.email || !columns.email.length)) {
      problems.push('The name or email column needs at least one name.');
    }
  }

  return {
    mergeSettings: mergeSettings, checkSettings: checkSettings, upgradeSettings: upgradeSettings,
    newStageKey: newStageKey, SCORE_TARGET: SCORE_TARGET, looksLikeSettings: looksLikeSettings,
    isEmailAddress: isEmailAddress, FILLED_IN: FILLED_IN
  };
});
