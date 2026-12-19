'use strict';

// These tests must pass the same in every time zone. Run them again with
//   TZ=Pacific/Auckland node --test test/dates.test.js
//   TZ=America/Los_Angeles node --test test/dates.test.js
// The first test prints the zone and offset, to prove the zone really changed.

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseDate, daysBetween, countDays, addDays, addCountedDays,
  excelSerialToIso, todayIso, formatShort, formatLong, formatDayMonth
} = require('../src/dates.js');
const dates = require('../src/dates.js');

const ok = date => ({ date });
const problem = name => ({ problem: name });

test('time zone this run uses', t => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const offset = -new Date(Date.UTC(2026, 10, 12)).getTimezoneOffset() / 60;
  t.diagnostic('time zone: ' + zone + ' (TZ=' + (process.env.TZ || 'not set') + '), UTC' + (offset >= 0 ? '+' : '') + offset + ' on 12 Nov 2026');
});

test('year-first dates are always clear', () => {
  for (const order of ['monthFirst', 'dayFirst']) {
    assert.deepEqual(parseDate('2026-11-12', order), ok('2026-11-12'));
    assert.deepEqual(parseDate('2026/11/12', order), ok('2026-11-12'));
    assert.deepEqual(parseDate('2026-1-5', order), ok('2026-01-05'));
  }
});

test('numeric dates read month first', () => {
  for (const text of ['11/12/2026', '11-12-2026', '11.12.2026', '11/12/26']) {
    assert.deepEqual(parseDate(text, 'monthFirst'), ok('2026-11-12'), text);
  }
  assert.deepEqual(parseDate('1/5/2026', 'monthFirst'), ok('2026-01-05'));
});

test('numeric dates read day first', () => {
  for (const text of ['12/11/2026', '12-11-2026', '12.11.2026', '12/11/26']) {
    assert.deepEqual(parseDate(text, 'dayFirst'), ok('2026-11-12'), text);
  }
  assert.deepEqual(parseDate('5/1/2026', 'dayFirst'), ok('2026-01-05'));
});

test('the order defaults to month first', () => {
  assert.deepEqual(parseDate('11/12/2026'), ok('2026-11-12'));
});

test('dates with month names read the same in either order', () => {
  const texts = ['12 Nov 2026', '12-Nov-2026', 'Nov 12 2026', 'Nov 12, 2026', 'November 12, 2026',
    '12 November 2026', '12 Nov 26', 'Nov. 12, 2026'];
  for (const order of ['monthFirst', 'dayFirst']) {
    for (const text of texts) assert.deepEqual(parseDate(text, order), ok('2026-11-12'), text + ' ' + order);
  }
});

test('month names in any capitals', () => {
  for (const text of ['12 NOV 2026', '12 nov 2026', '12 nOv 2026', 'NOVEMBER 12, 2026', 'november 12, 2026']) {
    assert.deepEqual(parseDate(text, 'monthFirst'), ok('2026-11-12'), text);
  }
  assert.deepEqual(parseDate('3 Sept 2026'), ok('2026-09-03'));
  assert.deepEqual(parseDate('3 Novem 2026'), problem('unreadable'));
  assert.deepEqual(parseDate('3 Smarch 2026'), problem('unreadable'));
});

test('a date that only makes sense day first', () => {
  assert.deepEqual(parseDate('25/11/2026', 'monthFirst'), problem('day-first-only'));
  assert.deepEqual(parseDate('25/11/2026', 'dayFirst'), ok('2026-11-25'));
  // With day first, the reverse case is its own problem too, so the tool can say so.
  assert.deepEqual(parseDate('11/25/2026', 'dayFirst'), problem('month-first-only'));
  assert.deepEqual(parseDate('25/13/2026', 'dayFirst'), problem('unreadable'));
});

test('onlyOrder: which order a written date can only be read in', () => {
  assert.equal(dates.onlyOrder('25/11/2026'), 'dayFirst');
  assert.equal(dates.onlyOrder('25-11-2026 09:00'), 'dayFirst');
  assert.equal(dates.onlyOrder('11/25/2026'), 'monthFirst');
  assert.equal(dates.onlyOrder('10-11-2026'), null, 'either way');
  assert.equal(dates.onlyOrder('12/12/2026'), null);
  assert.equal(dates.onlyOrder('31/02/2026'), null, 'no real date either way');
  for (const clear of ['2026-11-25', '25 Nov 2026', 'Nov 25, 2026', '', '46351']) assert.equal(dates.onlyOrder(clear), null, clear);
});

test('the tool\'s own style with a weekday, and a spelled-out weekday, are read', () => {
  assert.deepEqual(parseDate('Thu 12 Nov 2026'), ok('2026-11-12'));
  assert.deepEqual(parseDate('Thursday, November 12, 2026'), ok('2026-11-12'));
  assert.deepEqual(parseDate('Sat. 14 Nov 2026'), ok('2026-11-14'));
  assert.deepEqual(parseDate('Thu 11/12/2026', 'monthFirst'), ok('2026-11-12'));
  assert.deepEqual(parseDate('Mon 12 Smarch 2026'), problem('unreadable'));
});

test('an Excel day number that reached a CSV as text is read, only for 2000 to 2099', () => {
  assert.deepEqual(parseDate('46338'), ok('2026-11-12'));
  assert.deepEqual(parseDate('46338.75'), ok('2026-11-12'));
  assert.deepEqual(parseDate('36526'), ok('2000-01-01'));
  assert.deepEqual(parseDate('73050'), ok('2099-12-31'));
  for (const text of ['12345', '85', '5550123', '73051']) assert.deepEqual(parseDate(text), problem('unreadable'), text);
});

test('impossible dates are unreadable', () => {
  for (const text of ['02/30/2026', '13/13/2026', '00/10/2026', '2026-02-30', '2026-13-01', '31 Apr 2026', '32/01/2026']) {
    assert.deepEqual(parseDate(text, 'monthFirst'), problem('unreadable'), text);
  }
});

test('leap days', () => {
  assert.deepEqual(parseDate('2/29/2028'), ok('2028-02-29'));
  assert.deepEqual(parseDate('2/29/2026'), problem('unreadable'));
  assert.deepEqual(parseDate('2/29/2000'), ok('2000-02-29'));
  assert.deepEqual(parseDate('29 Feb 2100'), problem('unreadable'));
  assert.deepEqual(parseDate('1900-02-29'), problem('unreadable'));
});

test('blank is missing; placeholders and junk are unreadable', () => {
  for (const text of ['', '   ', null, undefined, ' ']) {
    assert.deepEqual(parseDate(text), problem('missing'), JSON.stringify(text));
  }
  for (const text of ['N/A', 'n/a', '-', 'TBD', 'soon', '11/12', '2026', '11/12-2026', '11//12/2026']) {
    assert.deepEqual(parseDate(text), problem('unreadable'), text);
  }
});

test('years outside 1900 to 2099 are unreadable', () => {
  assert.deepEqual(parseDate('11/12/1899'), problem('unreadable'));
  assert.deepEqual(parseDate('2100-01-01'), problem('unreadable'));
  assert.deepEqual(parseDate('1/1/1900'), ok('1900-01-01'));
  assert.deepEqual(parseDate('12/31/2099'), ok('2099-12-31'));
});

test('ISO with a time keeps the written date and never converts the time zone', () => {
  assert.deepEqual(parseDate('2026-11-12T23:30:00-08:00'), ok('2026-11-12'));
  assert.deepEqual(parseDate('2026-11-12T00:30:00+13:00'), ok('2026-11-12'));
  assert.deepEqual(parseDate('2026-11-12T22:00:00Z'), ok('2026-11-12'));
  assert.deepEqual(parseDate('2026-11-12T22:00:00.000Z'), ok('2026-11-12'));
  assert.deepEqual(parseDate('2026-11-12T22:00'), ok('2026-11-12'));
  assert.deepEqual(parseDate('2026-11-12Tlater'), problem('unreadable'));
});

test('a date followed by a time ignores the time', () => {
  assert.deepEqual(parseDate('11/12/2026 9:30 AM'), ok('2026-11-12'));
  assert.deepEqual(parseDate('11/12/2026 21:30'), ok('2026-11-12'));
  assert.deepEqual(parseDate('11/12/2026 9:30:15 pm'), ok('2026-11-12'));
  assert.deepEqual(parseDate('2026-11-12 09:30:00'), ok('2026-11-12'));
  assert.deepEqual(parseDate('12 Nov 2026 9:30'), ok('2026-11-12'));
  assert.deepEqual(parseDate('25/11/2026 9:30', 'monthFirst'), problem('day-first-only'));
  assert.deepEqual(parseDate('11/12/2026 maybe'), problem('unreadable'));
});

test('extra spaces and odd space characters are fine', () => {
  assert.deepEqual(parseDate('  11/12/2026  '), ok('2026-11-12'));
  assert.deepEqual(parseDate('12 Nov 2026'), ok('2026-11-12'));   // non-breaking spaces
  assert.deepEqual(parseDate('12   Nov   2026'), ok('2026-11-12'));
});

test('the three formats in the sample file', () => {
  assert.deepEqual(parseDate('2026-11-10'), ok('2026-11-10'));
  assert.deepEqual(parseDate('12 Nov 2026'), ok('2026-11-12'));
  assert.deepEqual(parseDate('11/12/2026'), ok('2026-11-12'));
});

test('daysBetween across month ends and year ends', () => {
  assert.equal(daysBetween('2026-11-12', '2026-11-30'), 18);
  assert.equal(daysBetween('2026-11-30', '2026-12-01'), 1);
  assert.equal(daysBetween('2026-01-31', '2026-03-01'), 29);
  assert.equal(daysBetween('2028-01-31', '2028-03-01'), 30);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(daysBetween('2026-12-20', '2027-01-10'), 21);
  assert.equal(daysBetween('2026-11-30', '2026-11-12'), -18);
  assert.equal(daysBetween('2026-11-30', '2026-11-30'), 0);
});

test('daysBetween across the US daylight-saving changes stays whole', () => {
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);   // clocks go forward 8 Mar
  assert.equal(daysBetween('2026-03-08', '2026-03-09'), 1);
  assert.equal(daysBetween('2026-10-31', '2026-11-02'), 2);   // clocks go back 1 Nov
  assert.equal(daysBetween('2026-11-01', '2026-11-02'), 1);
  assert.equal(daysBetween('2026-03-01', '2026-11-30'), 274);
});

test('day maths rejects text that is not YYYY-MM-DD', () => {
  assert.throws(() => daysBetween('11/12/2026', '2026-11-30'), TypeError);
  assert.throws(() => addDays('', 1), TypeError);
});

test('countDays in calendar mode is daysBetween', () => {
  assert.equal(countDays('2026-11-20', '2026-11-30', 'calendar'), 10);
  assert.equal(countDays('2026-11-30', '2026-11-20', 'calendar'), -10);
});

test('countDays in working mode skips the weekend', () => {
  // Fri 20 Nov to Mon 23 Nov: Sat and Sun are skipped, Mon counts.
  assert.equal(countDays('2026-11-20', '2026-11-23', 'working'), 1);
  assert.equal(countDays('2026-11-20', '2026-11-22', 'working'), 0);   // only the weekend
  assert.equal(countDays('2026-11-21', '2026-11-23', 'working'), 1);   // from Saturday
  assert.equal(countDays('2026-11-16', '2026-11-30', 'working'), 10);  // two full weeks
  assert.equal(countDays('2026-11-12', '2026-11-30', 'working'), 12);
  assert.equal(countDays('2026-11-30', '2026-11-30', 'working'), 0);
  assert.equal(countDays('2026-11-23', '2026-11-20', 'working'), -1);
  assert.equal(countDays('2026-12-24', '2027-01-04', 'working'), 7);   // over a year end
});

test('working count matches a slow day-by-day count for many spans', () => {
  for (let start = 0; start < 14; start++) {
    const from = addDays('2026-11-01', start);
    for (let span = 0; span < 40; span++) {
      const to = addDays(from, span);
      let slow = 0;
      for (let d = 1; d <= span; d++) {
        const wd = formatShort(addDays(from, d)).slice(0, 3);
        if (wd !== 'Sat' && wd !== 'Sun') slow++;
      }
      assert.equal(countDays(from, to, 'working'), slow, from + ' to ' + to);
    }
  }
});

test('addDays', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-03-07', 2), '2026-03-09');
  assert.equal(addDays('2026-11-12', 0), '2026-11-12');
});

test('addCountedDays in calendar mode', () => {
  assert.equal(addCountedDays('2026-11-12', 8, 'calendar'), '2026-11-20');
  assert.equal(addCountedDays('2026-11-28', 3, 'calendar'), '2026-12-01');
});

test('addCountedDays in working mode lands on a working day', () => {
  assert.equal(addCountedDays('2026-11-20', 1, 'working'), '2026-11-23');   // Fri + 1 = Mon
  assert.equal(addCountedDays('2026-11-20', 3, 'working'), '2026-11-25');   // Fri + 3 = Wed
  assert.equal(addCountedDays('2026-11-21', 5, 'working'), '2026-11-27');   // Sat + 5 = Fri
  assert.equal(addCountedDays('2026-11-16', 5, 'working'), '2026-11-23');   // Mon + 5 = next Mon
  assert.equal(addCountedDays('2026-11-23', -1, 'working'), '2026-11-20');  // Mon - 1 = Fri
  assert.equal(addCountedDays('2026-11-21', 0, 'working'), '2026-11-21');
});

test('addCountedDays and countDays agree in both modes', () => {
  for (const mode of ['calendar', 'working']) {
    for (let start = 0; start < 7; start++) {
      const from = addDays('2026-11-16', start);
      for (let n = -12; n <= 30; n++) {
        const result = addCountedDays(from, n, mode);
        assert.equal(countDays(from, result, mode), n, mode + ' ' + from + ' ' + n);
        if (mode === 'working' && n !== 0) assert.doesNotMatch(formatShort(result), /^(Sat|Sun)/, from + ' ' + n);
      }
    }
  }
});

test('excelSerialToIso', () => {
  assert.equal(excelSerialToIso(46338), '2026-11-12');
  assert.equal(excelSerialToIso(46338.75), '2026-11-12');   // a time of day is dropped
  assert.equal(excelSerialToIso(45658), '2025-01-01');
  assert.equal(excelSerialToIso(1), '1900-01-01');
  assert.equal(excelSerialToIso(59), '1900-02-28');
  assert.equal(excelSerialToIso(61), '1900-03-01');
  assert.equal(excelSerialToIso(2958465), '9999-12-31');
});

test('serial 60 is the fake 29 Feb 1900, which then reads as unreadable', () => {
  assert.equal(excelSerialToIso(60), '1900-02-29');
  assert.deepEqual(parseDate(excelSerialToIso(60)), problem('unreadable'));
});

test('excelSerialToIso gives null for numbers that are not dates', () => {
  for (const value of [0, 0.5, -1, 2958466, NaN, Infinity, '46338', null, undefined]) {
    assert.equal(excelSerialToIso(value), null, String(value));
  }
});

test('excelSerialToIso in the 1904 date system of some Mac workbooks', () => {
  assert.equal(excelSerialToIso(0, true), '1904-01-01');
  assert.equal(excelSerialToIso(46338 - 1462, true), '2026-11-12');
  assert.equal(excelSerialToIso(-1, true), null);
});

test('formatting dates for people', () => {
  assert.equal(formatShort('2026-11-30'), 'Mon 30 Nov');
  assert.equal(formatShort('2026-12-07'), 'Mon 7 Dec');
  assert.equal(formatShort('2026-12-06'), 'Sun 6 Dec');
  assert.equal(formatLong('2026-11-30'), 'Mon 30 Nov 2026');
  assert.equal(formatLong('2027-01-01'), 'Fri 1 Jan 2027');
  assert.equal(formatDayMonth('2026-11-30'), '30 Nov');
  assert.equal(formatDayMonth('2026-03-08'), '8 Mar');
  assert.throws(() => formatShort('30/11/2026'), TypeError);
});

test('todayIso gives the date where the computer is', t => {
  // A fixed moment, so the test never depends on the real date:
  // 23:30 UTC on 12 Nov is already 13 Nov in Auckland and still 12 Nov in Los Angeles.
  const moment = Date.UTC(2026, 10, 12, 23, 30);
  t.mock.method(Date, 'now', () => moment);
  const expected = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(moment);
  assert.equal(todayIso(), expected);
  assert.match(todayIso(), /^\d{4}-\d{2}-\d{2}$/);
});

test('stampFrom: the local time as text, from a moment and the zone offset', () => {
  const { stampFrom } = require('../src/dates.js');
  const ms = Date.UTC(2026, 10, 30, 16, 42); // 30 Nov 2026, 16:42 UTC
  assert.equal(stampFrom(ms, 0), '2026-11-30T16:42');
  assert.equal(stampFrom(ms, 360), '2026-11-30T10:42', 'six hours behind UTC, like Chicago in winter');
  assert.equal(stampFrom(ms, -780), '2026-12-01T05:42', 'thirteen hours ahead: already the next day');
});

test('formatSentAt: the time alone on the day itself, the day and time on another day', () => {
  const { formatSentAt } = require('../src/dates.js');
  assert.equal(formatSentAt('2026-11-30T10:42', '2026-11-30'), '10:42');
  assert.equal(formatSentAt('2026-11-30T10:42', '2026-12-01'), 'Mon 30 Nov, 10:42');
});

test('formatStamp: the full date and time, for the report and spreadsheet', () => {
  const { formatStamp } = require('../src/dates.js');
  assert.equal(formatStamp('2026-11-30T09:05'), 'Mon 30 Nov 2026, 09:05');
});
