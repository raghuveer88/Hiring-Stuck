// The page itself: holds the state, reads the file, saves settings, draws the
// current screen into #app and passes clicks, typing and drags to that screen.
// Browser only; the screens are pure functions in the other ui/*.js files,
// tested in Node, and each screen's buttons live in its ui/*-actions.js file.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var ns = root.StuckTool || {};
  var messages = ns.messages;
  var app = document.getElementById('app');

  var engine = ns;
  var storage = openStorage();
  var saved = ns.uiStore.load(storage);
  var state = {
    screen: 'upload',
    asOf: engine.todayIso(),
    // False until she picks a date: then "today" is worked out again for each new
    // file, so a page left open since Friday counts to Monday (QA-3).
    datePicked: false,
    editingDate: false,
    dateProblem: '',
    fileNote: '',
    busyText: '',
    overrides: saved.overrides,
    settings: ns.uiStore.combine(ns.defaultSettings, saved.overrides),
    storageProblem: saved.problem,
    prefs: ns.uiStore.loadPrefs(storage),
    setupView: {},
    setupSkipped: false,
    backupTip: false,
    showing: 0,
    sent: {},
    sendStatus: null,
    draft: null,
    jobRows: [],
    settingsView: {},
    returnTo: 'upload',
    fileName: '',
    table: null,
    result: null,
    fatal: null,
    unexpected: false
  };

  // Some browsers block saving for pages opened from disk; that is told to her, not hidden.
  function openStorage() {
    try {
      var s = root.localStorage;
      s.getItem(ns.uiStore.KEY);
      return s;
    } catch (error) {
      if (root.console) root.console.error('Stuck candidates: this browser blocks saved settings', error);
      return null;
    }
  }

  // ---------- drawing ----------

  var SCREENS = {
    upload: { step: 1, draw: function () { return upload.draws.upload(); } },
    error: { step: 1, draw: function () { return upload.draws.error(); } },
    check: { step: 2, draw: function () { return check.draw(); }, needsResult: true },
    send: { step: 3, draw: function () { return send.draw(); }, needsResult: true },
    settings: { back: 'steps', draw: function () { return settings.draws.settings(); } },
    advanced: { back: 'settings', draw: function () { return settings.draws.advanced(); } }
  };

  function render(options) {
    if (SCREENS[state.screen].needsResult && !state.result) state.screen = 'upload';
    var screen = SCREENS[state.screen];
    app.innerHTML = drawHeader(screen) + screen.draw();
    if (options && options.newScreen) {
      root.scrollTo(0, 0);
      var heading = app.querySelector('h1');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
    }
  }

  function drawHeader(screen) {
    var name = state.settings.company.name;
    if (screen.back) return ns.uiLayout.header({ companyName: name, back: screen.back });
    return ns.uiLayout.header({ companyName: name, current: screen.step });
  }

  function goTo(screen) {
    if (!SCREENS[screen]) throw new Error('there is no screen called ' + screen);
    settings.beforeGoTo(screen, state.screen);
    state.screen = screen;
    state.sendStatus = null;
    render({ newScreen: true });
  }

  // ---------- reading a file ----------

  function nextFrame() {
    return new Promise(function (resolve) { setTimeout(resolve, 30); });
  }

  function readBytes(file) {
    if (typeof file.arrayBuffer === 'function') {
      return file.arrayBuffer().then(function (buffer) { return new Uint8Array(buffer); });
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(new Uint8Array(reader.result)); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsArrayBuffer(file);
    });
  }

  // dropped: how many files came with it; only one is read, and she is told.
  function handleFile(file, dropped) {
    if (!file || state.busyText) return;
    if (!state.datePicked) state.asOf = engine.todayIso();
    state.fileNote = dropped > 1 ? messages.ui.oneFileAtATime(file.name) : '';
    state.fileName = file.name;
    state.showing = 0;
    state.sent = {};
    state.sendStatus = null;
    Object.keys(owners).forEach(function (screen) { if (owners[screen].onNewFile) owners[screen].onNewFile(); });
    state.busyText = 'Reading ' + file.name + '…';
    render();
    nextFrame()
      .then(function () { return readBytes(file); })
      .then(function (bytes) {
        var read = engine.readFile(file.name, bytes, state.settings);
        if (read.fatal) return showFatal(read.fatal);
        state.table = read.table;
        state.otherSheets = read.otherSheets || null;
        state.busyText = 'Reading ' + Math.max(read.table.length - 1, 0).toLocaleString('en-US') + ' rows…';
        render();
        return nextFrame().then(function () { runLoadedFile('check'); });
      })
      .catch(showUnexpected);
  }

  // Runs the loaded table again (new file, new date or new settings) and shows `screen`.
  function runLoadedFile(screen) {
    var result = engine.run({
      fileName: state.fileName, table: state.table, otherSheets: state.otherSheets, asOf: state.asOf, settings: ns.uiStore.forRun(state.settings)
    });
    state.busyText = '';
    if (result.fatal) return showFatal(result.fatal);
    state.result = result;
    if (!screen || screen === state.screen) render();
    else goTo(screen);
  }

  function showFatal(fatal) {
    state.busyText = '';
    state.result = null;
    state.fatal = fatal;
    state.unexpected = false;
    goTo('error');
  }

  // Anything we did not expect: a plain screen for her, the details for whoever set the tool up.
  function showUnexpected(error) {
    if (root.console) root.console.error('Stuck candidates: unexpected problem', error);
    state.busyText = '';
    state.result = null;
    state.fatal = messages.fatal.unexpected(state.fileName || 'the file');
    state.unexpected = true;
    goTo('error');
  }

  function startOver() {
    state.table = null;
    state.result = null;
    state.fatal = null;
    state.fileName = '';
    goTo('upload');
  }

  // ---------- saving settings (shared by every screen) ----------

  // Checks, saves the overrides and uses the new settings. Even when saving fails,
  // the new settings work until the page is closed (the message says so).
  function applySettings(next) {
    var problems = ns.checkSettings(next);
    if (problems.length) return { ok: false, problems: problems, problem: messages.ui.settingsProblems() };
    var overrides = ns.uiStore.diffSettings(ns.defaultSettings, next);
    var saving = ns.uiStore.save(storage, overrides);
    state.overrides = overrides;
    state.settings = ns.uiStore.combine(ns.defaultSettings, overrides);
    state.storageProblem = saving.problem;
    return saving;
  }

  // The Upload choice and the Check card's button (DEFINITION decision 12). Only she changes it.
  function setDateOrder(order) {
    var next = Object.assign({}, state.settings, { dateOrder: order === 'dayFirst' ? 'dayFirst' : 'monthFirst' });
    var outcome = applySettings(next);
    return { ok: outcome.ok, problem: problemText(outcome) };
  }

  function problemText(outcome) {
    return outcome.problems ? outcome.problem + ' ' + outcome.problems.join(' ') : outcome.problem;
  }

  function setPrefs(patch) {
    state.prefs = Object.assign({}, state.prefs, patch);
    var saving = ns.uiStore.savePrefs(storage, state.prefs);
    if (!saving.ok) state.storageProblem = saving.problem;
  }

  // Manager emails and the stages picked for new statuses, from Check or Send.
  // typed: { emails: { 'Dana Wu': 'text' }, stages: { 'Phone Screen': 'new' } }
  // -> { ok, problem } or { ok: false, emailProblems: { name: sentence } }, saving nothing.
  // The caller runs the file again (ctx.rerun) so the lists pick up the change.
  function saveFixes(typed) {
    var fixes = { emails: {}, stages: typed.stages || {} };
    var emailProblems = {};
    var bad = false;
    Object.keys(typed.emails || {}).forEach(function (name) {
      var checked = ns.uiStore.checkEmail(typed.emails[name]);
      if (checked.problem) { emailProblems[name] = checked.problem; bad = true; } else fixes.emails[name] = checked.email;
    });
    if (bad) return { ok: false, emailProblems: emailProblems };
    var outcome = applySettings(ns.uiStore.applyFixFirst(state.settings, fixes));
    var addedEmail = Object.keys(fixes.emails).some(function (name) { return !!fixes.emails[name]; });
    if (outcome.ok && addedEmail && !state.prefs.backupSuggested) {
      state.backupTip = true;
      setPrefs({ backupSuggested: true });
    }
    return { ok: outcome.ok, problem: problemText(outcome) };
  }

  // Her name, email and company, from the first-visit card.
  // -> { ok, problem } or { ok: false, problems: { email: sentence } }.
  function saveYourDetails(details) {
    var applied = ns.uiStore.applyYourDetails(state.settings, details);
    if (applied.problems) return { ok: false, problems: applied.problems };
    var outcome = applySettings(applied.settings);
    setPrefs({ setupDone: true });
    return { ok: outcome.ok, problem: problemText(outcome) };
  }

  function download(data, fileName, type) {
    var url = URL.createObjectURL(new Blob([data], { type: type }));
    var link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  function focusById(id) {
    var el = document.getElementById(id);
    if (el) el.focus();
  }

  // ---------- events: passed to the screen that is showing ----------

  function guarded(fn) {
    return function (event) {
      try { fn(event); } catch (error) { showUnexpected(error); }
    };
  }

  // Actions can return a promise (copying); a failure there also gets the plain screen.
  function runAction(action, el, event) {
    var outcome = action(el, event);
    if (outcome && typeof outcome.then === 'function') outcome.then(null, showUnexpected);
  }

  var actions = {
    'go': function (el) { goTo(el.getAttribute('data-screen')); },
    'start-over': startOver,
    'backup-tip-close': function () { state.backupTip = false; render(); }
  };

  // The screen modules, by the screens they draw.
  var owners = {};
  function forScreen(hook) {
    var owner = owners[state.screen];
    return owner && typeof owner[hook] === 'function' ? owner[hook] : null;
  }
  function pass(hook) {
    return guarded(function (event) {
      var handler = forScreen(hook);
      if (handler) handler(event.target, event);
    });
  }

  app.addEventListener('click', guarded(function (event) {
    if (event.target.closest('.sent-tick')) return;
    var el = event.target.closest('[data-action]');
    if (!el || !app.contains(el)) return;
    var action = actions[el.getAttribute('data-action')];
    if (action) { event.preventDefault(); runAction(action, el, event); }
  }));

  app.addEventListener('change', guarded(function (event) {
    if (event.target.id === 'file-input' && event.target.files.length) return handleFile(event.target.files[0]);
    if (event.target.id === 'backup-input' && event.target.files.length) return settings.onBackupFile(event.target.files[0]);
    var handler = forScreen('onChange');
    if (handler) handler(event.target, event);
  }));
  app.addEventListener('input', pass('onInput'));
  app.addEventListener('keydown', guarded(function (event) {
    var handler = forScreen('onKeydown');
    if (handler) handler(event);
  }));
  app.addEventListener('toggle', guarded(function (event) {
    var handler = forScreen('onToggle');
    if (handler) handler(event.target, event);
  }), true);
  ['dragstart', 'dragend'].forEach(function (type) {
    app.addEventListener(type, guarded(function (event) {
      var handler = forScreen(type === 'dragstart' ? 'onDragStart' : 'onDragEnd');
      if (handler) handler(event.target, event);
    }));
  });

  // A file dropped on the Upload screen is read. Elsewhere a dropped file does
  // nothing, so the browser never opens it in place of the page; screens that
  // drag their own things (Settings stages) get onDragOver and onDrop.
  function zone() { return app.querySelector('[data-dropzone]'); }
  function hasFiles(event) {
    var types = event.dataTransfer && event.dataTransfer.types;
    return !!types && Array.prototype.indexOf.call(types, 'Files') >= 0;
  }
  root.addEventListener('dragover', guarded(function (event) {
    event.preventDefault();
    var z = zone();
    if (z && hasFiles(event)) z.classList.add('is-over');
    var handler = forScreen('onDragOver');
    if (handler && !hasFiles(event)) handler(event.target, event);
  }));
  root.addEventListener('dragleave', function (event) {
    var z = zone();
    if (z && !event.relatedTarget) z.classList.remove('is-over');
  });
  root.addEventListener('drop', guarded(function (event) {
    event.preventDefault();
    var z = zone();
    if (z) z.classList.remove('is-over');
    var files = event.dataTransfer && event.dataTransfer.files;
    if (files && files.length) {
      if (state.screen === 'upload') handleFile(files[0], files.length);
      return;
    }
    var handler = forScreen('onDrop');
    if (handler) handler(event.target, event);
  }));

  // ---------- the screens ----------

  // What every screen module may use. Each install() returns
  // { draw or draws, actions, and optional onChange, onInput, onKeydown, onToggle,
  //   onDragStart, onDragOver, onDrop, onDragEnd, and onNewFile (a new file is being read) }.
  var ctx = {
    ns: ns, state: state, engine: engine, render: render, goTo: goTo, app: app, root: root,
    showUnexpected: showUnexpected, applySettings: applySettings, download: download, focusById: focusById,
    rerun: function () { runLoadedFile(); },
    saveFixes: saveFixes,
    saveYourDetails: saveYourDetails,
    setDateOrder: setDateOrder,
    skipSetup: function () { state.setupSkipped = true; },
    needsSetup: function () { return !state.setupSkipped && ns.uiStore.needsSetup(state.settings, state.prefs); },
    setPrefs: setPrefs
  };
  var upload = ns.uiUploadActions.install(ctx);
  var check = ns.uiCheckActions.install(ctx);
  var send = ns.uiSendActions.install(ctx);
  var settings = ns.uiSettingsActions.install(ctx);
  owners = { upload: upload, error: upload, check: check, send: send, settings: settings, advanced: settings };

  // Settings and Advanced still use onField for typing; the hooks pass it on.
  if (!settings.onChange) settings.onChange = function (target) { settings.onField(target, 'change'); };
  if (!settings.onInput) settings.onInput = function (target) { settings.onField(target, 'input'); };
  if (!send.onChange) send.onChange = function (target) { if (target.hasAttribute('data-sent')) send.onSentTick(target); };

  [upload.actions, check.actions, send.actions, settings.actions].forEach(function (more) {
    Object.keys(more).forEach(function (name) { actions[name] = more[name]; });
  });

  render();
})(this);
