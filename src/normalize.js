// Cleaning up text so the same thing always matches.
// Every comparison in the tool (people, jobs, statuses, managers, column names,
// exact copies) goes through these functions, so all parts agree.
// The original text is always kept for display; only comparisons use these keys.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // Zero-width spaces and joiners, word joiner, byte order mark, soft hyphen.
  var INVISIBLE = /[​-‍⁠﻿­]/g;
  var SINGLE_QUOTES = /[‘’‚‛′`´]/g;
  var DOUBLE_QUOTES = /[“”„‟″]/g;
  var DASHES = /[‐-―−]/g;

  function asText(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  // For showing text: drops invisible characters, makes every kind of space a
  // plain space, squeezes repeats and trims. Capitals and punctuation are kept.
  function cleanDisplay(value) {
    return asText(value).normalize('NFKC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  }

  // For comparing names, jobs, statuses and managers: cleanDisplay, plus plain
  // quotes and dashes, plus lowercase. "  O’Brien " and "o'brien" give the same key.
  function normalizeKey(value) {
    return cleanDisplay(value).replace(SINGLE_QUOTES, "'").replace(DOUBLE_QUOTES, '"')
      .replace(DASHES, '-').toLowerCase();
  }

  // For comparing emails: normalizeKey, no spaces at all, and no "mailto:" or
  // "Name <...>" wrapper. Nothing else is changed (no guessing about dots or plus signs).
  function normalizeEmail(value) {
    var key = normalizeKey(value);
    var bracketed = key.match(/<([^<>]+)>/);
    if (bracketed) key = bracketed[1];
    return key.replace(/^mailto:/, '').replace(/\s+/g, '');
  }

  // For matching column headers: normalizeKey with every space and punctuation
  // mark removed. "Candidate_Name", "candidate name" and "CANDIDATE-NAME" match.
  function normalizeHeader(value) {
    return normalizeKey(value).replace(/[^a-z0-9]/g, '');
  }

  // Words people type for "nobody", such as "N/A", "-", "None", "Unassigned" or "TBD".
  var NOBODY = ['n/a', 'na', 'none', '-', '--', '---', '?', 'unassigned', 'notassigned', 'nomanager', 'tbd', 'tba', 'tbc', 'null', 'nil', 'unknown'];
  function meansNobody(value) {
    return NOBODY.indexOf(normalizeKey(value).replace(/[\s.]/g, '')) >= 0;
  }

  // An assessment score as a number, or null when blank or not a number.
  // Accepts "85", " 85.0 ", "85%" and "85 %". "N/A", "pending" and "-" give null.
  function parseScore(value) {
    var text = cleanDisplay(value).replace(/\s*%$/, '');
    if (!/^[-+]?\d+(\.\d+)?$/.test(text)) return null;
    return Number(text);
  }

  return {
    cleanDisplay: cleanDisplay,
    normalizeKey: normalizeKey,
    normalizeEmail: normalizeEmail,
    normalizeHeader: normalizeHeader,
    meansNobody: meansNobody,
    parseScore: parseScore
  };
});
