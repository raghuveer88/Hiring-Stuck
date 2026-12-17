'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { toEml, mailtoLink } = require('../src/eml.js');
const { buildEmail } = require('../src/email.js');
const { resultSample } = require('../fixtures/result-sample.js');
const defaultSettings = require('../settings.js');
const { mergeSettings } = require('../src/settings-tools.js');

function danaEmail() {
  const result = JSON.parse(JSON.stringify(resultSample));
  const list = result.lists[0];
  list.email = 'dana.wu@example.com';
  return buildEmail(list, result, defaultSettings);
}

// Splits an .eml into its headers (unfolded) and its MIME parts, decoded.
function parseEml(eml) {
  const [head, ...rest] = eml.split('\r\n\r\n');
  const headers = {};
  head.replace(/\r\n /g, ' ').split('\r\n').forEach((line) => {
    const at = line.indexOf(': ');
    headers[line.slice(0, at)] = line.slice(at + 2);
  });
  const boundary = headers['Content-Type'].match(/boundary="([^"]+)"/)[1];
  const body = rest.join('\r\n\r\n');
  const parts = body.split('--' + boundary).slice(1, -1).map((chunk) => {
    const [partHead, partBody] = chunk.replace(/^\r\n/, '').split('\r\n\r\n');
    return {
      head: partHead,
      text: Buffer.from(partBody.replace(/\r\n/g, ''), 'base64').toString('utf8')
    };
  });
  return { headers, boundary, body, parts };
}

function decodeWords(value) {
  return value.split(' ').map((word) => {
    const m = word.match(/^=\?UTF-8\?B\?([^?]*)\?=$/);
    assert.ok(m, 'not an encoded word: ' + word);
    const decoded = Buffer.from(m[1], 'base64').toString('utf8');
    assert.ok(!decoded.includes('�'), 'a character was split between words');
    return decoded;
  }).join('');
}

test('every line ends in CRLF', () => {
  const eml = toEml(danaEmail(), defaultSettings);
  assert.ok(eml.endsWith('\r\n'));
  assert.doesNotMatch(eml, /[^\r]\n/, 'no bare LF');
  assert.doesNotMatch(eml, /\r[^\n]/, 'no bare CR');
  eml.split('\r\n').forEach((line) => assert.ok(line.length <= 78, 'line too long: ' + line));
});

const ME = mergeSettings(defaultSettings, { company: { officeManagerName: 'Office Manager', officeManagerEmail: 'office@example.com' } });

test('the headers make an unsent draft from the office manager', () => {
  const { headers } = parseEml(toEml(danaEmail(), ME));
  assert.equal(headers.From, '"Office Manager" <office@example.com>');
  assert.equal(headers.To, 'dana.wu@example.com');
  assert.equal(headers.Subject, 'Candidates waiting on a next step (as of Mon 30 Nov)');
  assert.equal(headers['X-Unsent'], '1');
  assert.equal(headers['MIME-Version'], '1.0');
  assert.match(headers['Content-Type'], /^multipart\/alternative; boundary="[^"]+"$/);
});

test('the text and html parts are UTF-8, and decode back to the email', () => {
  const email = danaEmail();
  const { parts, boundary } = parseEml(toEml(email, defaultSettings));
  assert.equal(parts.length, 2);
  assert.match(parts[0].head, /^Content-Type: text\/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64$/);
  assert.match(parts[1].head, /^Content-Type: text\/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64$/);
  assert.equal(parts[0].text, email.text.replace(/\n/g, '\r\n'));
  assert.ok(parts[0].text.includes('Act now · 12'), 'the middle dot survives');
  assert.ok(parts[1].text.includes(email.html));
  assert.match(parts[1].text, /^<!DOCTYPE html>/);
  assert.match(parts[1].text, /<meta charset="utf-8">/);
  assert.ok(!email.text.includes(boundary) && !email.html.includes(boundary));
});

test('the multipart ends with a closing boundary', () => {
  const eml = toEml(danaEmail(), defaultSettings);
  const { boundary } = parseEml(eml);
  assert.ok(eml.endsWith('\r\n--' + boundary + '--\r\n'));
  const markers = eml.split('\r\n').filter((l) => l.startsWith('--' + boundary));
  assert.deepEqual(markers, ['--' + boundary, '--' + boundary, '--' + boundary + '--']);
});

test('a subject that is not plain ASCII is RFC 2047 encoded, without splitting characters', () => {
  const email = Object.assign(danaEmail(), { subject: 'Café list · José Núñez · ' + 'ñ'.repeat(40) + ' (as of Mon 30 Nov)' });
  const eml = toEml(email, defaultSettings);
  const { headers } = parseEml(eml);
  assert.equal(decodeWords(headers.Subject), email.subject);
  eml.split('\r\n').filter((l) => l.includes('=?UTF-8?B?')).forEach((line) => {
    line.trim().replace(/^Subject: /, '').split(' ').forEach((w) => assert.ok(w.length <= 75));
  });
});

test('a sender name that is not plain ASCII is encoded too', () => {
  const settings = mergeSettings(ME, { company: { officeManagerName: 'Zoë Ruiz' } });
  const { headers } = parseEml(toEml(danaEmail(), settings));
  const [name, address] = headers.From.split(' <');
  assert.equal(decodeWords(name), 'Zoë Ruiz');
  assert.equal(address, 'office@example.com>');
});

test('quotes in a sender name are escaped', () => {
  const settings = mergeSettings(ME, { company: { officeManagerName: 'Pat "PJ" Lee' } });
  assert.equal(parseEml(toEml(danaEmail(), settings)).headers.From, '"Pat \\"PJ\\" Lee" <office@example.com>');
});

test('no From line while her email isn\'t set: the draft opens from her own account (QA-15)', () => {
  const { headers } = parseEml(toEml(danaEmail(), defaultSettings));
  assert.equal(headers.From, undefined);
  assert.equal(headers['X-Unsent'], '1');
});

test('no To line when the manager has no email yet', () => {
  const eml = toEml(Object.assign(danaEmail(), { to: '' }), defaultSettings);
  assert.doesNotMatch(eml, /^To:/m);
  assert.match(eml, /^X-Unsent: 1\r$/m);
});

test('a line break in the subject cannot add a header', () => {
  const eml = toEml(Object.assign(danaEmail(), { subject: 'Hello\r\nBcc: someone@example.com' }), defaultSettings);
  assert.doesNotMatch(eml, /^Bcc:/m);
  assert.match(eml, /^Subject: Hello Bcc: someone@example.com\r$/m);
});

test('mailtoLink carries To and subject, with &, ? and spaces escaped', () => {
  const link = mailtoLink({ to: 'dana.wu@example.com', subject: 'Q&A? Mon 30 Nov', text: 'body', html: '<p>body</p>' });
  assert.equal(link, 'mailto:dana.wu@example.com?subject=Q%26A%3F%20Mon%2030%20Nov');
  assert.doesNotMatch(link, /body/);
});

test('mailtoLink for the sample subject, and with no address yet', () => {
  const email = danaEmail();
  assert.equal(mailtoLink(email), 'mailto:dana.wu@example.com?subject=Candidates%20waiting%20on%20a%20next%20step%20(as%20of%20Mon%2030%20Nov)');
  assert.equal(mailtoLink(Object.assign(email, { to: '' })).indexOf('mailto:?subject='), 0);
});

test('mailtoLink escapes an address that could add fields', () => {
  const link = mailtoLink({ to: 'a@example.com?cc=b@example.com&x', subject: 'Hi' });
  assert.equal(link, 'mailto:a@example.com%3Fcc%3Db@example.com%26x?subject=Hi');
});
