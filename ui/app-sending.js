// The sending record on the page: which lists she marked as sent, kept in this
// browser for each file and date (src/send-log.js), so an interrupted Monday
// picks up where it stopped. Each tick reads the record fresh and saves it, so
// two tabs never undo each other. Browser only; installed by ui/app.js.
// Shared file: change it only in the main folder (see PLAN.md section 10).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // env: { ns, state, storage, render }
  // It keeps on state: fileId, readAt, run, sent, earlier, sendLogProblem, sendLogKept.
  function install(env) {
    var ns = env.ns;
    var state = env.state;
    var storage = env.storage;
    var sendLog = ns.sendLog;
    var store = ns.uiStore;
    // The record as last known, so the ticks still work for now when the browser can't save.
    var memory = sendLog.emptyLog();

    // A new file: known by its bytes, whatever its name.
    function newFile(bytes) {
      state.fileId = sendLog.fingerprint(bytes);
      state.readAt = ns.nowLocalStamp();
      state.run = null;
      state.sent = {};
      state.earlier = [];
    }

    function load() {
      var loaded = store.loadSendLog(storage);
      if (!loaded.problem) memory = loaded.log;
      state.sendLogKept = loaded.problem !== ns.messages.ui.sendLogNotSaved();
      state.sendLogProblem = loaded.problem;
      return loaded.problem ? memory : loaded.log;
    }

    function show(log) {
      state.sent = sendLog.sentFor(log, state.run.id);
      state.earlier = sendLog.earlierRelated(log, state.run);
    }

    // After every run (a new file, a new date, new settings): the ticks for this file and date.
    function restore() {
      if (!state.result || !state.fileId) { state.run = null; state.sent = {}; state.earlier = []; return; }
      state.run = { id: sendLog.runId(state.fileId, state.result.asOf), fileName: state.fileName, asOf: state.result.asOf, readAt: state.readAt };
      show(load());
    }

    // checked: the tick's new state. The address, the time and what the email holds are kept
    // with it. Marking a list already marked keeps the earlier send with it (it changed, she sent it again).
    function setSent(list, checked) {
      if (!state.run) return;
      var log = load();
      var next = checked ? sendLog.markSent(log, state.run, list, ns.nowLocalStamp(), store.forRun(state.settings))
        : sendLog.unmarkSent(log, state.run, list);
      memory = next;
      var saved = store.saveSendLog(storage, next);
      state.sendLogKept = saved.ok;
      if (!saved.ok) state.sendLogProblem = saved.problem;
      else if (state.sendLogProblem === ns.messages.ui.sendLogNotSaved()) state.sendLogProblem = '';
      show(next);
    }

    // A tick in another tab shows here too.
    function onOtherTab(event) {
      if (event.key !== store.SEND_KEY && event.key !== null) return;
      if (!state.run) return;
      show(load());
      if (state.screen === 'send' || state.screen === 'check') env.render();
    }

    // What the report and the spreadsheet are given.
    function sending() {
      return { sent: state.sent || {}, earlier: state.earlier || [], settings: store.forRun(state.settings) };
    }

    return { newFile: newFile, restore: restore, setSent: setSent, onOtherTab: onOtherTab, sending: sending };
  }

  return { uiSending: { install: install } };
});
