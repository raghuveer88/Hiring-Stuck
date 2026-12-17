// Settings saved on this computer. localStorage holds only the overrides: what
// differs from settings.js. They are combined with mergeSettings. Storage is
// passed in, so the tests can use a fake one (or one that throws).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../src/normalize.js'), require('../src/messages.js'), require('../src/settings-tools.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize, messagesLib, tools) {
  'use strict';

  var KEY = 'stuckTool.settings.v1';
  var PREFS_KEY = 'stuckTool.prefs.v1';
  var messages = messagesLib.messages;
  var KNOWN_KEYS = ['version', 'company', 'managers', 'stages', 'statuses', 'columns', 'dateOrder', 'matching', 'rules', 'noManager', 'email'];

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

  // Addresses at example.com, .org or .net (like the sample one in settings.js) can never receive mail.
  function isExampleAddress(email) {
    return /(^|\.)example\.(com|org|net)$/.test(normalize.normalizeEmail(email || '').split('@').pop());
  }

  // The first-visit card shows until she saves her details, while her email is still
  // missing or an example address. "Skip for now" hides it for that visit only (ui/app.js).
  function needsSetup(settings, prefs) {
    var email = settings.company.officeManagerEmail;
    return !(prefs && prefs.setupDone) && (!email || isExampleAddress(email));
  }

  // The settings a run and its emails use: an example address of hers counts as not set
  // yet, so nothing is addressed to it and the screens ask for her own.
  function forRun(settings) {
    if (!isExampleAddress(settings.company.officeManagerEmail)) return settings;
    var next = copy(settings);
    next.company.officeManagerEmail = '';
    return next;
  }

  // details: { name, email, company } as typed -> { settings } or { problems: { email } }.
  function applyYourDetails(settings, details) {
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
    var email = normalize.normalizeEmail(shown);
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) return { problem: messages.ui.emailLooksWrong(shown) };
    return { email: email };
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

  // -> { settings } (combined with the defaults) or { problem }.
  function readBackup(text, fileName, defaults) {
    var parsed;
    try {
      parsed = JSON.parse(String(text).replace(/^﻿/, ''));
    } catch (error) {
      logDetail('reading a backup', error);
      return { problem: messages.ui.backupUnreadable(fileName) };
    }
    var looksRight = isPlainObject(parsed) && Object.keys(parsed).some(function (k) { return KNOWN_KEYS.indexOf(k) >= 0; });
    if (!looksRight) return { problem: messages.ui.backupUnreadable(fileName) };
    return { settings: combine(defaults, parsed) };
  }

  return {
    uiStore: {
      KEY: KEY, PREFS_KEY: PREFS_KEY, diffSettings: diffSettings, combine: combine, load: load, save: save,
      loadPrefs: loadPrefs, savePrefs: savePrefs, needsSetup: needsSetup, isExampleAddress: isExampleAddress, forRun: forRun, applyYourDetails: applyYourDetails,
      checkEmail: checkEmail, applyFixFirst: applyFixFirst, backupText: backupText, readBackup: readBackup
    }
  };
});
