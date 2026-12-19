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
    // What storage holds now, as this tab last read or saved it: the base for keeping
    // another tab's changes. It differs from settings only after a save that failed (R2-2).
    savedSettings: ns.uiStore.combine(ns.defaultSettings, saved.overrides),
    storageProblem: saved.problem,
    prefs: ns.uiStore.loadPrefs(storage),
    setupView: {},
    setupSkipped: false,
    backupTip: false,
    showing: -1, // -1 until she picks a list: Send opens on the first not sent yet
    // The sending record for this file and date (ui/app-sending.js): { [listKey]: entry }.
    sent: {},
    earlier: [],
    sendLogProblem: '',
    sendLogKept: true,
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
    return ns.uiLayout.header({ companyName: name, current: screen.step, reachable: reachableStep() });
  }

  // With a file read, Check (and Send, if the totals add up) can be opened again from Upload.
  function reachableStep() {
    if (!state.result) return 0;
    return state.result.totals.balanced ? 3 : 2;
  }

  // fromHistory: the browser's Back or Forward button, which already moved its history.
  function goTo(screen, fromHistory) {
    if (!SCREENS[screen]) throw new Error('there is no screen called ' + screen);
    settings.beforeGoTo(screen, state.screen);
    state.screen = screen;
    state.sendStatus = null;
    render({ newScreen: true });
    if (!fromHistory) pageHistory.remember(state.screen);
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
    state.showing = -1;
    state.sent = {};
    state.sendStatus = null;
    Object.keys(owners).forEach(function (screen) { if (owners[screen].onNewFile) owners[screen].onNewFile(); });
    state.busyText = 'Reading ' + file.name + '…';
    render();
    nextFrame()
      .then(function () { return readBytes(file); })
      .then(function (bytes) {
        sending.newFile(bytes);
        var read = engine.readFile(file.name, bytes, state.settings);
        if (read.fatal) return showFatal(read.fatal);
        state.table = read.table;
        state.otherSheets = read.otherSheets || null;
        state.sheet = read.sheet || null;
        state.busyText = 'Reading ' + Math.max(read.table.length - 1, 0).toLocaleString('en-US') + ' rows…';
        render();
        return nextFrame().then(function () { runLoadedFile('check'); });
      })
      .catch(showUnexpected);
  }

  // Runs the loaded table again (new file, new date or new settings) and shows `screen`.
  function runLoadedFile(screen) {
    var result = engine.run({
      fileName: state.fileName, table: state.table, otherSheets: state.otherSheets, sheet: state.sheet, asOf: state.asOf, settings: ns.uiStore.forRun(state.settings)
    });
    state.busyText = '';
    if (result.fatal) return showFatal(result.fatal);
    state.result = result;
    sending.restore();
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

  // ---------- saving settings (shared by every screen): ui/app-saving.js ----------

  var saving = ns.uiSaving.install({
    ns: ns, state: state, storage: storage, root: root, render: render, rerun: function () { runLoadedFile(); }
  });

  var sending = ns.uiSending.install({ ns: ns, state: state, storage: storage, render: render });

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
  root.addEventListener('storage', guarded(saving.onOtherTabSaved));
  root.addEventListener('storage', guarded(sending.onOtherTab));

  // A page left open past midnight: the day is checked once a minute, and Check or
  // Send is drawn again, so "(today)" becomes "(the day you dropped the file)" (R2-19).
  // Not while she is typing or has typed something not saved yet: it waits a minute.
  var shownDay = engine.todayIso();
  function watchTheDay() {
    var day = engine.todayIso();
    if (day === shownDay || isTyping()) return;
    shownDay = day;
    if (state.screen === 'check' || state.screen === 'send') render();
  }
  function isTyping() {
    var active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && active.type !== 'checkbox') return true;
    return Array.prototype.some.call(app.querySelectorAll('input, textarea'), function (box) {
      return box.type !== 'checkbox' && box.type !== 'radio' && box.type !== 'file' && box.value !== box.defaultValue;
    });
  }
  root.setInterval(guarded(watchTheDay), 60000);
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
    showUnexpected: showUnexpected, applySettings: saving.applySettings, download: download, focusById: focusById,
    rerun: function () { runLoadedFile(); },
    startOver: startOver,
    saveFixes: saving.saveFixes,
    saveYourDetails: saving.saveYourDetails,
    setDateOrder: saving.setDateOrder,
    skipSetup: function () { state.setupSkipped = true; },
    needsSetup: function () { return !state.setupSkipped && ns.uiStore.needsSetup(state.settings, state.prefs); },
    setPrefs: saving.setPrefs,
    setSent: sending.setSent,
    sending: sending.sending
  };
  var pageHistory = ns.uiHistory.install({
    ns: ns, root: root, state: state, guarded: guarded,
    show: function (screen) { goTo(screen, true); },
    canLeave: function () { return !owners[state.screen] || !owners[state.screen].canLeave || owners[state.screen].canLeave(); }
  });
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
