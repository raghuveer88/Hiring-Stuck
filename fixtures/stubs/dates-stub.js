// DELETE AT MERGE. Temporary stand-in for src/dates.js, which the `reading`
// session is writing in parallel. Only the three formatting functions the
// output files use (PLAN 4.1), with UTC maths only.
//
// Requiring this file also redirects `require('./dates.js')` from src/ to this
// stand-in, but only while src/dates.js does not exist. Once the real file is
// merged this file does nothing, and deleting it is the only cleanup.
'use strict';

const fs = require('fs');
const path = require('path');
const Module = require('module');

const SRC_DIR = path.join(__dirname, '..', '..', 'src');
const REAL_DATES = path.join(SRC_DIR, 'dates.js');

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function partsOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

function formatDayMonth(iso) {
  const p = partsOf(iso);
  return p.d + ' ' + MONTHS[p.m - 1];
}

function formatShort(iso) {
  return DAYS[partsOf(iso).weekday] + ' ' + formatDayMonth(iso);
}

function formatLong(iso) {
  return formatShort(iso) + ' ' + partsOf(iso).y;
}

const stub = { formatShort, formatLong, formatDayMonth };

if (!fs.existsSync(REAL_DATES)) {
  const originalResolve = Module._resolveFilename;
  Module._resolveFilename = function (request, parent, ...rest) {
    const fromSrc = parent && parent.filename && path.dirname(parent.filename) === SRC_DIR;
    if (request === './dates.js' && fromSrc) return __filename;
    return originalResolve.call(this, request, parent, ...rest);
  };
}

module.exports = stub;
