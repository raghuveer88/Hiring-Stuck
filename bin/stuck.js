#!/usr/bin/env node
// The command-line version of the stuck candidates tool: the same engine as the
// page, for reviewers, tests and later automatic runs (PLAN 4.5).
//
//   node bin/stuck.js <file> [--as-of YYYY-MM-DD] [--date-order month-first|day-first]
//                     [--settings my-settings.json] [--out folder]
//
// Exit codes: 0 done, 1 the file can't be used (or something unexpected), 2 a usage mistake.
// Nothing technical is ever printed, unless STUCK_DEBUG=1 is set for whoever set the tool up.
'use strict';

const fs = require('fs');
const path = require('path');

const HELP = [
  'Stuck candidates: turns a Discovered export into one email per hiring manager.',
  '',
  'How to use it:',
  '  node bin/stuck.js <file> [--as-of YYYY-MM-DD] [--date-order month-first|day-first]',
  '                    [--settings my-settings.json] [--out folder]',
  '',
  'Example:',
  '  node bin/stuck.js samples/discovered-sample.csv --as-of 2026-11-30',
  '',
  'Options:',
  '  <file>              the export: a .csv, .xlsx or .xls file',
  '  --as-of YYYY-MM-DD  the day to count up to. Without it, today is used.',
  '  --date-order ORDER  how the file writes dates like 11/12/2026: month-first',
  '                      (12 November) or day-first (11 December). Without it, the',
  '                      settings decide; the standard is month-first.',
  '  --settings FILE     a settings backup (.json) to use instead of the defaults',
  '  --out FOLDER        where to save the emails and the report. Without it, "out".',
  '  --help              show this help',
  '',
  'It prints a summary, then saves in <folder>/<date>/: a draft email (.eml) and a',
  'plain-text copy (.txt) for each manager, all-rows.xlsx (what happened to every',
  'row) and report.html (a printable report). Nothing is sent: you check and send.'
].join('\n');

const VALUE_OPTIONS = { '--as-of': 'asOf', '--date-order': 'dateOrder', '--settings': 'settings', '--out': 'out' };
const DATE_ORDERS = { 'month-first': 'monthFirst', 'day-first': 'dayFirst' };

function usageProblem(text) {
  return { problem: text + '\nRun "node bin/stuck.js --help" to see how to use it.' };
}

function isRealIsoDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function parseArgs(argv) {
  const args = { files: [] };
  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i], value;
    if (arg === '--help' || arg === '-h') return { help: true };
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq > 0) { value = arg.slice(eq + 1); arg = arg.slice(0, eq); }
    if (VALUE_OPTIONS[arg]) {
      if (value === undefined) value = argv[++i];
      if (value === undefined || value === '' || value.startsWith('--')) return usageProblem('The option ' + arg + ' needs a value after it.');
      args[VALUE_OPTIONS[arg]] = value;
    } else if (arg.startsWith('-')) {
      return usageProblem('The tool doesn\'t know the option "' + arg + '".');
    } else {
      args.files.push(arg);
    }
  }
  return checkArgs(args);
}

function checkArgs(args) {
  if (args.files.length === 0) return usageProblem('Say which file to check, for example: node bin/stuck.js export.csv');
  if (args.files.length > 1) return usageProblem('Give one file at a time. You gave ' + args.files.length + ': ' + args.files.join(', ') + '.');
  args.file = args.files[0];
  if (isFolder(args.file)) return usageProblem('"' + args.file + '" is a folder. Give the export file itself, for example ' + path.join(args.file, 'export.csv') + '.');
  if (!isFile(args.file)) return usageProblem('The tool couldn\'t find the file "' + args.file + '". Check the name and the folder.');
  if (args.asOf !== undefined && !isRealIsoDate(args.asOf)) {
    return usageProblem('"' + args.asOf + '" isn\'t a date the tool can use. Write it as year-month-day, for example 2026-11-30.');
  }
  if (args.dateOrder !== undefined && !DATE_ORDERS[args.dateOrder]) {
    return usageProblem('"' + args.dateOrder + '" isn\'t a date order the tool knows. Use month-first or day-first.');
  }
  if (args.settings !== undefined) {
    if (!isFile(args.settings)) return usageProblem('The tool couldn\'t find the settings file "' + args.settings + '".');
    try {
      args.settingsOverrides = JSON.parse(fs.readFileSync(args.settings, 'utf8').replace(/^﻿/, ''));
    } catch (err) {
      debug(err);
      return usageProblem('"' + args.settings + '" isn\'t a settings backup the tool can read. Use the file saved with "Download a backup".');
    }
  }
  args.out = args.out || 'out';
  return args;
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch (err) {
    debug(err);
    return false;
  }
}

function isFolder(file) {
  try {
    return fs.statSync(file).isDirectory();
  } catch (err) {
    debug(err);
    return false;
  }
}

function debug(err) {
  if (process.env.STUCK_DEBUG) console.error(err && err.stack ? err.stack : err);
}

function loadEngine() {
  try {
    return require('../src/index.js');
  } catch (err) {
    debug(err);
    return null;
  }
}

// ---------- Printing ----------

function line(text) { process.stdout.write((text || '') + '\n'); }

// A full stop at the end, unless the text (such as a column name) already has one.
function sentence(text) { return /[.!?]$/.test(text) ? text : text + '.'; }

function printFatal(engine, fatal) {
  const intro = engine.messages.FATAL_INTRO;
  line(intro.title + '.');
  line(intro.subtitle);
  line();
  line(sentence(fatal.problem));
  line(fatal.detail);
  if (fatal.columnsFound) line(sentence('Columns in the file: ' + engine.messages.joinAnd(fatal.columnsFound)));
  if (fatal.namesLookedFor) line(sentence('Names the tool looks for: ' + engine.messages.joinAnd(fatal.namesLookedFor)));
  line();
  line('What to do:');
  fatal.whatToDo.forEach(step => line('  - ' + step));
}

function setAsideDetail(engine, result) {
  return engine.messages.duplicate.summary(result.setAside);
}

function printTotals(engine, result, settings) {
  const t = result.totals;
  const rows = [
    ['Stuck', t.stuck, 'on this week\'s lists'],
    ['Coming up', t.comingUp, 'stuck in the next ' + settings.rules.lookAheadDays + ' days'],
    ['Needs a check', t.needsCheck, 'on this week\'s lists'],
    ['Fine for now', t.fine, 'not stuck yet, not emailed'],
    ['Closed', t.closed, 'hired or rejected'],
    ['Duplicate', t.setAside, setAsideDetail(engine, result)]
  ];
  if (t.blank) rows.push(['Blank lines', t.blank, 'skipped']);
  rows.forEach(r => line('  ' + r[0].padEnd(15) + engine.messages.num(r[1]).padStart(7) + (r[2] && r[1] ? '   ' + r[2] : '')));
}

function listLabel(list, settings) {
  const mine = list.email || settings.company.officeManagerEmail;
  if (list.isNoManager) return 'No manager (your own list, ' + (mine ? 'sent to ' + mine : 'no email address yet') + ')';
  return list.manager + (list.noEmailYet ? ' (no email address yet)' : ' (' + list.email + ')');
}

function listCounts(engine, counts) {
  const c = counts;
  const num = engine.messages.num;
  return num(c.stuck) + ' stuck, ' + num(c.comingUp) + ' coming up, ' + num(c.needsCheck) + ' ' + (c.needsCheck === 1 ? 'needs' : 'need') + ' a check';
}

function printSummary(engine, result, settings, asOfWasGiven) {
  line('Stuck candidates');
  line();
  line('Read ' + engine.messages.count(result.rowsRead, 'row') + ' from ' + result.fileName + '.');
  line('Days counted up to ' + engine.formatLong(result.asOf) + (asOfWasGiven ? '' : ' (today)') + '.');
  const t = result.totals;
  const accounted = t.stuck + t.comingUp + t.needsCheck + t.fine + t.closed + t.setAside + t.blank;
  if (t.balanced) line('All ' + engine.messages.num(result.rowsRead) + ' rows accounted for.');
  else line(engine.messages.note.totalsDontAddUp(result.rowsRead, accounted).headline);
  line();
  printTotals(engine, result, settings);
  line();
  line('Lists');
  result.lists.forEach(list => line('  ' + listLabel(list, settings) + ': ' + listCounts(engine, list.counts)));
  if (result.notes.length) {
    line();
    line('Things to know');
    result.notes.forEach(printNote);
  }
  const hint = result.dateOrderHint || result.otherOrderNewest;
  if (hint) {
    const way = hint.order === 'dayFirst' ? 'day-first' : 'month-first';
    line();
    line('To read them ' + way.replace('-', ' ') + ', run it again with --date-order ' + way + '.');
  }
}

// A headline that is a full sentence goes on its own line; one that runs on into
// its text ("Row 47 is an exact copy of row 5 (Hana Lee, ...)") stays on one line.
function printNote(note) {
  if (/[.!?]$/.test(note.headline)) { line('  - ' + note.headline); line('    ' + note.text); }
  else line('  - ' + note.headline + ' ' + note.text);
}

// ---------- Saving ----------

function fileNameFor(engine, list, used) {
  // Accents come off first, so "José Ñúñez" becomes jose-nunez (QA-30).
  const plain = list.isNoManager ? '' : engine.normalizeKey(list.manager).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let base = list.isNoManager ? 'no-manager' : plain.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!base) base = 'manager';
  let name = base, n = 2;
  while (used[name]) name = base + '-' + n++;
  used[name] = true;
  return name;
}

// Nothing to email: "Coming up" counts only when the emails include it (QA-6).
function isEmptyList(list, settings) {
  const coming = settings.email.includeComingUp === false ? 0 : list.counts.comingUp;
  return !(list.counts.stuck || coming || list.counts.needsCheck);
}

function plainTextEmail(email) {
  return 'To: ' + (email.to || '(no email address yet)') + '\nSubject: ' + email.subject + '\n\n' + email.text + '\n';
}

// Drafts already in the folder, from an earlier run on the same date.
function draftsIn(folder) {
  try {
    return fs.readdirSync(folder).filter(name => /\.(eml|txt)$/i.test(name));
  } catch (err) {
    if (err.code !== 'ENOENT') debug(err);
    return [];
  }
}

// -> { saved: names in order, leftovers: earlier drafts not replaced, spreadsheetFailed }
function saveOutputs(engine, result, settings, folder, withEmails) {
  const before = draftsIn(folder);
  fs.mkdirSync(folder, { recursive: true });
  const saved = [];
  const save = (name, content) => { fs.writeFileSync(path.join(folder, name), content); saved.push(name); };
  if (withEmails) {
    const used = {};
    result.lists.forEach(list => {
      if (settings.email.skipEmpty && isEmptyList(list, settings)) return;
      const email = engine.buildEmail(list, result, settings);
      const name = fileNameFor(engine, list, used);
      save(name + '.eml', engine.toEml(email, settings));
      save(name + '.txt', plainTextEmail(email));
    });
  }
  // A spreadsheet too big to build is its own problem, not the folder's (QA-19).
  let spreadsheetFailed = false;
  let xlsx = null;
  try {
    xlsx = Buffer.from(engine.buildSpreadsheet(result, null, settings).xlsx);
  } catch (err) {
    debug(err);
    spreadsheetFailed = true;
  }
  if (xlsx) save('all-rows.xlsx', xlsx);
  save('report.html', engine.buildReport(result, settings));
  return { saved, spreadsheetFailed, leftovers: before.filter(name => saved.indexOf(name) < 0) };
}

// ---------- Main ----------

function buildSettings(engine, args) {
  const overrides = Object.assign({}, args.settingsOverrides || {});
  if (args.dateOrder) overrides.dateOrder = DATE_ORDERS[args.dateOrder];
  const settings = engine.upgradeSettings(engine.mergeSettings(engine.defaultSettings, overrides), engine.defaultSettings);
  return { settings, problems: engine.checkSettings(settings) };
}

function checkFile(engine, args, settings) {
  const fileName = path.basename(args.file);
  const read = engine.readFile(fileName, fs.readFileSync(args.file), settings);
  if (read.fatal) return { fatal: read.fatal };
  const asOf = args.asOf || engine.todayIso();
  const result = engine.run({ fileName, table: read.table, otherSheets: read.otherSheets, sheet: read.sheet, asOf, settings });
  return { result };
}

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) { line(HELP); return 0; }
  if (args.problem) { console.error(args.problem); return 2; }

  const engine = loadEngine();
  if (!engine) {
    console.error('The tool\'s own files are missing or damaged, so nothing was checked.\n' +
      'Download the tool again, or ask whoever set it up.');
    return 1;
  }
  // The same test the page uses for a backup: [1,2,3] or another app's JSON is refused (QA-21, R2-21).
  if (args.settingsOverrides !== undefined && !engine.isSettingsBackup(args.settingsOverrides)) {
    console.error(usageProblem('"' + args.settings + '" isn\'t a settings backup from this tool, so nothing was checked. Use the file saved with "Download a backup".').problem);
    return 2;
  }
  const { settings, problems } = buildSettings(engine, args);
  if (problems.length) {
    console.error('The settings in "' + args.settings + '" have problems, so nothing was checked:');
    problems.forEach(p => console.error('  - ' + p));
    return 2;
  }

  let checked;
  try {
    checked = checkFile(engine, args, settings);
  } catch (err) {
    debug(err);
    checked = { fatal: engine.messages.fatal.unexpected(path.basename(args.file)) };
  }
  const fatal = checked.fatal || checked.result.fatal;
  if (fatal) { printFatal(engine, fatal); return 1; }

  const result = checked.result;
  printSummary(engine, result, settings, args.asOf !== undefined);
  const folder = path.join(args.out, result.asOf);
  let saved;
  try {
    saved = saveOutputs(engine, result, settings, folder, result.totals.balanced);
  } catch (err) {
    debug(err);
    line();
    line('The results couldn\'t be saved in "' + folder + '". Check that the folder can be written to, then try again.');
    return 1;
  }
  line();
  line('Saved in ' + folder + ':');
  saved.saved.forEach(name => line('  ' + name));
  if (saved.spreadsheetFailed) {
    line();
    line('all-rows.xlsx couldn\'t be made: ' + engine.messages.count(result.rowsRead, 'row') + ' is more than the spreadsheet can hold. ' +
      'The emails and the report are saved.');
  }
  if (saved.leftovers.length) {
    line();
    line('This folder also has drafts from an earlier run: ' + engine.messages.joinAnd(saved.leftovers) + '.');
    line('They are not this run\'s lists. Delete them or move them before you send anything.');
  }
  line();
  if (!result.totals.balanced) {
    line('No emails were saved, because the totals don\'t add up. The report and the spreadsheet show every row.');
    return 1;
  }
  line('Open each .eml file to get a draft in your email app. Check it, then send it.');
  return 0;
}

module.exports = { parseArgs, isRealIsoDate };

if (require.main === module) {
  // Output piped into a program that stops reading early, such as "head", is not a
  // problem: stop quietly instead of printing a stack trace.
  process.stdout.on('error', function (err) {
    if (err.code === 'EPIPE') process.exit(0);
    throw err;
  });
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    debug(err);
    console.error('Something went wrong and the tool stopped, so nothing is half done.\n' +
      'Try again. If it happens again, run it with STUCK_DEBUG=1 and send the output to whoever set up this tool.');
    process.exitCode = 1;
  }
}
