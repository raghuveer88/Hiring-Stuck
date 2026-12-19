// Settings saved on this computer. localStorage holds only the overrides: what
// differs from settings.js. They are combined with mergeSettings. Storage is
// passed in, so the tests can use a fake one (or one that throws). The sending
// record (src/send-log.js) is kept under its own key.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../src/normalize.js'), require('../src/messages.js'), require('../src/settings-tools.js'), require('../src/send-log.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize, messagesLib, tools, sendLogLib) {
  'use strict';

  var KEY = 'stuckTool.settings.v1';
  var PREFS_KEY = 'stuckTool.prefs.v1';
  var SEND_KEY = 'stuckTool.sendLog.v1';
  var messages = messagesLib.messages;

  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  // What differs from base: objects key by key, arrays whole (as mergeSettings replaces them).
  function diffSettings(base, edited) {
    var out = {};
    Object.keys(edited).forEach(function (key) {
      var a = base ? base[key] : undefined;
      var b = edited[key];
      if (same(a, b)) return;
      if (isPlainObject(a) && isPlainObject(b)) {
        var inner = diffSettings(a, b);
        if (Object.keys(inner).length) out[key] = inner;
      } else {
        out[key] = copy(b);
      }
    });
    return out;
  }

  // Saved overrides on top of the defaults, upgraded if they were saved by an older version.
  function combine(defaults, overrides) {
    return tools.upgradeSettings(tools.mergeSettings(defaults, overrides), defaults);
  }

  // -> { overrides, problem }. A missing or blocked storage is a problem she sees, never silent.
  function load(storage) {
    if (!storage) return { overrides: {}, problem: messages.ui.storageUnavailable() };
    var text;
    try {
      text = storage.getItem(KEY);
    } catch (error) {
      logDetail('reading saved settings', error);
      return { overrides: {}, problem: messages.ui.storageUnavailable() };
    }
    if (!text) return { overrides: {}, problem: '' };
    try {
      var parsed = JSON.parse(text);
      if (!isPlainObject(parsed)) throw new Error('saved settings are not an object');
      return { overrides: parsed, problem: '' };
    } catch (error) {
      logDetail('reading saved settings', error);
      return { overrides: {}, problem: messages.ui.storageUnreadable() };
    }
  }

  // ---------- two tabs (QA-5) ----------

  // What this tab changed (base -> next), put on top of what is saved now (fresh),
  // so saving in one tab never wipes what another tab saved meanwhile. Objects go
  // key by key and arrays whole, except the managers, which go one by one by name.
  function rebase(base, next, fresh) {
    if (same(base, fresh)) return copy(next);
    return rebaseValue(base, next, fresh, '');
  }

  function rebaseValue(base, next, fresh, path) {
    if (path === 'managers' && Array.isArray(next) && Array.isArray(fresh)) return rebaseManagers(base || [], next, fresh);
    if (isPlainObject(base) && isPlainObject(next) && isPlainObject(fresh)) {
      var out = {};
      Object.keys(fresh).concat(Object.keys(next)).forEach(function (key) {
        if (key in out) return;
        if (!(key in next)) { if (!(key in base)) out[key] = copy(fresh[key]); return; }
        out[key] = key in fresh ? rebaseValue(base[key], next[key], fresh[key], path ? path + '.' + key : key) : copy(next[key]);
      });
      return out;
    }
    return same(base, next) ? copy(fresh) : copy(next);
  }

  // The saved list, with this tab's own additions, changes and removals made to it.
  function rebaseManagers(base, next, fresh) {
    function keyOf(m) { return normalize.normalizeKey(m && m.name); }
    function byKey(list) { var map = {}; list.forEach(function (m) { map[keyOf(m)] = m; }); return map; }
    var before = byKey(base);
    var after = byKey(next);
    var out = fresh.map(copy);
    Object.keys(before).concat(Object.keys(after)).forEach(function (key) {
      if (same(before[key], after[key])) return;
      var at = -1;
      out.forEach(function (m, i) { if (keyOf(m) === key) at = i; });
      if (!after[key]) { if (at >= 0) out.splice(at, 1); return; }
      if (at >= 0) out[at] = copy(after[key]); else out.push(copy(after[key]));
    });
    return out;
  }

  // -> { ok, problem }
  function save(storage, overrides) {
    if (!storage) return { ok: false, problem: messages.ui.storageUnavailable() };
    try {
      if (Object.keys(overrides).length) storage.setItem(KEY, JSON.stringify(overrides));
      else storage.removeItem(KEY);
      return { ok: true, problem: '' };
    } catch (error) {
      logDetail('saving settings', error);
      return { ok: false, problem: messages.ui.storageFailed() };
    }
  }

  // Small things the page remembers apart from the settings: whether the first-visit
  // setup was done or skipped, and whether the backup tip was shown.
  function loadPrefs(storage) {
    if (!storage) return {};
    try {
      var parsed = JSON.parse(storage.getItem(PREFS_KEY) || '{}');
      return isPlainObject(parsed) ? parsed : {};
    } catch (error) {
      logDetail('reading page preferences', error);
      return {};
    }
  }

  // -> { ok, problem }
  function savePrefs(storage, prefs) {
    if (!storage) return { ok: false, problem: messages.ui.storageUnavailable() };
    try {
      storage.setItem(PREFS_KEY, JSON.stringify(prefs));
      return { ok: true, problem: '' };
    } catch (error) {
      logDetail('saving page preferences', error);
      return { ok: false, problem: messages.ui.storageFailed() };
    }
  }

  // ---------- the sending record (revision 2) ----------

  // -> { log, problem }. Each tick reads it fresh, so two tabs never undo each other.
  function loadSendLog(storage) {
    var sendLog = sendLogLib.sendLog;
    if (!storage) return { log: sendLog.emptyLog(), problem: messages.ui.sendLogNotSaved() };
    var text;
    try {
      text = storage.getItem(SEND_KEY);
    } catch (error) {
      logDetail('reading the sending record', error);
      return { log: sendLog.emptyLog(), problem: messages.ui.sendLogNotSaved() };
    }
    if (!text) return { log: sendLog.emptyLog(), problem: '' };
    try {
      var parsed = JSON.parse(text);
      if (!sendLog.isLog(parsed)) throw new Error('the sending record is not in the expected shape');
      return { log: parsed, problem: '' };
    } catch (error) {
      logDetail('reading the sending record', error);
      return { log: sendLog.emptyLog(), problem: messages.ui.sendLogUnreadable() };
    }
  }

  // -> { ok, problem }
  function saveSendLog(storage, log) {
    if (!storage) return { ok: false, problem: messages.ui.sendLogNotSaved() };
    try {
      storage.setItem(SEND_KEY, JSON.stringify(log));
      return { ok: true, problem: '' };
    } catch (error) {
      logDetail('saving the sending record', error);
      return { ok: false, problem: messages.ui.sendLogNotSaved() };
    }
  }

  // Older versions shipped office@example.com as her address in settings.js, and could
  // save it. Only that one address counts as not set: any other address she types,
  // example.com included, is used as typed, so Setup, Settings and Check always agree.
  var OLD_SAMPLE_ADDRESS = 'office@example.com';
  function isOldSampleAddress(email) {
    return normalize.normalizeEmail(email || '') === OLD_SAMPLE_ADDRESS;
  }

  // The first-visit card shows until she saves her details, while her email is still
  // missing or the old sample address. "Skip for now" hides it for that visit only (ui/app.js).
  function needsSetup(settings, prefs) {
    var email = settings.company.officeManagerEmail;
    return !(prefs && prefs.setupDone) && (!email || isOldSampleAddress(email));
  }

  // The settings a run and its emails use: the old sample address counts as not set
  // yet, so nothing is addressed to it and the screens ask for her own.
  function forRun(settings) {
    if (!isOldSampleAddress(settings.company.officeManagerEmail)) return settings;
    var next = copy(settings);
    next.company.officeManagerEmail = '';
    return next;
  }

  // details: { name, email, company } as typed -> { settings } or { problems: { email } }.
  // -> { settings }, or { problems: { email } } for an address that looks wrong, or
  // { empty: true } when nothing was typed, so nothing is saved (R2-16).
  function applyYourDetails(settings, details) {
    var typed = [details.name, details.email, details.company].some(function (v) { return normalize.cleanDisplay(v || '') !== ''; });
    if (!typed) return { empty: true };
    var checked = checkEmail(details.email || '');
    if (checked.problem) return { problems: { email: checked.problem } };
    var next = copy(settings);
    var name = normalize.cleanDisplay(details.name || '');
    var company = normalize.cleanDisplay(details.company || '');
    if (name) next.company.officeManagerName = name;
    if (checked.email) next.company.officeManagerEmail = checked.email;
    if (company) next.company.name = company;
    return { settings: next };
  }

  function logDetail(what, error) {
    if (typeof console !== 'undefined') console.error('Stuck candidates: problem ' + what, error);
  }

  // -> { email } or { problem }. Blank means "not filled in", which is fine.
  function checkEmail(text) {
    var shown = normalize.cleanDisplay(text);
    if (!shown) return { email: '' };
    if (!tools.isEmailAddress(shown)) return { problem: messages.ui.emailLooksWrong(shown) };
    return { email: normalize.normalizeEmail(shown) };
  }

  function findByName(items, name) {
    var key = normalize.normalizeKey(name);
    for (var i = 0; i < items.length; i++) {
      var names = [items[i].name].concat(items[i].aliases || []);
      if (names.some(function (n) { return normalize.normalizeKey(n) === key; })) return items[i];
    }
    return null;
  }

  // A new status uses its stage's reason and next action.
  function newStatus(settings, name, stageKey) {
    return { name: name, aliases: [], stage: stageKey };
  }

  // fixes: { emails: { 'Dana Wu': 'dana@x.com' }, stages: { 'Phone Screen': 'new' } } -> new full settings.
  function applyFixFirst(settings, fixes) {
    var next = copy(settings);
    next.managers = next.managers || [];
    next.statuses = next.statuses || [];
    Object.keys(fixes.emails || {}).forEach(function (name) {
      var email = fixes.emails[name];
      if (!email) return;
      var known = findByName(next.managers, name);
      if (known) known.email = email;
      else next.managers.push({ name: name, aliases: [], email: email });
    });
    Object.keys(fixes.stages || {}).forEach(function (name) {
      var stageKey = fixes.stages[name];
      if (!stageKey) return;
      var known = findByName(next.statuses, name);
      if (known) known.stage = stageKey;
      else next.statuses.push(newStatus(next, name, stageKey));
    });
    return next;
  }

  function backupText(settings) {
    return JSON.stringify(settings, null, 2) + '\n';
  }

  // -> { settings } or { problem }. The file's parts go on top of the settings she is using
  // now (current), so a file holding only some parts changes only those (R2-4). Another
  // program's JSON is refused, as broken JSON is.
  function readBackup(text, fileName, defaults, current) {
    var parsed;
    try {
      parsed = JSON.parse(String(text).replace(/^﻿/, ''));
    } catch (error) {
      logDetail('reading a backup', error);
      return { problem: messages.ui.backupUnreadable(fileName) };
    }
    if (!tools.isSettingsBackup(parsed)) return { problem: messages.ui.backupUnreadable(fileName) };
    return { settings: tools.upgradeSettings(tools.mergeSettings(current || defaults, parsed), defaults) };
  }

  return {
    uiStore: {
      KEY: KEY, PREFS_KEY: PREFS_KEY, SEND_KEY: SEND_KEY, loadSendLog: loadSendLog, saveSendLog: saveSendLog, diffSettings: diffSettings, combine: combine, load: load, save: save, rebase: rebase,
      loadPrefs: loadPrefs, savePrefs: savePrefs, needsSetup: needsSetup, isOldSampleAddress: isOldSampleAddress, forRun: forRun, applyYourDetails: applyYourDetails,
      checkEmail: checkEmail, applyFixFirst: applyFixFirst, backupText: backupText, readBackup: readBackup
    }
  };
});
