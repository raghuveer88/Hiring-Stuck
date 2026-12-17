#!/usr/bin/env node
// The command-line version of the stuck candidates tool: the same engine as the
// page, for reviewers, tests and later automatic runs (PLAN 4.5).
//
//   node bin/stuck.js <file> [--as-of YYYY-MM-DD] [--settings my-settings.json] [--out folder]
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
  '  node bin/stuck.js <file> [--as-of YYYY-MM-DD] [--settings my-settings.json] [--out folder]',
  '',
  'Example:',
  '  node bin/stuck.js samples/discovered-sample.csv --as-of 2026-11-30',
  '',
  'Options:',
  '  <file>              the export: a .csv, .xlsx or .xls file',
  '  --as-of YYYY-MM-DD  the day to count up to. Without it, today is used.',
  '  --settings FILE     a settings backup (.json) to use instead of the defaults',
  '  --out FOLDER        where to save the emails and the report. Without it, "out".',
  '  --help              show this help',
  '',
  'It prints a summary, then saves in <folder>/<date>/: a draft email (.eml) and a',
  'plain-text copy (.txt) for each manager, all-rows.xlsx (what happened to every',
  'row) and report.html (a printable report). Nothing is sent: you check and send.'
].join('\n');

const VALUE_OPTIONS = { '--as-of': 'asOf', '--settings': 'settings', '--out': 'out' };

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
  if (!isFile(args.file)) return usageProblem('The tool couldn\'t find the file "' + args.file + '". Check the name and the folder.');
  if (args.asOf !== undefined && !isRealIsoDate(args.asOf)) {
    return usageProblem('"' + args.asOf + '" isn\'t a date the tool can use. Write it as year-month-day, for example 2026-11-30.');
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

function printFatal(engine, fatal) {
  const intro = engine.messages.FATAL_INTRO;
  line(intro.title + '.');
  line(intro.subtitle);
  line();
  line(fatal.problem + '.');
  line(fatal.detail);
  if (fatal.columnsFound) line('Columns in the file: ' + engine.messages.joinAnd(fatal.columnsFound) + '.');
  if (fatal.namesLookedFor) line('Names the tool looks for: ' + engine.messages.joinAnd(fatal.namesLookedFor) + '.');
  line();
  line('What to do:');
  fatal.whatToDo.forEach(step => line('  - ' + step));
}

function setAsideDetail(engine, result) {
  const count = engine.messages.count;
  const copies = result.setAside.filter(s => s.reason === 'exact-copy').length;
  const older = result.setAside.length - copies;
  const parts = [];
  if (copies) parts.push(count(copies, 'exact copy', 'exact copies'));
  if (older) parts.push(count(older, 'older record'));
  return parts.join(', ');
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
  rows.forEach(r => line('  ' + r[0].padEnd(15) + String(r[1]).padStart(6) + (r[2] && r[1] ? '   ' + r[2] : '')));
}

function listLabel(list, settings) {
  if (list.isNoManager) return 'No manager (sent to you, ' + (list.email || settings.company.officeManagerEmail) + ')';
  return list.manager + (list.noEmailYet ? ' (no email address yet)' : ' (' + list.email + ')');
}

function listCounts(counts) {
  const c = counts;
  return c.stuck + ' stuck, ' + c.comingUp + ' coming up, ' + c.needsCheck + ' ' + (c.needsCheck === 1 ? 'needs' : 'need') + ' a check';
}

function printSummary(engine, result, settings, asOfWasGiven) {
  line('Stuck candidates');
  line();
  line('Read ' + engine.messages.count(result.rowsRead, 'row') + ' from ' + result.fileName + '.');
  line('Days counted up to ' + engine.formatLong(result.asOf) + (asOfWasGiven ? '' : ' (today)') + '.');
  const t = result.totals;
  const accounted = t.stuck + t.comingUp + t.needsCheck + t.fine + t.closed + t.setAside + t.blank;
  if (t.balanced) line('All ' + result.rowsRead + ' rows accounted for.');
  else line(engine.messages.note.totalsDontAddUp(result.rowsRead, accounted).headline);
  line();
  printTotals(engine, result, settings);
  line();
  line('Lists');
  result.lists.forEach(list => line('  ' + listLabel(list, settings) + ': ' + listCounts(list.counts)));
  if (result.notes.length) {
    line();
    line('Things to know');
    result.notes.forEach(printNote);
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
  let base = list.isNoManager ? 'no-manager' : engine.normalizeKey(list.manager).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!base) base = 'manager';
  let name = base, n = 2;
  while (used[name]) name = base + '-' + n++;
  used[name] = true;
  return name;
}

function isEmptyList(list) {
  return !(list.counts.stuck || list.counts.comingUp || list.counts.needsCheck);
}

function plainTextEmail(email) {
  return 'To: ' + (email.to || '(no email address yet)') + '\nSubject: ' + email.subject + '\n\n' + email.text + '\n';
}

// Returns the names of the files saved, in order.
function saveOutputs(engine, result, settings, folder, withEmails) {
  fs.mkdirSync(folder, { recursive: true });
  const saved = [];
  const save = (name, content) => { fs.writeFileSync(path.join(folder, name), content); saved.push(name); };
  if (withEmails) {
    const used = {};
    result.lists.forEach(list => {
      if (settings.email.skipEmpty && isEmptyList(list)) return;
      const email = engine.buildEmail(list, result, settings);
      const name = fileNameFor(engine, list, used);
      save(name + '.eml', engine.toEml(email, settings));
      save(name + '.txt', plainTextEmail(email));
    });
  }
  save('all-rows.xlsx', Buffer.from(engine.buildSpreadsheet(result).xlsx));
  save('report.html', engine.buildReport(result, settings));
  return saved;
}

// ---------- Main ----------

function buildSettings(engine, args) {
  const settings = engine.upgradeSettings(engine.mergeSettings(engine.defaultSettings, args.settingsOverrides || {}), engine.defaultSettings);
  return { settings, problems: engine.checkSettings(settings) };
}

function checkFile(engine, args, settings) {
  const fileName = path.basename(args.file);
  const read = engine.readFile(fileName, fs.readFileSync(args.file), settings);
  if (read.fatal) return { fatal: read.fatal };
  const asOf = args.asOf || engine.todayIso();
  const result = engine.run({ fileName, table: read.table, asOf, settings });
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
  saved.forEach(name => line('  ' + name));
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
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    debug(err);
    console.error('Something went wrong and the tool stopped, so nothing is half done.\n' +
      'Try again. If it happens again, run it with STUCK_DEBUG=1 and send the output to whoever set up this tool.');
    process.exitCode = 1;
  }
}
