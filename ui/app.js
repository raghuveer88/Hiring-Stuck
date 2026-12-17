// The page itself: holds the state, draws the current screen into #app and
// handles clicks, drops and typing. Browser only; the screens it draws are
// pure functions in the other ui/*.js files, tested in Node.
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var ns = root.StuckTool || {};
  var messages = ns.messages;
  var app = document.getElementById('app');

  // PREVIEW MODE: until the engine is merged in, use the stand-ins in ui/preview.js.
  // At merge, delete this function's first line, ui/preview.js and the fixture script tag.
  function pickEngine() {
    if (typeof ns.run !== 'function' && ns.uiPreview) return ns.uiPreview.makeEngine(ns);
    return ns;
  }

  var engine = pickEngine();
  var storage = openStorage();
  var saved = ns.uiStore.load(storage);
  var state = {
    screen: 'upload',
    asOf: engine.todayIso(),
    editingDate: false,
    busyText: '',
    overrides: saved.overrides,
    settings: ns.uiStore.combine(ns.defaultSettings, saved.overrides),
    storageProblem: saved.problem,
    fixView: {},
    openNotes: {},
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
    upload: { step: 1, draw: drawUpload },
    error: { step: 1, draw: drawError },
    check: { step: 2, draw: drawCheck, needsResult: true },
    send: { step: 3, draw: function () { return send.draw(); }, needsResult: true },
    settings: { back: 'steps', draw: function () { return settings.draws.settings(); } },
    advanced: { back: 'settings', draw: function () { return settings.draws.advanced(); } }
  };

  function render(options) {
    if (SCREENS[state.screen].needsResult && !state.result) state.screen = 'upload';
    var screen = SCREENS[state.screen];
    app.innerHTML = drawHeader(screen) + ns.uploadView.previewBanner(engine.isPreview ? engine.notice : '') + screen.draw();
    if (options && options.newScreen) {
      root.scrollTo(0, 0);
      var heading = app.querySelector('h1');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
    }
  }

  function drawHeader(screen) {
    var name = state.settings.company.name;
    if (screen.back) return ns.uploadView.header({ companyName: name, back: screen.back });
    return ns.uploadView.header({ companyName: name, current: screen.step });
  }

  function drawUpload() {
    return ns.uploadView.uploadScreen({
      asOf: state.asOf,
      asOfLabel: engine.formatLong(state.asOf),
      isToday: state.asOf === engine.todayIso(),
      editing: state.editingDate,
      busyText: state.busyText
    });
  }

  function drawError() {
    return ns.uploadView.errorScreen({ fatal: state.fatal, fileName: state.fileName, unexpected: state.unexpected });
  }

  function drawCheck() {
    return ns.checkView.checkScreen({
      result: state.result,
      settings: state.settings,
      dates: engine,
      asOfIsToday: state.result.asOf === engine.todayIso(),
      fixView: state.fixView,
      openNotes: state.openNotes
    });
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

  function handleFile(file) {
    if (!file || state.busyText) return;
    state.fileName = file.name;
    state.fixView = {};
    state.openNotes = {};
    state.showing = 0;
    state.sent = {};
    state.sendStatus = null;
    state.busyText = 'Reading ' + file.name + '...';
    render();
    nextFrame()
      .then(function () { return readBytes(file); })
      .then(function (bytes) {
        var read = engine.readFile(file.name, bytes, state.settings);
        if (read.fatal) return showFatal(read.fatal);
        state.table = read.table;
        state.busyText = 'Reading ' + Math.max(read.table.length - 1, 0).toLocaleString('en-US') + ' rows...';
        render();
        return nextFrame().then(function () { runLoadedFile('check'); });
      })
      .catch(showUnexpected);
  }

  // Runs the loaded table again (new file, new date or new settings) and shows `screen`.
  function runLoadedFile(screen) {
    var result = engine.run({ fileName: state.fileName, table: state.table, asOf: state.asOf, settings: state.settings });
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

  // ---------- actions (buttons with data-action) ----------

  var actions = {
    'go': function (el) { goTo(el.getAttribute('data-screen')); },
    'start-over': startOver,
    'choose-file': function () { var input = document.getElementById('file-input'); if (input) input.click(); },
    'date-edit': function () { state.editingDate = true; render(); focusById('as-of-input'); },
    'date-cancel': function () { state.editingDate = false; render(); },
    'date-use': useChosenDate,
    'save-fix': saveFixFirst
  };

  // ---------- saving settings ----------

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

  function readFixInputs() {
    var typed = { emails: {}, stages: {} };
    app.querySelectorAll('[data-fix-email]').forEach(function (el) { typed.emails[el.getAttribute('data-fix-email')] = el.value; });
    app.querySelectorAll('[data-fix-status]').forEach(function (el) { typed.stages[el.getAttribute('data-fix-status')] = el.value; });
    return typed;
  }

  function saveFixFirst() {
    var typed = readFixInputs();
    var fixes = { emails: {}, stages: typed.stages };
    var problems = { emails: {} };
    var bad = false;
    Object.keys(typed.emails).forEach(function (name) {
      var checked = ns.uiStore.checkEmail(typed.emails[name]);
      if (checked.problem) { problems.emails[name] = checked.problem; bad = true; } else fixes.emails[name] = checked.email;
    });
    if (bad) {
      state.fixView = { typed: typed, problems: problems };
      render();
      var invalid = app.querySelector('[aria-invalid="true"]');
      if (invalid) invalid.focus();
      return;
    }
    var outcome = applySettings(ns.uiStore.applyFixFirst(state.settings, fixes));
    var problemText = outcome.problems ? outcome.problem + ' ' + outcome.problems.join(' ') : outcome.problem;
    state.fixView = { typed: typed, saved: outcome.ok, saveProblem: problemText };
    runLoadedFile('check');
  }

  // An empty date box keeps the date already in use.
  function useChosenDate() {
    var input = document.getElementById('as-of-input');
    var value = input ? input.value : '';
    state.editingDate = false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) state.asOf = value;
    if (state.table && value) return runLoadedFile();
    render();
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

  app.addEventListener('click', guarded(function (event) {
    if (event.target.closest('.sent-tick')) return;
    var el = event.target.closest('[data-action]');
    if (!el || !app.contains(el)) return;
    var action = actions[el.getAttribute('data-action')];
    if (action) { event.preventDefault(); runAction(action, el, event); }
  }));

  app.addEventListener('change', guarded(function (event) {
    if (event.target.id === 'file-input' && event.target.files.length) handleFile(event.target.files[0]);
    if (event.target.hasAttribute('data-sent')) send.onSentTick(event.target);
    if (event.target.id === 'backup-input' && event.target.files.length) settings.onBackupFile(event.target.files[0]);
    if (inSettings()) settings.onField(event.target, 'change');
  }));

  app.addEventListener('input', guarded(function (event) {
    if (inSettings()) settings.onField(event.target, 'input');
  }));

  // Remember which "Show rows" lists are open, so they stay open when the screen is redrawn.
  app.addEventListener('toggle', function (event) {
    var el = event.target;
    if (el.matches && el.matches('details[data-note]')) state.openNotes[el.getAttribute('data-note')] = el.open;
  }, true);

  app.addEventListener('keydown', guarded(function (event) {
    if (event.key === 'Enter' && event.target.id === 'as-of-input') { event.preventDefault(); useChosenDate(); }
  }));

  // Dropping a file anywhere on the Upload screen reads it. Elsewhere a drop does
  // nothing, so the browser never opens the file in place of the page.
  function zone() { return app.querySelector('[data-dropzone]'); }
  root.addEventListener('dragover', function (event) {
    event.preventDefault();
    var z = zone();
    if (z) z.classList.add('is-over');
  });
  root.addEventListener('dragleave', function (event) {
    var z = zone();
    if (z && !event.relatedTarget) z.classList.remove('is-over');
  });
  root.addEventListener('drop', guarded(function (event) {
    event.preventDefault();
    var z = zone();
    if (z) z.classList.remove('is-over');
    var files = event.dataTransfer && event.dataTransfer.files;
    if (state.screen === 'upload' && files && files.length) handleFile(files[0]);
  }));

  function inSettings() {
    return state.screen === 'settings' || state.screen === 'advanced';
  }

  var ctx = {
    ns: ns, state: state, engine: engine, render: render, goTo: goTo, app: app, root: root,
    showUnexpected: showUnexpected, applySettings: applySettings, download: download,
    rerun: function () { runLoadedFile(); }
  };
  var send = ns.uiSendActions.install(ctx);
  var settings = ns.uiSettingsActions.install(ctx);
  [send.actions, settings.actions].forEach(function (more) {
    Object.keys(more).forEach(function (name) { actions[name] = more[name]; });
  });

  render();
})(this);
