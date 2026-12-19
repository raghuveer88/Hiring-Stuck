// Reading and counting dates. Inside the tool a date is always 'YYYY-MM-DD' text.
// All day maths uses Date.UTC on whole days, so the computer's time zone can
// never move a date by a day. The only local-time calls are todayIso() and
// nowLocalStamp(), the time she ticks "Mark as sent".
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize) {
  'use strict';

  var DAY_MS = 86400000;
  var MIN_YEAR = 1900;
  var MAX_YEAR = 2099;
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
    'august', 'september', 'october', 'november', 'december'];

  // Patterns work on normalizeKey text, so letters are already lowercase.
  var ISO_WITH_TIME = /^(\d{4}-\d{1,2}-\d{1,2})t(\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}(?::?\d{2})?)?)$/;
  var TRAILING_TIME = /^(.*?)\s+\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s*(?:am|pm|a\.m\.|p\.m\.))?$/;
  var YEAR_FIRST = /^(\d{4})([\/\-.])(\d{1,2})\2(\d{1,2})$/;
  var NUMERIC = /^(\d{1,2})([\/\-.])(\d{1,2})\2(\d{2}|\d{4})$/;
  var DAY_MONTH_NAME = /^(\d{1,2})[\s\-]+([a-z]+)\.?[\s\-,]+(\d{2}|\d{4})$/;
  var MONTH_NAME_DAY = /^([a-z]+)\.?[\s\-]+(\d{1,2}),?[\s\-]+(\d{2}|\d{4})$/;
  var ISO_TEXT = /^(\d{4})-(\d{2})-(\d{2})$/;
  // 'Thu 12 Nov 2026', the tool's own style, and 'Thursday, November 12, 2026'.
  var LEADING_WEEKDAY = /^(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\.?,?\s+/;
  // An Excel day number that reached a CSV as text: 2000 to 2099 only, so a
  // score or a phone number is never taken for a date.
  var EXCEL_NUMBER = /^(\d{5})(?:\.\d+)?$/;
  var EXCEL_FIRST = 36526;
  var EXCEL_LAST = 73050;

  // ---- Reading a date someone typed ----

  // parseDate('11/12/2026', 'monthFirst') -> { date: '2026-11-12' }
  // or { problem: 'missing' | 'unreadable' | 'day-first-only' | 'month-first-only' }.
  function parseDate(text, order) {
    var shown = normalize.cleanDisplay(text);
    if (shown === '') return { problem: 'missing' };
    var datePart = datePartOf(shown);
    if (datePart === null) return { problem: 'unreadable' };
    var serial = EXCEL_NUMBER.exec(datePart);
    if (serial && +serial[1] >= EXCEL_FIRST && +serial[1] <= EXCEL_LAST) return { date: excelSerialToIso(+serial[1], false) };
    return readDatePart(datePart, order === 'dayFirst' ? 'dayFirst' : 'monthFirst');
  }

  function datePartOf(shown) {
    var part = dropTime(normalize.normalizeKey(shown));
    return part === null ? null : part.replace(LEADING_WEEKDAY, '');
  }

  // Which order a written date can only be read in: 'dayFirst' for 25/11/2026,
  // 'monthFirst' for 11/25/2026, null for 10/11/2026 (either) and for dates
  // with a month name or the year first, which are always clear.
  function onlyOrder(text) {
    var shown = normalize.cleanDisplay(text);
    var part = shown === '' ? null : datePartOf(shown);
    var m = part === null ? null : NUMERIC.exec(part);
    if (!m) return null;
    var first = +m[1];
    var second = +m[3];
    var year = fullYear(m[4]);
    if (first > 12 && isRealDate(year, second, first)) return 'dayFirst';
    if (second > 12 && isRealDate(year, first, second)) return 'monthFirst';
    return null;
  }

  // Takes the written date and ignores any time after it. Time zones are never
  // converted: '2026-11-12T23:30:00-08:00' is 12 November, as written.
  // Returns null when what follows the date is not a time.
  function dropTime(key) {
    var iso = ISO_WITH_TIME.exec(key);
    if (iso) return iso[1];
    var timed = TRAILING_TIME.exec(key);
    return timed ? timed[1] : key;
  }

  function readDatePart(text, order) {
    var m = YEAR_FIRST.exec(text);
    if (m) return dateOrUnreadable(+m[1], +m[3], +m[4]);
    m = NUMERIC.exec(text);
    if (m) return readNumeric(+m[1], +m[3], fullYear(m[4]), order);
    m = DAY_MONTH_NAME.exec(text);
    if (m) return dateOrUnreadable(fullYear(m[3]), monthFromName(m[2]), +m[1]);
    m = MONTH_NAME_DAY.exec(text);
    if (m) return dateOrUnreadable(fullYear(m[3]), monthFromName(m[1]), +m[2]);
    return { problem: 'unreadable' };
  }

  // 11/12/2026 is 12 November month first. 25/11/2026 only works day first
  // (and 11/25/2026 only month first), which is its own problem so the tool
  // can suggest changing the date order.
  function readNumeric(first, second, year, order) {
    var month = order === 'dayFirst' ? second : first;
    var day = order === 'dayFirst' ? first : second;
    if (isRealDate(year, month, day)) return { date: toIso(year, month, day) };
    if (isRealDate(year, day, month)) return { problem: order === 'dayFirst' ? 'month-first-only' : 'day-first-only' };
    return { problem: 'unreadable' };
  }

  function dateOrUnreadable(year, month, day) {
    return isRealDate(year, month, day) ? { date: toIso(year, month, day) } : { problem: 'unreadable' };
  }

  // Two-digit years are this century: '26' is 2026.
  function fullYear(digits) {
    return digits.length === 2 ? 2000 + Number(digits) : Number(digits);
  }

  // 'nov', 'november' and 'sept' are fine; 'novem' is not. Returns 0 when unknown.
  function monthFromName(word) {
    for (var i = 0; i < 12; i++) {
      var full = MONTH_NAMES[i];
      if (word === full || word === full.slice(0, 3) || (i === 8 && word === 'sept')) return i + 1;
    }
    return 0;
  }

  function isRealDate(year, month, day) {
    if (year < MIN_YEAR || year > MAX_YEAR) return false;
    if (month < 1 || month > 12 || day < 1) return false;
    return day <= daysInMonth(year, month);
  }

  function daysInMonth(year, month) {
    if (month === 2) return isLeapYear(year) ? 29 : 28;
    return [4, 6, 9, 11].indexOf(month) >= 0 ? 30 : 31;
  }

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function toIso(year, month, day) {
    return year + '-' + pad2(month) + '-' + pad2(day);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  // ---- Day maths on 'YYYY-MM-DD' text ----

  function isoToDayNumber(iso) {
    var m = ISO_TEXT.exec(String(iso));
    if (!m) throw new TypeError('Expected a date written as YYYY-MM-DD, got "' + iso + '"');
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS;
  }

  function dayNumberToIso(dayNumber) {
    return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
  }

  // 0 = Sunday ... 6 = Saturday. 1 Jan 1970 (day 0) was a Thursday.
  function weekdayOf(dayNumber) {
    return ((dayNumber + 4) % 7 + 7) % 7;
  }

  function isWorkingDay(dayNumber) {
    var w = weekdayOf(dayNumber);
    return w !== 0 && w !== 6;
  }

  // Whole calendar days from one date to another: to - from.
  function daysBetween(fromIso, toIso) {
    return isoToDayNumber(toIso) - isoToDayNumber(fromIso);
  }

  function addDays(iso, n) {
    return dayNumberToIso(isoToDayNumber(iso) + n);
  }

  // Counted days after fromIso, up to and including toIso.
  // 'working' counts Monday to Friday only. Negative when toIso is earlier.
  function countDays(fromIso, toIso, mode) {
    if (mode !== 'working') return daysBetween(fromIso, toIso);
    var from = isoToDayNumber(fromIso);
    var to = isoToDayNumber(toIso);
    return to >= from ? workingDaysAfter(from, to) : -workingDaysAfter(to, from);
  }

  // Working days d with from < d <= to. Any 7 days in a row hold exactly 5.
  function workingDaysAfter(from, to) {
    var span = to - from;
    var count = Math.floor(span / 7) * 5;
    for (var d = from + Math.floor(span / 7) * 7 + 1; d <= to; d++) {
      if (isWorkingDay(d)) count++;
    }
    return count;
  }

  // The date n counted days after iso, so that countDays(iso, result, mode) is n.
  // In 'working' mode the result is always a working day (when n is not 0),
  // going back as well as forward.
  function addCountedDays(iso, n, mode) {
    if (mode !== 'working' || n === 0) return addDays(iso, n);
    var day = isoToDayNumber(iso);
    return dayNumberToIso(n > 0 ? stepForward(day, n) : stepBack(day, -n));
  }

  function stepForward(day, n) {
    var weeks = Math.floor((n - 1) / 5);
    var left = n - weeks * 5;
    day += weeks * 7;
    while (left > 0) {
      day++;
      if (isWorkingDay(day)) left--;
    }
    return day;
  }

  function stepBack(day, n) {
    var left = n;
    while (left > 0) {
      if (isWorkingDay(day)) left--;
      day--;
    }
    while (!isWorkingDay(day)) day--;
    return day;
  }

  // ---- Excel ----

  // Excel stores dates as day counts. In the usual 1900 system serial 1 is
  // 1 Jan 1900, and serial 60 is 29 Feb 1900, a day that never existed (an old
  // Lotus bug Excel kept). It comes back as '1900-02-29', which parseDate calls
  // unreadable, so that row goes to "Needs a check" instead of being guessed.
  // Mac workbooks may use the 1904 system, where serial 0 is 1 Jan 1904.
  // Any time of day is dropped. Returns null when the number is not a date.
  function excelSerialToIso(serial, date1904) {
    if (typeof serial !== 'number' || !isFinite(serial)) return null;
    var day = Math.floor(serial);
    if (date1904) return day < 0 || day > 2957003 ? null : dayNumberToIso(isoToDayNumber('1904-01-01') + day);
    if (day < 1 || day > 2958465) return null;
    if (day === 60) return '1900-02-29';
    var epoch = day < 60 ? '1899-12-31' : '1899-12-30';
    return dayNumberToIso(isoToDayNumber(epoch) + day);
  }

  // ---- Today and labels ----

  // Today's date where the computer is. For the page and the command line
  // only: the engine and the tests are always given the date to count up to.
  function todayIso() {
    var now = Date.now();
    var offsetMs = new Date(now).getTimezoneOffset() * 60000;
    return new Date(now - offsetMs).toISOString().slice(0, 10);
  }

  // 'YYYY-MM-DDTHH:MM' for the moment ms, in a zone offsetMinutes behind UTC (as getTimezoneOffset gives it).
  function stampFrom(ms, offsetMinutes) {
    return new Date(ms - offsetMinutes * 60000).toISOString().slice(0, 16);
  }

  // Now, on this computer's clock, as 'YYYY-MM-DDTHH:MM'.
  function nowLocalStamp() {
    var now = Date.now();
    return stampFrom(now, new Date(now).getTimezoneOffset());
  }

  // On the screen: '10:42' on the day itself, 'Mon 30 Nov, 10:42' on another day.
  function formatSentAt(stamp, today) {
    var day = stamp.slice(0, 10);
    return day === today ? stamp.slice(11, 16) : formatShort(day) + ', ' + stamp.slice(11, 16);
  }

  // In the report and the spreadsheet, which are kept: 'Mon 30 Nov 2026, 10:42'.
  function formatStamp(stamp) {
    return formatLong(stamp.slice(0, 10)) + ', ' + stamp.slice(11, 16);
  }

  // 'Mon 30 Nov'
  function formatShort(iso) {
    return WEEKDAYS[weekdayOf(isoToDayNumber(iso))] + ' ' + formatDayMonth(iso);
  }

  // 'Mon 30 Nov 2026'
  function formatLong(iso) {
    return formatShort(iso) + ' ' + iso.slice(0, 4);
  }

  // '30 Nov'
  function formatDayMonth(iso) {
    isoToDayNumber(iso);
    return Number(iso.slice(8, 10)) + ' ' + MONTHS[Number(iso.slice(5, 7)) - 1];
  }

  return {
    parseDate: parseDate,
    onlyOrder: onlyOrder,
    daysBetween: daysBetween,
    countDays: countDays,
    addDays: addDays,
    addCountedDays: addCountedDays,
    excelSerialToIso: excelSerialToIso,
    todayIso: todayIso,
    stampFrom: stampFrom,
    nowLocalStamp: nowLocalStamp,
    formatSentAt: formatSentAt,
    formatStamp: formatStamp,
    formatShort: formatShort,
    formatLong: formatLong,
    formatDayMonth: formatDayMonth
  };
});
