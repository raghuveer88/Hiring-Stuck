// End-to-end tests: every messy file in fixtures/messy goes through the whole tool
// (readFile, run, every email, the spreadsheet and the report) and must give the
// answer worked out by hand in fixtures/messy/expected.json.
//
// Part 1 (self-check) needs no engine: it checks the fixtures and the hand-worked
// answers against each other and against src/messages.js.
// Part 2 needs the engine; until the other sessions' work is merged, every one of
// these tests fails with "The engine isn't merged yet".
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { messages } = require('../src/messages.js');
const { mergeSettings } = require('../src/settings-tools.js');
const defaultSettings = require('../settings.js');
const bigFile = require('../tools/make-big-file.js');

const ROOT = path.join(__dirname, '..');
const MESSY = path.join(ROOT, 'fixtures', 'messy');
const expected = require('../fixtures/messy/expected.json');
const AS_OF = expected.asOf;
const GROUPS = ['stuck', 'comingUp', 'needsCheck', 'fine', 'closed'];
const DAY_MS = 86400000;

const filePath = c => (c.path ? path.join(ROOT, c.path) : path.join(MESSY, c.file));
const handWorked = expected.cases.filter(c => !c.fatal && !c.golden);

function loadEngine() {
  try {
    return { engine: require('../src/index.js') };
  } catch (err) {
    const first = String(err.message).split('\n')[0];
    return { missing: (err.code === 'MODULE_NOT_FOUND' ? 'The engine isn\'t merged yet: ' : 'The engine failed to load: ') + first };
  }
}

function settingsFor(c) {
  const settings = mergeSettings(defaultSettings, c.settings || {});
  if (c.addStatuses) settings.statuses = settings.statuses.concat(c.addStatuses);
  return settings;
}

function dayNumber(iso) { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY_MS; }
function addDays(iso, n) { return new Date((dayNumber(iso) + n) * DAY_MS).toISOString().slice(0, 10); }
function limitOf(stage) { return defaultSettings.stages.find(s => s.key === stage).limitDays; }

// Counts CSV rows the simple way: line breaks outside quotes end a row; a final
// line break makes no row. Enough to check the hand-worked row counts.
function countCsvRows(text) {
  let rows = 0, inQuotes = false, rowHasText = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      rows++; rowHasText = false;
    } else rowHasText = true;
  }
  return rows + (rowHasText ? 1 : 0);
}

function buildNote(n) { return messages.note[n.kind].apply(null, n.args); }
function buildReason(r) { return messages.checkReason[r.fn].apply(null, r.args); }
function unescapeHtml(s) {
  return s.replace(/&quot;|&#34;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&');
}
const JARGON = /undefined|\bnull\b|NaN|\[object|status-(not|missing|unknown)|date-(missing|unreadable|day|in-)|no-email|kept-(newer|further)|has-exact/;

// ---------- Part 1: self-check (no engine needed) ----------

test('self-check: every file named in expected.json exists', () => {
  expected.cases.forEach(c => {
    assert.ok(fs.existsSync(filePath(c)), 'missing fixture: ' + filePath(c));
    if (c.golden) assert.ok(fs.existsSync(path.join(ROOT, c.golden)), 'missing golden file: ' + c.golden);
  });
});

test('self-check: every data row is listed exactly once, and the totals add up', () => {
  handWorked.forEach(c => {
    const listed = [].concat(c.records.map(r => r.row), (c.setAside || []).map(s => s.row), c.blankRows || []);
    const want = Array.from({ length: c.rowsRead }, (_, i) => i + 2);
    assert.deepEqual(listed.slice().sort((a, b) => a - b), want, c.name + ': rows listed');
    const sum = GROUPS.reduce((n, g) => n + c.totals[g], 0) + c.totals.setAside + c.totals.blank;
    assert.equal(sum, c.rowsRead, c.name + ': totals add up to the rows read');
    GROUPS.forEach(g => assert.equal(c.records.filter(r => r.group === g).length, c.totals[g], c.name + ': ' + g));
    assert.equal((c.setAside || []).length, c.totals.setAside, c.name + ': set aside');
    assert.equal((c.blankRows || []).length, c.totals.blank, c.name + ': blank');
  });
});

test('self-check: the row counts match the files', () => {
  handWorked.filter(c => c.file.endsWith('.csv')).concat(expected.cases.filter(c => c.fatal && c.fatal.rowsRead !== undefined))
    .forEach(c => {
      const text = fs.readFileSync(filePath(c), 'latin1');
      const want = c.fatal ? c.fatal.rowsRead : c.rowsRead;
      assert.equal(countCsvRows(text) - 1, want, c.name + ': rows read');
    });
});

test('self-check: hand-worked days, stuck-from dates and groups follow the limits', () => {
  handWorked.forEach(c => c.records.forEach(r => {
    const where = c.name + ', row ' + r.row;
    if (r.stage && r.group !== 'closed' && r.group !== 'needsCheck') {
      assert.ok(r.statusDate, where + ': has a date');
      assert.equal(r.days, dayNumber(AS_OF) - dayNumber(r.statusDate), where + ': days');
      const limit = limitOf(r.stage);
      const stuckFrom = addDays(r.statusDate, limit + 1);
      if (r.stuckFrom) assert.equal(r.stuckFrom, stuckFrom, where + ': stuck from');
      const group = r.days > limit ? 'stuck' : (dayNumber(stuckFrom) - dayNumber(AS_OF) <= 7 ? 'comingUp' : 'fine');
      assert.equal(r.group, group, where + ': group');
      if (group !== 'stuck') assert.ok(r.stuckFrom, where + ': coming up and fine rows give stuckFrom');
    }
    if (r.group === 'needsCheck') assert.ok(r.checkReason, where + ': needs-check rows give a reason');
  }));
});

test('self-check: every note and reason is built from src/messages.js wording', () => {
  expected.cases.forEach(c => {
    (c.notes || []).forEach(n => {
      assert.equal(typeof messages.note[n.kind], 'function', c.name + ': note kind ' + n.kind);
      if (n.args) assert.doesNotMatch(JSON.stringify(buildNote(n)), JARGON, c.name + ': ' + n.kind);
    });
    (c.absent || []).forEach(kind => assert.equal(typeof messages.note[kind], 'function', c.name + ': absent kind ' + kind));
    (c.records || []).filter(r => r.checkReason).forEach(r => assert.equal(typeof buildReason(r.checkReason), 'string'));
    if (c.fatal) assert.equal(typeof messages.fatal[c.fatal.kind], 'function', c.name + ': fatal ' + c.fatal.kind);
  });
});

test('self-check: special files hold the bytes their names promise', () => {
  const bytes = name => fs.readFileSync(path.join(MESSY, name));
  assert.deepEqual([...bytes('bom.csv').subarray(0, 3)], [0xEF, 0xBB, 0xBF], 'bom.csv starts with a BOM');
  const crlf = bytes('crlf.csv').toString('latin1');
  assert.ok(crlf.includes('\r\n') && !/[^\r]\n/.test(crlf), 'crlf.csv uses CRLF only');
  assert.ok(!bytes('semicolon.csv').toString().split('\n')[0].includes(','), 'semicolon.csv header has no commas');
  assert.equal(bytes('empty.csv').length, 0, 'empty.csv is 0 bytes');
  const pdf = bytes('pdf-renamed.csv');
  assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.ok(pdf.includes(0), 'the PDF has binary bytes');
  assert.ok(bytes('windows-1252.csv').includes(0xE9) && !bytes('windows-1252.csv').toString('utf8').includes('é'), 'saved as ANSI, not UTF-8');
  assert.ok(bytes('blank-lines.csv').toString().endsWith('\n\n'), 'blank-lines.csv ends with a blank line');
  const match = bytes('lookalikes-match.csv').toString('utf8');
  [' ', '​', '’'].forEach(ch => assert.ok(match.includes(ch), 'lookalikes-match.csv has U+' + ch.charCodeAt(0).toString(16)));
});

test('self-check: the Excel copy holds the sample, with real date cells', () => {
  const XLSX = require('../vendor/xlsx.full.min.js');
  const sheet = XLSX.read(fs.readFileSync(path.join(MESSY, 'sample-copy.xlsx')), { cellNF: true }).Sheets.Export;
  const rows = bigFile.readSimpleCsv(fs.readFileSync(path.join(ROOT, 'samples', 'discovered-sample.csv'), 'utf8'));
  rows.forEach((row, r) => row.forEach((text, c) => {
    const cell = sheet[XLSX.utils.encode_cell({ r, c })];
    const where = 'row ' + (r + 1) + ', column ' + (c + 1);
    if (text === '') return assert.equal(cell, undefined, where + ' is blank');
    if (r > 0 && c === 5) {
      assert.equal(cell.t, 'n', where + ' is a date number');
      assert.ok(XLSX.SSF.is_date(cell.z), where + ' has a date format');
      return assert.equal(cell.v, bigFile.excelSerial(bigFile.readSampleDate(text)), where);
    }
    assert.equal(String(cell.v), text, where);
  }));
});

// ---------- Part 2: through the whole tool (needs the engine) ----------

function withEngine(fn) {
  return () => {
    const loaded = loadEngine();
    if (loaded.missing) assert.fail(loaded.missing);
    fn(loaded.engine);
  };
}

function runFile(engine, c) {
  const settings = settingsFor(c);
  const fileName = path.basename(filePath(c));
  const read = engine.readFile(fileName, fs.readFileSync(filePath(c)), settings);
  if (read.fatal) return { fileName, settings, readFatal: read.fatal };
  return { fileName, settings, result: engine.run({ fileName, table: read.table, asOf: AS_OF, settings }) };
}

function checkFatal(out, c) {
  const want = c.fatal;
  const got = want.from === 'readFile' ? out.readFatal : (out.result && out.result.fatal);
  assert.ok(got, c.name + ': expected the problem "' + messages.fatal[want.kind](out.fileName, [], []).problem + '"');
  assert.equal(got.problem, messages.fatal[want.kind](out.fileName, [], []).problem);
  assert.ok(Array.isArray(got.whatToDo) && got.whatToDo.length > 0, 'says what to do');
  if (want.columnsFound) assert.deepEqual(got.columnsFound, want.columnsFound);
  if (want.namesLookedFor) assert.deepEqual(got.namesLookedFor, want.namesLookedFor);
  if (want.from === 'run') {
    assert.equal(out.result.rowsRead, want.rowsRead === undefined ? out.result.rowsRead : want.rowsRead);
    assert.equal(out.result.totals.balanced, false, 'Send stays locked after a fatal problem');
  }
}

function checkRecord(engine, got, want, where) {
  ['name', 'job', 'manager', 'group', 'stage', 'statusDate', 'days', 'stuckFrom', 'score', 'action'].forEach(key => {
    if (want[key] !== undefined) assert.deepEqual(got[key], want[key], where + ': ' + key);
  });
  (want.flags || []).forEach(flag => assert.ok(got.flags.includes(flag), where + ': flag ' + flag + ' (has ' + got.flags.join(', ') + ')'));
  if (want.alsoApplied) assert.deepEqual(got.alsoApplied, want.alsoApplied, where + ': also applied');
  if (want.checkReason) assert.equal(got.checkReason, buildReason(want.checkReason), where + ': needs-check reason');
}

function checkNotes(result, c) {
  const notes = result.notes;
  (c.notes || []).forEach(n => {
    const ofKind = notes.filter(x => x.kind === n.kind);
    assert.ok(ofKind.length > 0, c.name + ': a "' + n.kind + '" note');
    if (n.startsWith) return assert.ok(ofKind.some(x => x.headline.startsWith(n.startsWith)), c.name + ': ' + n.startsWith);
    if (n.kindOnly) return;
    const want = buildNote(n);
    const same = ofKind.find(x => x.headline === want.headline);
    assert.ok(same, c.name + ': note "' + want.headline + '" (got: ' + ofKind.map(x => x.headline).join(' | ') + ')');
    if (n.compare === 'both') assert.equal(same.text, want.text, c.name + ': note text');
  });
  (c.absent || []).forEach(kind => assert.ok(!notes.some(x => x.kind === kind), c.name + ': no "' + kind + '" note'));
  notes.forEach(x => assert.doesNotMatch(x.headline + ' ' + x.text, JARGON, c.name + ': plain words in notes'));
}

function findList(engine, lists, want) {
  if (want.isNoManager) return lists.find(l => l.isNoManager);
  if (want.managerKey) return lists.find(l => !l.isNoManager && engine.normalizeKey(l.manager) === want.managerKey);
  return lists.find(l => !l.isNoManager && l.manager === want.manager);
}

function checkLists(engine, result, c) {
  if (c.listCount !== undefined) assert.equal(result.lists.filter(l => !l.isNoManager).length, c.listCount, c.name + ': manager lists');
  (c.lists || []).forEach(want => {
    const where = c.name + ': list ' + (want.manager || want.managerKey || 'No manager');
    const list = findList(engine, result.lists, want);
    assert.ok(list, where + ' exists');
    assert.deepEqual(list.counts, want.counts, where + ' counts');
    if (want.to !== undefined) assert.equal(list.email, want.to, where + ' email');
    if (want.noEmailYet !== undefined) assert.equal(list.noEmailYet, want.noEmailYet, where + ' noEmailYet');
    if (want.jobsWithoutManager) assert.deepEqual(list.jobsWithoutManager, want.jobsWithoutManager, where + ' jobs');
  });
}

function checkCase(engine, result, c) {
  assert.equal(result.fatal, null, c.name + ': no fatal problem (got ' + JSON.stringify(result.fatal) + ')');
  assert.equal(result.rowsRead, c.rowsRead, c.name + ': rows read');
  const totals = {};
  Object.keys(c.totals).forEach(k => { totals[k] = result.totals[k]; });
  assert.deepEqual(totals, c.totals, c.name + ': totals');
  assert.equal(result.totals.balanced, true, c.name + ': balanced');

  const byRow = new Map(result.records.map(r => [r.row, r]));
  assert.deepEqual(result.records.map(r => r.row).sort((a, b) => a - b), c.records.map(r => r.row).sort((a, b) => a - b), c.name + ': kept rows');
  c.records.forEach(want => checkRecord(engine, byRow.get(want.row), want, c.name + ', row ' + want.row));
  const setAside = result.setAside.map(s => ({ row: s.row, reason: s.reason, keptRow: s.keptRow })).sort((a, b) => a.row - b.row);
  assert.deepEqual(setAside, (c.setAside || []).map(s => ({ row: s.row, reason: s.reason, keptRow: s.keptRow })), c.name + ': set aside');
  if (c.unknownStatuses) assert.deepEqual(result.unknownStatuses.map(u => ({ status: u.status, rows: u.rows })), c.unknownStatuses);
  checkNotes(result, c);
  checkLists(engine, result, c);
}

function checkGolden(result, golden) {
  assert.equal(result.fatal, null);
  assert.equal(result.rowsRead, golden.rowsRead);
  assert.deepEqual(result.totals, golden.totals, 'totals');
  const setAside = result.setAside.map(s => ({ row: s.row, reason: s.reason, keptRow: s.keptRow })).sort((a, b) => a.row - b.row);
  assert.deepEqual(setAside, golden.setAside, 'set aside');
  const byRow = new Map(result.records.map(r => [r.row, r]));
  golden.records.forEach(want => {
    const got = byRow.get(want.row);
    assert.ok(got, 'row ' + want.row + ' is kept');
    ['group', 'stage', 'days', 'stuckFrom'].forEach(k => { if (want[k] !== undefined) assert.equal(got[k], want[k], 'row ' + want.row + ': ' + k); });
    (want.flags || []).forEach(f => assert.ok(got.flags.includes(f), 'row ' + want.row + ': flag ' + f));
  });
  Object.keys(golden.alsoApplied).forEach(row => assert.deepEqual(byRow.get(Number(row)).alsoApplied, golden.alsoApplied[row], 'row ' + row + ' also applied'));
  golden.lists.forEach(want => {
    const list = result.lists.find(l => (want.isNoManager ? l.isNoManager : l.manager === want.manager));
    assert.ok(list, 'list ' + (want.manager || 'No manager'));
    assert.deepEqual(list.counts, want.counts);
    assert.deepEqual(list.actNow.map(a => ({ action: a.action, rows: a.records.map(r => r.row) })), want.actNowOrder);
    assert.deepEqual(list.comingUp.map(r => r.row), want.comingUpOrder);
    assert.deepEqual(list.needsCheck.map(r => r.row), want.needsCheckOrder);
  });
  golden.notesMustInclude.forEach(h => assert.ok(result.notes.some(n => n.headline === h), 'note: ' + h));
}

// Every output builder must cope with every messy file: no crash, no "undefined" on show.
function checkOutputs(engine, result, settings, c) {
  result.lists.forEach(list => {
    const where = c.name + ': email for ' + (list.manager || 'No manager');
    const email = engine.buildEmail(list, result, settings);
    ['subject', 'text', 'html'].forEach(k => {
      assert.equal(typeof email[k], 'string', where + ' ' + k);
      assert.doesNotMatch(email[k], /undefined|NaN|\[object/, where + ' ' + k);
    });
    assert.equal(email.to, list.email || '', where + ': to');
    assert.match(engine.toEml(email, settings), /X-Unsent: 1/, where + ': draft file');
    const wantList = (c.lists || []).find(w => findList(engine, [list], w));
    ((wantList && wantList.emailIncludes) || []).forEach(inc => {
      const line = messages[inc.fn].apply(null, inc.args);
      assert.ok(email.text.includes(line), where + ' includes "' + line + '"');
    });
  });
  const sheet = engine.buildSpreadsheet(result);
  assert.ok(sheet.rows.length >= result.rowsRead, c.name + ': a spreadsheet line for every row read');
  assert.ok(sheet.xlsx instanceof Uint8Array && sheet.xlsx[0] === 0x50 && sheet.xlsx[1] === 0x4B, c.name + ': an .xlsx file');
  const report = unescapeHtml(engine.buildReport(result, settings));
  assert.ok(report.includes('30 Nov'), c.name + ': the report shows the date used');
  result.notes.forEach(n => assert.ok(report.includes(n.headline), c.name + ': the report lists "' + n.headline + '"'));
}

expected.cases.forEach(c => {
  test('e2e: ' + c.name + ' (' + (c.file || c.path) + ')', withEngine(engine => {
    const out = runFile(engine, c);
    if (c.fatal) return checkFatal(out, c);
    assert.equal(out.readFatal, undefined, c.name + ': the file was read (got "' + (out.readFatal && out.readFatal.problem) + '")');
    if (c.golden) checkGolden(out.result, JSON.parse(fs.readFileSync(path.join(ROOT, c.golden), 'utf8')));
    else checkCase(engine, out.result, c);
    checkOutputs(engine, out.result, out.settings, c);
  }));
});
