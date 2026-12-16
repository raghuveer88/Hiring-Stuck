'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  cleanDisplay, normalizeKey, normalizeEmail, normalizeHeader, parseScore
} = require('../src/normalize.js');

test('cleanDisplay trims, squeezes spaces and drops invisible characters, but keeps capitals', () => {
  assert.equal(cleanDisplay('  Dana   Wu '), 'Dana Wu');
  assert.equal(cleanDisplay('Dana Wu'), 'Dana Wu');            // non-breaking space
  assert.equal(cleanDisplay('Dana​Wu'), 'DanaWu');             // zero-width space
  assert.equal(cleanDisplay('﻿Status'), 'Status');             // BOM at the start of a cell
  assert.equal(cleanDisplay('Dana\tWu\r\n'), 'Dana Wu');
  assert.equal(cleanDisplay(null), '');
  assert.equal(cleanDisplay(undefined), '');
  assert.equal(cleanDisplay(85), '85');
});

test('normalizeKey makes look-alike text match', () => {
  assert.equal(normalizeKey('  O’Brien '), normalizeKey("o'brien"));   // curly apostrophe
  assert.equal(normalizeKey('Mary–Jane'), normalizeKey('mary-jane'));  // en dash
  assert.equal(normalizeKey('HVAC  Technician'), normalizeKey('hvac technician'));
  assert.equal(normalizeKey('ＨＶＡＣ'), 'hvac');           // full-width letters
  assert.equal(normalizeKey('Interview Scheduled'), 'interview scheduled');
});

test('normalizeKey does not guess: different names stay different', () => {
  assert.notEqual(normalizeKey('Jon Smith'), normalizeKey('John Smith'));
  assert.notEqual(normalizeKey('Mary-Jane'), normalizeKey('Mary Jane'));
  assert.notEqual(normalizeKey('Lopez, Rosa'), normalizeKey('Rosa Lopez'));
});

test('normalizeEmail ignores capitals, spaces and wrappers only', () => {
  assert.equal(normalizeEmail(' Kai.Lopez@Example.COM '), 'kai.lopez@example.com');
  assert.equal(normalizeEmail('kai.lopez @example.com'), 'kai.lopez@example.com');
  assert.equal(normalizeEmail('mailto:kai.lopez@example.com'), 'kai.lopez@example.com');
  assert.equal(normalizeEmail('Kai Lopez <kai.lopez@example.com>'), 'kai.lopez@example.com');
  assert.equal(normalizeEmail('kai.lopez@example.com​'), 'kai.lopez@example.com');
  assert.equal(normalizeEmail(''), '');
  // No guessing about dots or plus signs: these may be different people.
  assert.notEqual(normalizeEmail('kailopez@gmail.com'), normalizeEmail('kai.lopez@gmail.com'));
  assert.notEqual(normalizeEmail('kai+jobs@example.com'), normalizeEmail('kai@example.com'));
});

test('normalizeHeader ignores capitals, spaces and punctuation', () => {
  const key = normalizeHeader('Candidate Name');
  assert.equal(normalizeHeader('candidate_name'), key);
  assert.equal(normalizeHeader(' CANDIDATE-NAME '), key);
  assert.equal(normalizeHeader('﻿Candidate Name'), key);        // BOM on the first header
  assert.equal(normalizeHeader('Status-Date'), normalizeHeader('Status Date'));
  assert.equal(normalizeHeader('E-mail'), 'email');
});

test('parseScore reads numbers and rejects everything else', () => {
  assert.equal(parseScore('85'), 85);
  assert.equal(parseScore(' 85.0 '), 85);
  assert.equal(parseScore('85%'), 85);
  assert.equal(parseScore('85 %'), 85);
  assert.equal(parseScore('0'), 0);
  assert.equal(parseScore(72), 72);
  assert.equal(parseScore(''), null);
  assert.equal(parseScore('   '), null);
  assert.equal(parseScore('N/A'), null);
  assert.equal(parseScore('-'), null);
  assert.equal(parseScore('pending'), null);
  assert.equal(parseScore(null), null);
});
