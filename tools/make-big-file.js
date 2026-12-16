#!/usr/bin/env node
// Makes test files for the stuck candidates tool.
//
//   node tools/make-big-file.js --rows 100000 --out fixtures/messy/big-100k.csv
//   node tools/make-big-file.js --rows 10000 --xlsx --out big-10k.xlsx
//   node tools/make-big-file.js --from samples/discovered-sample.csv --xlsx --out fixtures/messy/sample-copy.xlsx
//
// Generated files are realistic and the same every time (fixed seed): every status,
// the sample's three date formats, about 1% exact copies, 1% blank managers and
// 1% blank dates. Every person has their own email, so the only rows set aside are
// the copies made here; generate() reports how many of each it made, so tests can
// check exact counts. Excel dates are written as numbers with a date format, never
// as JS Dates (SheetJS shifts those by the time zone).
'use strict';

const fs = require('fs');
const path = require('path');

const HEADER = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date', 'Assessment Score'];
const AS_OF = '2026-11-30';
const FIRST = ['Ana', 'Ben', 'Carla', 'Dev', 'Eli', 'Fay', 'Hana', 'Ivan', 'Jade', 'Kai', 'Lena', 'Marco',
  'Nia', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sam', 'Tara', 'Uma', 'Vic', 'Wes', 'Xena', 'Yuri', 'Zoe'];
const LAST = ['Brown', 'Garcia', 'Kim', 'Lee', 'Lopez', 'Nguyen', 'Patel', 'Reyes', 'Santos', 'Smith',
  'Chen', 'Diaz', 'Ford', 'Hart', 'Moss', 'Price', 'Ruiz', 'Stone', 'Wells', 'Young'];
const JOBS = [
  { title: 'Office Assistant', manager: 'Dana Wu' },
  { title: 'Customer Service Rep', manager: 'Dana Wu' },
  { title: 'HVAC Technician', manager: 'Mike Torres' },
  { title: 'Plumber', manager: 'Mike Torres' },
  { title: 'Electrician', manager: 'Sam Ortiz' }
];
// [status, weight, can have a score]
const STATUSES = [
  ['New candidate', 20, false], ['Send Assessment', 15, true], ['Assessment Completed', 15, true],
  ['Interview Requested', 12, true], ['Interview Scheduled', 12, true], ['Offer Sent', 6, true],
  ['Hired', 5, true], ['Rejected', 15, true]
];
const CLOSED = { 'Hired': true, 'Rejected': true };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86400000;

// A small seeded random generator (mulberry32), so the file is the same every time.
function makeRandom(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(random, list) { return list[Math.floor(random() * list.length)]; }

function pickStatus(random) {
  const total = STATUSES.reduce((sum, s) => sum + s[1], 0);
  let roll = random() * total;
  for (const s of STATUSES) { roll -= s[1]; if (roll < 0) return s; }
  return STATUSES[0];
}

function isoParts(iso) { return iso.split('-').map(Number); }

function isoMinusDays(iso, days) {
  const [y, m, d] = isoParts(iso);
  const t = new Date(Date.UTC(y, m - 1, d) - days * DAY_MS);
  return t.toISOString().slice(0, 10);
}

// The sample's three ways of writing a date.
function writeDate(iso, style) {
  const [y, m, d] = isoParts(iso);
  if (style === 0) return iso;
  if (style === 1) return d + ' ' + MONTHS[m - 1] + ' ' + y;
  return String(m).padStart(2, '0') + '/' + String(d).padStart(2, '0') + '/' + y;
}

function csvCell(text) {
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function newPerson(random, index) {
  const first = pick(random, FIRST), last = pick(random, LAST);
  return { name: first + ' ' + last, email: (first + '.' + last + '.' + index + '@example.com').toLowerCase(), jobs: {} };
}

// Returns { rows: string[][] (header first), stats }.
function generate(options) {
  const target = options.rows;
  const random = makeRandom(options.seed === undefined ? 20261130 : options.seed);
  const people = [];
  const rows = [HEADER.slice()];
  const dated = []; // indexes of original rows that have a date: only these are copied
  const stats = { rows: 0, exactCopies: 0, blankManagers: 0, blankDatesOpen: 0, closed: 0, secondJobs: 0 };

  while (rows.length - 1 < target) {
    if (dated.length > 0 && random() < 0.01) {
      rows.push(rows[pick(random, dated)].slice());
      stats.exactCopies++;
      continue;
    }
    let person;
    if (people.length > 0 && random() < 0.02) {
      person = pick(random, people);
      stats.secondJobs++;
    } else {
      person = newPerson(random, people.length + 1);
      people.push(person);
    }
    const freeJobs = JOBS.filter(job => !person.jobs[job.title]);
    if (freeJobs.length === 0) { stats.secondJobs--; continue; }
    const job = pick(random, freeJobs);
    person.jobs[job.title] = true;

    const status = pickStatus(random);
    const closed = !!CLOSED[status[0]];
    const blankManager = random() < 0.01;
    const blankDate = !closed && random() < 0.01; // closed rows always keep a date
    const date = blankDate ? '' : writeDate(isoMinusDays(AS_OF, Math.floor(random() * 60)), Math.floor(random() * 3));
    const score = status[2] && random() < 0.5 ? String(50 + Math.floor(random() * 50)) : '';

    if (blankManager) stats.blankManagers++;
    if (blankDate) stats.blankDatesOpen++;
    if (closed) stats.closed++;
    rows.push([person.name, person.email, job.title, blankManager ? '' : job.manager, status[0], date, score]);
    if (!blankDate) dated.push(rows.length - 1);
  }
  stats.rows = rows.length - 1;
  return { rows, stats };
}

function toCsv(rows) {
  return rows.map(row => row.map(csvCell).join(',')).join('\n') + '\n';
}

// Reads the sample's date formats back to YYYY-MM-DD, for writing Excel date cells.
function readSampleDate(text) {
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  m = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/.exec(text);
  if (m && MONTHS.indexOf(m[2]) >= 0) return [Number(m[3]), MONTHS.indexOf(m[2]) + 1, Number(m[1])];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (m) return [Number(m[3]), Number(m[1]), Number(m[2])];
  return null;
}

function excelSerial(parts) {
  return (Date.UTC(parts[0], parts[1] - 1, parts[2]) - Date.UTC(1899, 11, 30)) / DAY_MS;
}

// Builds an .xlsx: header as text, dates as serial numbers with a date format,
// scores as numbers, everything else as text. Blank cells are left out, as Excel does.
function toXlsx(rows) {
  const XLSX = require('../vendor/xlsx.full.min.js');
  const dateCol = rows[0].indexOf('Status Date');
  const scoreCol = rows[0].indexOf('Assessment Score');
  const sheet = {};
  rows.forEach((row, r) => {
    row.forEach((text, c) => {
      if (text === '') return;
      const ref = XLSX.utils.encode_cell({ r, c });
      const date = r > 0 && c === dateCol ? readSampleDate(text) : null;
      if (date) sheet[ref] = { t: 'n', v: excelSerial(date), z: 'yyyy-mm-dd' };
      else if (r > 0 && c === scoreCol && /^\d+(\.\d+)?$/.test(text)) sheet[ref] = { t: 'n', v: Number(text) };
      else sheet[ref] = { t: 's', v: text };
    });
  });
  sheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Export');
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' });
}

// Splits a simple CSV (no quoted commas or line breaks, like the Discovered sample).
function readSimpleCsv(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.map(line => line.split(','));
}

const HELP = [
  'Makes test files for the stuck candidates tool.',
  '',
  '  node tools/make-big-file.js --rows 100000 --out big-100k.csv',
  '  node tools/make-big-file.js --from samples/discovered-sample.csv --xlsx --out sample-copy.xlsx',
  '',
  '  --rows N      how many candidate rows to make',
  '  --seed N      change the made-up data (the default always gives the same file)',
  '  --from FILE   copy this CSV instead of making rows up',
  '  --xlsx        write an Excel file instead of a CSV',
  '  --out FILE    where to write it'
].join('\n');

function parseArgs(argv) {
  const args = { xlsx: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--xlsx') args.xlsx = true;
    else if (a === '--help') args.help = true;
    else if (a === '--rows' || a === '--seed' || a === '--out' || a === '--from') args[a.slice(2)] = argv[++i];
    else return { problem: 'I don\'t know the option "' + a + '".' };
  }
  if (args.help) return args;
  if (!args.out) return { problem: 'Say where to write the file, with --out.' };
  if (!args.from && !(Number(args.rows) > 0)) return { problem: 'Say how many rows to make, with --rows, or a file to copy, with --from.' };
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { console.log(HELP); return 0; }
  if (args.problem) { console.error(args.problem + '\n\n' + HELP); return 2; }
  let rows, stats = null;
  try {
    if (args.from) rows = readSimpleCsv(fs.readFileSync(args.from, 'utf8'));
    else ({ rows, stats } = generate({ rows: Number(args.rows), seed: args.seed === undefined ? undefined : Number(args.seed) }));
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, args.xlsx ? toXlsx(rows) : toCsv(rows));
  } catch (err) {
    console.error('The file could not be made: ' + err.message);
    return 1;
  }
  console.log('Wrote ' + (rows.length - 1) + ' rows to ' + args.out + (stats ? ' (' + JSON.stringify(stats) + ')' : ''));
  return 0;
}

module.exports = { generate, toCsv, toXlsx, readSimpleCsv, readSampleDate, excelSerial, HEADER, AS_OF };

if (require.main === module) process.exitCode = main();
