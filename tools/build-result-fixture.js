// Builds fixtures/result-sample.js: a complete Result object (the shape
// StuckTool.run returns, see PLAN.md) for the sample file at 2026-11-30.
// It is made from the hand-checked answer (test/expected/sample-2026-11-30.json)
// plus the raw CSV fields and the default wording in settings.js, NOT from the
// engine, so the output and screens work can start before the engine exists.
// Usage: node tools/build-result-fixture.js
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const expected = require('../test/expected/sample-2026-11-30.json');
const settings = require('../settings.js');
const messages = require('../src/messages.js').messages;

const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

// Only the three formats in the sample; the real reader lives in src/dates.js.
function sampleDateToIso(text) {
  if (!text) return null;
  let m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return text;
  m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
  m = text.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
  if (m) return m[3] + '-' + String(MONTHS[m[2]]).padStart(2, '0') + '-' + m[1].padStart(2, '0');
  throw new Error('Unexpected date in sample: ' + text);
}

function addDaysIso(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * 86400000).toISOString().slice(0, 10);
}

function stuckFromFor(stageKey, statusDate) {
  const stage = settings.stages.find(s => s.key === stageKey);
  if (!statusDate || !stage || stage.limitDays === null) return null;
  return addDaysIso(statusDate, stage.limitDays + 1);
}

function statusSettings(statusName) {
  return settings.statuses.find(s => s.name === statusName);
}

function buildRecord(exp, fields) {
  const [name, email, job, manager, status, statusDateText, scoreText] = fields;
  const flags = exp.flags || [];
  const scored = flags.includes('status-not-updated');
  const st = statusSettings(status);
  const stageOf = (key) => settings.stages.find(g => g.key === key) || {};
  const record = {
    row: exp.row,
    name, email, job, manager, status,
    statusDateText,
    statusDate: sampleDateToIso(statusDateText),
    score: scoreText === '' ? null : Number(scoreText),
    stage: exp.stage || (scored ? 'assessmentDone' : st.stage),
    group: exp.group,
    days: exp.days === undefined ? null : exp.days,
    stuckFrom: exp.stuckFrom || null,
    reason: scored ? settings.rules.scoreReason : st.reason || stageOf(st.stage).reason,
    action: scored ? settings.rules.scoreAction : st.action || stageOf(st.stage).action,
    flags: flags.slice(),
    alsoApplied: expected.alsoApplied[String(exp.row)] || [],
    veryOld: false
  };
  record.stuckFrom = stuckFromFor(record.stage, record.statusDate);
  if (exp.stuckFrom && exp.stuckFrom !== record.stuckFrom) throw new Error('stuckFrom disagrees on row ' + exp.row);
  if (record.group === 'closed') { record.reason = ''; record.action = ''; }
  if (record.group === 'needsCheck') record.checkReason = messages.checkReason.dateMissing();
  // Decision 11: the record further along the stages is kept (rows 25 and 6).
  if (exp.row === 25 || exp.row === 6) record.flags.push('kept-further-record');
  if (exp.row === 5) record.flags.push('has-exact-copy');
  return record;
}

// The same fields as setAsideItem in src/records.js. The sample has no phone column.
function setAsideFor(s, fields) {
  const [name, email, job, manager, status, statusDateText, scoreText] = fields;
  const item = Object.assign({}, s, { name, job, status, statusDateText, email, phone: '', manager,
    score: scoreText === '' ? null : Number(scoreText) });
  if (s.reason === 'older-record') item.keptBy = 'further';
  return item;
}

function main() {
  const lines = fs.readFileSync(path.join(ROOT, expected.file), 'utf8').split(/\r?\n/);
  const header = lines[0].split(',');
  const table = lines.filter(l => l !== '').map(l => l.split(','));
  const records = expected.records.map(exp => buildRecord(exp, lines[exp.row - 1].split(',')));
  const byRow = Object.fromEntries(records.map(r => [r.row, r]));

  const lists = expected.lists.map(l => ({
    manager: l.manager,
    // As the engine: the address from the settings, or null (the standard settings have none).
    email: l.to || null,
    isNoManager: l.isNoManager,
    noEmailYet: !l.to,
    jobsWithoutManager: l.isNoManager ? ['Electrician'] : [],
    counts: l.counts,
    actNow: l.actNowOrder.map(a => ({ action: a.action, records: a.rows.map(r => byRow[r]) })),
    comingUp: l.comingUpOrder.map(r => byRow[r]),
    needsCheck: l.needsCheckOrder.map(r => byRow[r]),
    veryOld: []
  }));

  const n = messages.note;
  const notes = [
    Object.assign({ kind: 'noManager', rows: records.filter(r => r.manager === '').map(r => r.row) },
      n.noManager(['Electrician'], 10, { stuck: 6, comingUp: 2, needsCheck: 1 })),
    Object.assign({ kind: 'missingDates', rows: [3, 4, 20, 45, 46] }, n.missingDates([3, 4, 20, 45, 46])),
    Object.assign({ kind: 'scoreButNotDone', rows: [9, 16, 40, 44, 46] }, n.scoreButNotDone([9, 16, 40, 44, 46], 8, 'Send Assessment')),
    Object.assign({ kind: 'conflicts', rows: [6, 48, 25, 24] }, n.conflicts([
      { name: 'Rosa Lopez', job: 'Plumber', rows: [6, 48], keptBy: 'further' },
      { name: 'Tara Reyes', job: 'HVAC Technician', rows: [25, 24], keptBy: 'further' }])),
    Object.assign({ kind: 'exactCopy', rows: [47, 5] }, n.exactCopy(47, 5, 'Hana Lee', 'HVAC Technician')),
    Object.assign({ kind: 'alsoApplied', rows: Object.keys(expected.alsoApplied).map(Number).sort((a, b) => a - b) }, n.alsoApplied(5)),
    Object.assign({ kind: 'unknownManager', rows: [] }, n.unknownManager(['Dana Wu', 'Mike Torres']))
  ];

  const result = {
    asOf: expected.asOf,
    fileName: 'export-30-nov.csv',
    rowsRead: expected.rowsRead,
    blankLinesSkipped: 0,
    newestDate: '2026-11-30',
    columns: {
      found: { name: 0, email: 1, job: 2, manager: 3, status: 4, statusDate: 5, score: 6 },
      headers: header,
      ignored: []
    },
    fatal: null,
    records,
    setAside: expected.setAside.map(s => setAsideFor(s, lines[s.row - 1].split(','))),
    totals: expected.totals,
    lists,
    notes,
    unknownStatuses: [],
    unknownManagers: ['Dana Wu', 'Mike Torres']
  };

  const fatalSample = {
    asOf: expected.asOf,
    fileName: 'export-14-dec.csv',
    rowsRead: 0,
    fatal: messages.fatal.noStatusColumn(
      ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status Date', 'Assessment Score'],
      settings.columns.status)
  };

  // Lists hold the same objects as records, so write records once and link lists by row.
  const listsByRow = lists.map(l => Object.assign({}, l, {
    actNow: l.actNow.map(a => ({ action: a.action, rows: a.records.map(r => r.row) })),
    comingUp: l.comingUp.map(r => r.row),
    needsCheck: l.needsCheck.map(r => r.row)
  }));
  const data = Object.assign({}, result, { lists: listsByRow });

  const out = `// GENERATED by tools/build-result-fixture.js from the hand-checked answer. Do not edit by hand.
// A complete Result (see PLAN.md, Interfaces) for samples/discovered-sample.csv at 2026-11-30,
// plus fatalSample, a Result for a file with no Status column.
// Works as a plain <script> (sets StuckTool.fixtures) and with require().
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; ns.fixtures = api; }
})(this, function () {
  'use strict';
  var data = ${JSON.stringify(data, null, 2)};
  var fatalSample = ${JSON.stringify(fatalSample, null, 2)};

  // Replace row numbers in lists with the record objects themselves, as run() does.
  var byRow = {};
  data.records.forEach(function (r) { byRow[r.row] = r; });
  function toRecords(rows) { return rows.map(function (row) { return byRow[row]; }); }
  data.lists = data.lists.map(function (l) {
    l.actNow = l.actNow.map(function (a) { return { action: a.action, records: toRecords(a.rows) }; });
    l.comingUp = toRecords(l.comingUp);
    l.needsCheck = toRecords(l.needsCheck);
    return l;
  });
  return { resultSample: data, fatalSample: fatalSample };
});
`;
  fs.writeFileSync(path.join(ROOT, 'fixtures', 'result-sample.js'), out);
  console.log('Wrote fixtures/result-sample.js: ' + records.length + ' records, ' + lists.length + ' lists.');
}

main();
