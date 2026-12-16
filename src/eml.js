// An email as an .eml draft file (desktop Outlook opens it as unsent, thanks to
// X-Unsent: 1), and as a mailto: link carrying only the To and the subject.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory();
    for (var k in api) ns[k] = api[k];
  }
})(this, function () {
  'use strict';

  var CRLF = '\r\n';
  // Base64 never contains "=_" (= is only padding at a line end), so this
  // boundary cannot appear inside either part.
  var BOUNDARY = '=_stuck_candidates_alternative';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var MAX_WORD_BYTES = 45; // 45 bytes -> 60 base64 chars -> 72-char encoded word (limit 75)

  function utf8Bytes(text) {
    return new TextEncoder().encode(text);
  }

  function base64(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] +
        (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') +
        (i + 2 < bytes.length ? B64[n & 63] : '=');
    }
    return out;
  }

  function base64Lines(text) {
    var encoded = base64(utf8Bytes(text));
    var lines = [];
    for (var i = 0; i < encoded.length; i += 76) lines.push(encoded.slice(i, i + 76));
    return lines.join(CRLF);
  }

  function isAscii(text) {
    return /^[\x20-\x7e]*$/.test(text);
  }

  // A header value may never break onto a new header (no injected "Bcc:").
  function oneLine(text) {
    return String(text || '').replace(/[\r\n]+/g, ' ');
  }

  // RFC 2047: =?UTF-8?B?...?= words, never splitting a character between words.
  function encodedWords(text) {
    var words = [];
    var chunk = '';
    var chunkBytes = 0;
    Array.from(text).forEach(function (ch) {
      var size = utf8Bytes(ch).length;
      if (chunkBytes + size > MAX_WORD_BYTES) {
        words.push(chunk);
        chunk = '';
        chunkBytes = 0;
      }
      chunk += ch;
      chunkBytes += size;
    });
    if (chunk) words.push(chunk);
    return words.map(function (w) { return '=?UTF-8?B?' + base64(utf8Bytes(w)) + '?='; }).join(CRLF + ' ');
  }

  function headerText(text) {
    var value = oneLine(text);
    return isAscii(value) ? value : encodedWords(value);
  }

  function mailbox(name, address) {
    var cleanName = oneLine(name);
    var cleanAddress = oneLine(address);
    if (!cleanName) return cleanAddress;
    var shownName = isAscii(cleanName)
      ? '"' + cleanName.replace(/(["\\])/g, '\\$1') + '"'
      : encodedWords(cleanName);
    return shownName + ' <' + cleanAddress + '>';
  }

  function htmlDocument(bodyHtml) {
    return '<!DOCTYPE html>\n<html><head><meta charset="utf-8"></head><body style="margin: 0;">\n' +
      bodyHtml + '\n</body></html>';
  }

  function toCrlf(text) {
    return String(text).replace(/\r\n|\r|\n/g, CRLF);
  }

  function part(contentType, body) {
    return [
      '--' + BOUNDARY,
      'Content-Type: ' + contentType + '; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      base64Lines(toCrlf(body))
    ].join(CRLF);
  }

  function toEml(email, settings) {
    var company = (settings && settings.company) || {};
    var headers = [];
    if (company.officeManagerEmail) headers.push('From: ' + mailbox(company.officeManagerName, company.officeManagerEmail));
    if (email.to) headers.push('To: ' + oneLine(email.to));
    headers.push('Subject: ' + headerText(email.subject));
    headers.push('MIME-Version: 1.0');
    headers.push('X-Unsent: 1');
    headers.push('Content-Type: multipart/alternative; boundary="' + BOUNDARY + '"');
    return headers.join(CRLF) + CRLF + CRLF +
      part('text/plain', email.text) + CRLF +
      part('text/html', htmlDocument(email.html)) + CRLF +
      '--' + BOUNDARY + '--' + CRLF;
  }

  function mailtoLink(email) {
    var to = encodeURIComponent(oneLine(email.to)).replace(/%40/g, '@');
    return 'mailto:' + to + '?subject=' + encodeURIComponent(oneLine(email.subject));
  }

  return { toEml: toEml, mailtoLink: mailtoLink };
});
