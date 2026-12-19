// What the Send screen does: show a list, save an address typed in the "To" box,
// copy and open the email, download the draft, the spreadsheet and the report,
// and the Sent ticks. Browser only; installed by ui/app.js.
// Owned by the send-upload-v2 worktree (see PLAN.md, Revision round 1).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // The width at which the cards sit above the email (ui/css/send.css).
  var STACKED = '(max-width: 960px)';

  // ctx: see ui/app.js (ns, state, engine, render, rerun, saveFixes, download, focusById, app, root, ...)
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var engine = ctx.engine;
    var messages = ns.messages;
    var view = ns.sendView;

    // The To box of the showing list: { manager, editing, typed, problem, saved, saveProblem }.
    var toView = {};
    // After a save re-runs the file, this manager's list stays showing.
    var keepShowing = null;

    function showingList() {
      return state.result.lists[state.showing];
    }

    function buildShowingEmail() {
      return engine.buildEmail(showingList(), state.result, ns.uiStore.forRun(state.settings));
    }

    function draw() {
      var r = state.result;
      if (keepShowing !== null) {
        var found = view.findList(r, keepShowing);
        if (found >= 0) state.showing = found;
        keepShowing = null;
      }
      state.showing = view.firstShowing(r, state.settings, state.showing, state.sent, state.earlier);
      var list = state.showing >= 0 ? r.lists[state.showing] : null;
      return view.sendScreen({
        result: r,
        settings: state.settings,
        dates: engine,
        asOfIsToday: r.asOf === engine.todayIso(),
        sent: state.sent,
        today: engine.todayIso(),
        earlier: state.earlier,
        sendLogProblem: state.sendLogProblem,
        sendLogKept: state.sendLogKept,
        showing: state.showing,
        email: list && r.totals.balanced ? buildShowingEmail() : null,
        status: state.sendStatus,
        toView: list && !list.isNoManager && toView.manager === list.manager ? toView : {},
        backupTip: state.backupTip
      });
    }

    function setStatus(status) {
      state.sendStatus = status;
      ctx.render();
    }

    // ---------- the To box ----------

    function typedAddress() {
      var input = document.getElementById('to-email');
      return input ? input.value : '';
    }

    function focusToBox() {
      var input = document.getElementById('to-email');
      if (input) { input.focus(); input.select(); }
    }

    // Saved the same way as on Check, so the address is there next time too.
    function saveAddress() {
      var list = showingList();
      var typed = typedAddress();
      if (!ns.cleanDisplay(typed)) { focusToBox(); return; }
      var emails = {};
      emails[list.manager] = typed;
      var outcome = ctx.saveFixes({ emails: emails });
      if (outcome.emailProblems) {
        toView = { manager: list.manager, editing: toView.editing, typed: typed, problem: outcome.emailProblems[list.manager] };
        ctx.render();
        focusToBox();
        return;
      }
      toView = { manager: list.manager, saved: outcome.ok, saveProblem: outcome.ok ? '' : outcome.problem };
      keepShowing = list.manager;
      state.sendStatus = null;
      ctx.rerun();
    }

    function changeAddress() {
      toView = { manager: showingList().manager, editing: true };
      ctx.render();
      focusToBox();
    }

    function cancelChange() {
      toView = {};
      ctx.render();
    }

    function onKeydown(event) {
      if (event.target.id !== 'to-email') return;
      if (event.key === 'Enter') { event.preventDefault(); saveAddress(); }
      else if (event.key === 'Escape' && toView.editing) { event.preventDefault(); cancelChange(); }
    }

    // ---------- showing a list ----------

    // On a phone the email is under the cards, so go to it; on a wide screen keep her place.
    function showList(el) {
      state.showing = Number(el.getAttribute('data-index'));
      state.sendStatus = null;
      toView = {};
      ctx.render();
      var stacked = ctx.root.matchMedia && ctx.root.matchMedia(STACKED).matches;
      var panel = document.getElementById('email-panel');
      if (stacked && panel) {
        panel.scrollIntoView({ block: 'start' });
        panel.focus({ preventScroll: true });
      } else {
        var name = ctx.app.querySelector('.list-card-name[data-index="' + state.showing + '"]');
        if (name) name.focus();
      }
    }

    // ---------- copying and downloads ----------

    function openMail(href) {
      var link = document.createElement('a');
      link.href = href;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }

    function selectEmailText() {
      var body = document.getElementById('email-body');
      var selection = ctx.root.getSelection();
      var range = document.createRange();
      range.selectNodeContents(body);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    // Selecting is lost if the page redraws, so this message goes in without a redraw.
    function showStatusInPlace() {
      var box = document.getElementById('send-status');
      if (box) box.innerHTML = view.statusHtml(state.sendStatus);
    }

    function copy(andOpen) {
      var list = showingList();
      var email = buildShowingEmail();
      var mailto = engine.mailtoLink(email);
      var env = { clipboard: navigator.clipboard, ClipboardItem: ctx.root.ClipboardItem, Blob: Blob, selectText: selectEmailText };
      return ns.uiClipboard.copyEmail(email, env).then(function (how) {
        if (how === 'selected') {
          state.sendStatus = { kind: 'problem', text: messages.ui.copyBlocked(), mailto: andOpen ? mailto : '' };
          showStatusInPlace();
          return;
        }
        setStatus({ kind: 'good', text: view.doneText(andOpen ? 'copied-open' : 'copied', list) });
        if (andOpen) openMail(mailto);
      });
    }

    function downloadDraft() {
      var list = showingList();
      ctx.download(engine.toEml(buildShowingEmail(), ns.uiStore.forRun(state.settings)), view.draftFileName(list, state.result.asOf), 'message/rfc822');
      setStatus({ kind: 'good', text: view.doneText('draft', list) });
    }

    // Without the spreadsheet library (vendor/xlsx.full.min.js) the emails still work, so
    // she is told in Keep a record, not sent to the "Something went wrong" screen.
    function downloadSpreadsheet() {
      if (!ctx.root.XLSX) {
        if (ctx.root.console) ctx.root.console.error('Stuck candidates: vendor/xlsx.full.min.js did not load, so the spreadsheet cannot be made');
        setStatus({ kind: 'problem', where: 'record', text: messages.ui.spreadsheetMissing() });
        return;
      }
      // A big file takes a few seconds: she sees that first, then the download.
      setStatus({ kind: 'busy', where: 'record', text: messages.ui.spreadsheetMaking() });
      setTimeout(function () {
        try {
          makeSpreadsheet();
        } catch (error) {
          // Too many rows for the spreadsheet: told in Keep a record, and the emails still work (QA-19).
          if (ctx.root.console) ctx.root.console.error('Stuck candidates: the spreadsheet could not be made', error);
          setStatus({ kind: 'problem', where: 'record', text: messages.ui.spreadsheetFailed(state.result.rowsRead) });
        }
      }, 30);
    }

    function makeSpreadsheet() {
      var sheet = engine.buildSpreadsheet(state.result, ctx.sending());
      if (!sheet || !sheet.xlsx) throw new Error('the spreadsheet builder returned no file');
      ctx.download(sheet.xlsx, view.spreadsheetFileName(state.result.asOf), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      setStatus({ kind: 'good', where: 'record', text: view.doneText('spreadsheet') });
    }

    // A new window to print from; if the browser blocks it, the report is saved as a file instead.
    function printReport() {
      var html = engine.buildReport(state.result, ns.uiStore.forRun(state.settings), ctx.sending());
      var win = ctx.root.open('', '_blank');
      if (!win) {
        ctx.download(html, 'Stuck candidates report ' + state.result.asOf + '.html', 'text/html');
        setStatus({ kind: 'good', where: 'record', text: view.doneText('report') });
        return;
      }
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(function () { win.print(); }, 300);
    }

    // The card's tick and the one beside the buttons do the same: kept in the sending record.
    // Taking a tick off asks first, so a mis-click never changes the record (R2-5).
    function onSentTick(el) {
      var list = state.result.lists[Number(el.getAttribute('data-sent'))];
      if (!list) return;
      if (!el.checked && !ctx.root.confirm(messages.ui.untickQuestion(list.manager, list.isNoManager))) {
        el.checked = true;
        return;
      }
      ctx.setSent(list, el.checked);
      ctx.render();
      var tick = document.getElementById(el.id);
      if (tick) tick.focus();
    }

    // The list changed after it was ticked and she sent it again: the list as it is now is
    // marked as sent, and the first send is kept with it (R2-1).
    function markAgain(el) {
      var list = state.result.lists[Number(el.getAttribute('data-index'))];
      if (!list) return;
      ctx.setSent(list, true);
      ctx.render();
      var tick = document.getElementById('sent-panel');
      if (tick) tick.focus();
    }

    return {
      draw: draw,
      onSentTick: onSentTick,
      onChange: function (target) { if (target.hasAttribute('data-sent')) onSentTick(target); },
      onKeydown: onKeydown,
      onNewFile: function () { toView = {}; keepShowing = null; },
      actions: {
        'show-list': showList,
        'to-save': saveAddress,
        'to-change': changeAddress,
        'to-cancel': cancelChange,
        'copy-open': function () { return copy(true); },
        'copy-only': function () { return copy(false); },
        'download-draft': downloadDraft,
        'download-spreadsheet': downloadSpreadsheet,
        'print-report': printReport,
        'sent-again': markAgain
      }
    };
  }

  return { uiSendActions: { install: install } };
});
