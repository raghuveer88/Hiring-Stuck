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

  // The parts a settings backup is made of, and what each one is.
  var PARTS = {
    version: 'number', company: 'object', managers: 'list', stages: 'list', statuses: 'list', columns: 'object',
    dateOrder: 'text', matching: 'object', rules: 'object', noManager: 'object', email: 'object'
  };

  function isPart(kind, value) {
    if (kind === 'list') return Array.isArray(value);
    if (kind === 'object') return isPlainObject(value);
    if (kind === 'text') return typeof value === 'string';
    return typeof value === 'number';
  }

  // A backup from this tool, or a file with some of its parts (the command line's
  // --settings): nothing else at the top, and each part of the right kind. Another
  // program's JSON is refused, even one with a "version" (R2-4, R2-21).
  function isSettingsBackup(parsed) {
    if (!isPlainObject(parsed)) return false;
    var keys = Object.keys(parsed);
    return keys.length > 0 && keys.every(function (k) { return has(PARTS, k) && isPart(PARTS[k], parsed[k]); });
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
    checkSpellings(settings, problems);
    return problems.filter(function (p, i) { return problems.indexOf(p) === i; });
  }

  var NUMBERS = [
    { key: 'considerClosingAfterDays', label: 'The "Suggest closing" box under Hiring stages', min: 1 },
    { key: 'lookAheadDays', label: '"How far ahead" for Coming up', min: 1 },
    { key: 'oldFileNoteDays', label: '"Warn me when the file looks old"', min: 1 }
  ];

  // No day box goes past a year: more would push dates past what can be counted (R2-9).
  var MAX_DAYS = 365;

  function isWholeNumber(value, min) {
    return typeof value === 'number' && Math.floor(value) === value && value >= min && value <= MAX_DAYS;
  }

  function checkNumbers(settings, problems) {
    var rules = settings.rules || {};
    NUMBERS.forEach(function (n) {
      if (!isWholeNumber(rules[n.key], n.min)) problems.push(n.label + ' needs a whole number of days, from ' + n.min + ' to ' + MAX_DAYS + '.');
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

  // Each spelling of a manager, a name or another spelling, belongs to one manager: otherwise
  // one manager's rows go to another without a word (R2-3).
  function checkSpellings(settings, problems) {
    var owners = {};
    var managers = (settings.managers || []).filter(function (m) { return normalize.cleanDisplay(m.name || ''); });
    managers.forEach(function (m) {
      var key = normalize.normalizeKey(m.name);
      if (owners[key]) problems.push('Two managers are called "' + normalize.cleanDisplay(m.name) + '". Each manager needs one row of their own.');
      else owners[key] = { name: normalize.cleanDisplay(m.name), own: true };
    });
    managers.forEach(function (m) {
      var name = normalize.cleanDisplay(m.name);
      (m.aliases || []).forEach(function (alias) {
        var key = normalize.normalizeKey(alias);
        var owner = owners[key];
        if (!key || (owner && owner.name === name)) return;
        var shown = normalize.cleanDisplay(alias);
        if (!owner) owners[key] = { name: name, own: false };
        else if (owner.own) problems.push('"' + shown + '" is already a manager, so it can\'t be another spelling for ' + name + '. Each spelling can belong to one person.');
        else problems.push('"' + shown + '" is another spelling for both ' + owner.name + ' and ' + name + '. Each spelling can belong to one person.');
      });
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
        problems.push('The stage "' + (name || 'with no name') + '" needs a day limit: a whole number of days, from 0 to ' + MAX_DAYS + '.');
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

  // The column labels in Advanced, for the problems below.
  var COLUMN_LABELS = { status: 'Status', name: 'Candidate name', email: 'Email', statusDate: 'Status date', manager: 'Hiring manager',
    job: 'Job title', score: 'Assessment score', phone: 'Phone' };

  // Status and Status date are needed, and a name or an email. A column name can find
  // only one column, so the same name in two lists is refused (R2-14).
  function checkColumns(settings, problems) {
    var columns = settings.columns || {};
    if (!columns.status || !columns.status.length) problems.push('The Status column needs at least one name.');
    if (!columns.statusDate || !columns.statusDate.length) problems.push('The Status date column needs at least one name.');
    if ((!columns.name || !columns.name.length) && (!columns.email || !columns.email.length)) {
      problems.push('The name or email column needs at least one name.');
    }
    var usedBy = {};
    Object.keys(COLUMN_LABELS).forEach(function (field) {
      (Array.isArray(columns[field]) ? columns[field] : []).forEach(function (name) {
        var key = normalize.normalizeHeader(name);
        if (!key) return;
        if (usedBy[key] && usedBy[key] !== field) {
          problems.push('"' + normalize.cleanDisplay(name) + '" is a name for both the ' + COLUMN_LABELS[usedBy[key]] + ' column and the ' +
            COLUMN_LABELS[field] + ' column. Each column name can be used once.');
        } else usedBy[key] = field;
      });
    });
  }

  return {
    mergeSettings: mergeSettings, checkSettings: checkSettings, upgradeSettings: upgradeSettings,
    newStageKey: newStageKey, SCORE_TARGET: SCORE_TARGET, isSettingsBackup: isSettingsBackup, MAX_DAYS: MAX_DAYS,
    isEmailAddress: isEmailAddress, FILLED_IN: FILLED_IN
  };
});
