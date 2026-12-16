// STAND-IN, DELETED AT MERGE. Owned by the rules worktree, for its tests only.
//
// src/dates.js and src/columns.js are being written in the reading worktree.
// Until they arrive, this file stands in for them, with only what the rules
// tests need: the three date formats in the sample (plus month-first numbers
// that only make sense day first), calendar and working-day counting,
// formatShort, and column mapping by name.
//
// Requiring this file makes `require('./dates.js')` and `require('./columns.js')`
// inside src/ load this stand-in, but ONLY while the real file is missing.
// Once the real files are merged they load as normal, and this file and the
// one `require('../fixtures/stubs/reading-stub.js')` line in each test go.
'use strict';

const fs = require('fs');
const path = require('path');
const Module = require('module');
const { normalizeHeader } = require('../../src/normalize.js');
const messages = require('../../src/messages.js').messages;

const SRC = path.join(__dirname, '..', '..', 'src');
const DAY = 86400000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad(n) { return String(n).padStart(2, '0'); }

function toUtc(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms) { return new Date(ms).toISOString().slice(0, 10); }

function makeIso(y, m, d) {
  const ms = Date.UTC(y, m - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return y + '-' + pad(m) + '-' + pad(d);
}

function parseDate(text, order) {
  const t = String(text === null || text === undefined ? '' : text).trim();
  if (!t) return { problem: 'missing' };
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return dateOrProblem(makeIso(+m[1], +m[2], +m[3]));
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const first = +m[1], second = +m[2], year = +m[3];
    if (order === 'dayFirst') return dateOrProblem(makeIso(year, second, first));
    if (first > 12 && second <= 12 && makeIso(year, second, first)) return { problem: 'day-first-only' };
    return dateOrProblem(makeIso(year, first, second));
  }
  m = t.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
  if (m && MONTHS.indexOf(m[2].toLowerCase()) >= 0) {
    return dateOrProblem(makeIso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]));
  }
  return { problem: 'unreadable' };
}

function dateOrProblem(iso) { return iso ? { date: iso } : { problem: 'unreadable' }; }

function addDays(iso, n) { return fromUtc(toUtc(iso) + n * DAY); }

function daysBetween(fromIso, toIso) { return Math.round((toUtc(toIso) - toUtc(fromIso)) / DAY); }

function isWorkingDay(iso) {
  const day = new Date(toUtc(iso)).getUTCDay();
  return day !== 0 && day !== 6;
}

// Working days after fromIso, up to and including toIso.
function countDays(fromIso, toIso, mode) {
  if (mode !== 'working') return daysBetween(fromIso, toIso);
  let count = 0;
  for (let d = addDays(fromIso, 1); d <= toIso; d = addDays(d, 1)) if (isWorkingDay(d)) count++;
  return count;
}

function addCountedDays(iso, n, mode) {
  if (mode !== 'working') return addDays(iso, n);
  let d = iso;
  for (let left = n; left > 0;) { d = addDays(d, 1); if (isWorkingDay(d)) left--; }
  return d;
}

function formatShort(iso) {
  const date = new Date(toUtc(iso));
  return WEEKDAYS[date.getUTCDay()] + ' ' + date.getUTCDate() + ' ' + MONTH_LABELS[date.getUTCMonth()];
}

function mapColumns(headerRow, settings) {
  const found = {};
  const ignored = [];
  headerRow.forEach(function (header, index) {
    const key = normalizeHeader(header);
    const field = Object.keys(settings.columns).find(function (f) {
      return settings.columns[f].some(function (name) { return normalizeHeader(name) === key; });
    });
    if (field && found[field] === undefined) found[field] = index;
    else if (key) ignored.push(header);
  });
  let fatal = null;
  if (found.status === undefined) fatal = messages.fatal.noStatusColumn(headerRow, settings.columns.status);
  else if (found.name === undefined && found.email === undefined) {
    fatal = messages.fatal.noNameOrEmail(headerRow, settings.columns.name.concat(settings.columns.email));
  }
  return { found, headers: headerRow, ignored, fatal };
}

const STANDS_IN_FOR = {
  'dates.js': { parseDate, daysBetween, countDays, addDays, addCountedDays, formatShort },
  'columns.js': { mapColumns }
};

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  const base = path.basename(request);
  const fromSrc = parent && parent.filename && path.dirname(parent.filename) === SRC;
  if (fromSrc && STANDS_IN_FOR[base] && !fs.existsSync(path.join(SRC, base))) return __filename + '#' + base;
  return originalResolve.call(this, request, parent, isMain, options);
};
Object.keys(STANDS_IN_FOR).forEach(function (base) {
  const id = __filename + '#' + base;
  const stand = new Module(id);
  stand.filename = id;
  stand.loaded = true;
  stand.exports = STANDS_IN_FOR[base];
  require.cache[id] = stand;
});

module.exports = STANDS_IN_FOR;
