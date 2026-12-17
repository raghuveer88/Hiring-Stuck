// Copying an email: HTML and text together (so it pastes with its layout), then
// text only, then, if the browser allows neither, the email is selected on screen
// so she can press Ctrl+C. Each step that fails is logged; the last outcome is shown to her.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  function logDetail(what, error) {
    if (typeof console !== 'undefined') console.error('Stuck candidates: ' + what, error);
  }

  function writeRich(email, env) {
    if (!env.clipboard || typeof env.clipboard.write !== 'function' || typeof env.ClipboardItem !== 'function') {
      return Promise.reject(new Error('rich copy is not available in this browser'));
    }
    var item = new env.ClipboardItem({
      'text/html': new env.Blob([email.html], { type: 'text/html' }),
      'text/plain': new env.Blob([email.text], { type: 'text/plain' })
    });
    return env.clipboard.write([item]);
  }

  function writeText(email, env) {
    if (!env.clipboard || typeof env.clipboard.writeText !== 'function') {
      return Promise.reject(new Error('text copy is not available in this browser'));
    }
    return env.clipboard.writeText(email.text);
  }

  // env: { clipboard, ClipboardItem, Blob, selectText } -> Promise of 'rich' | 'text' | 'selected'
  function copyEmail(email, env) {
    return Promise.resolve()
      .then(function () { return writeRich(email, env); })
      .then(function () { return 'rich'; }, function (error) {
        logDetail('copying the email with its layout did not work, trying text only', error);
        return writeText(email, env).then(function () { return 'text'; });
      })
      .then(null, function (error) {
        logDetail('copying did not work, selecting the email instead', error);
        env.selectText();
        return 'selected';
      });
  }

  return { uiClipboard: { copyEmail: copyEmail } };
});
