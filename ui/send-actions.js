// What the Send screen's buttons do: show a list, copy and open the email,
// download the draft, the spreadsheet and the report. Browser only; installed by ui/app.js.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // ctx: { ns, state, engine, render, goTo, app, root }
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var engine = ctx.engine;
    var messages = ns.messages;

    function showingList() {
      return state.result.lists[state.showing];
    }

    function buildShowingEmail() {
      return engine.buildEmail(showingList(), state.result, state.settings);
    }

    function draw() {
      var r = state.result;
      state.showing = ns.sendView.firstShowing(r, state.settings, state.showing);
      return ns.sendView.sendScreen({
        result: r,
        settings: state.settings,
        dates: engine,
        sent: state.sent,
        showing: state.showing,
        email: state.showing >= 0 && r.totals.balanced ? buildShowingEmail() : null,
        status: state.sendStatus
      });
    }

    function setStatus(status) {
      state.sendStatus = status;
      ctx.render();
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

    function copy(andOpen) {
      var email = buildShowingEmail();
      var mailto = engine.mailtoLink(email);
      var env = { clipboard: navigator.clipboard, ClipboardItem: ctx.root.ClipboardItem, Blob: Blob, selectText: selectEmailText };
      return ns.uiClipboard.copyEmail(email, env).then(function (how) {
        if (how === 'selected') {
          // Selecting is lost if the page redraws, so the message goes in without a redraw.
          state.sendStatus = { kind: 'problem', text: messages.ui.copyBlocked(), mailto: andOpen ? mailto : '' };
          showStatusInPlace();
          return;
        }
        setStatus({ kind: 'good', text: andOpen ? 'Copied. Paste it into the email that just opened.' : 'Copied. Paste it into a new email.' });
        if (andOpen) openMail(mailto);
      }).catch(ctx.showUnexpected);
    }

    function showStatusInPlace() {
      var head = ctx.app.querySelector('.email-head');
      var old = head && head.querySelector('[role="status"], [role="alert"]');
      if (old) old.remove();
      if (!head) return;
      var box = document.createElement('div');
      box.className = 'field-problem';
      box.setAttribute('role', 'alert');
      box.textContent = state.sendStatus.text + ' ';
      if (state.sendStatus.mailto) {
        var link = document.createElement('a');
        link.href = state.sendStatus.mailto;
        link.textContent = 'Open the email';
        box.appendChild(link);
      }
      head.appendChild(box);
    }

    function downloadDraft() {
      var list = showingList();
      download(engine.toEml(buildShowingEmail(), state.settings), ns.sendView.draftFileName(list, state.result.asOf), 'message/rfc822');
      setStatus({ kind: 'good', text: 'The draft was saved to your downloads. Open it to send it from your email app.' });
    }

    function downloadSpreadsheet() {
      var sheet = engine.buildSpreadsheet(state.result);
      if (!sheet || !sheet.xlsx) throw new Error('the spreadsheet builder returned no file');
      download(sheet.xlsx, ns.sendView.spreadsheetFileName(state.result.asOf), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    // A new window to print from; if the browser blocks it, the report is saved as a file instead.
    function printReport() {
      var html = engine.buildReport(state.result, state.settings);
      var win = ctx.root.open('', '_blank');
      if (!win) {
        download(html, 'Stuck candidates report ' + state.result.asOf + '.html', 'text/html');
        setStatus({ kind: 'good', text: 'The report was saved to your downloads. Open it and print it from there.' });
        return;
      }
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(function () { win.print(); }, 300);
    }

    function onSentTick(el) {
      state.sent[el.getAttribute('data-sent')] = el.checked;
      ctx.render();
    }

    return {
      draw: draw,
      onSentTick: onSentTick,
      actions: {
        'show-list': function (el) {
          state.showing = Number(el.getAttribute('data-index'));
          state.sendStatus = null;
          ctx.render();
        },
        'copy-open': function () { return copy(true); },
        'copy-only': function () { return copy(false); },
        'download-draft': downloadDraft,
        'download-spreadsheet': downloadSpreadsheet,
        'print-report': printReport
      }
    };
  }

  return { uiSendActions: { install: install } };
});
