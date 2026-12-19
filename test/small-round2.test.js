'use strict';
// QA round 2, the smaller fixes that have no other test file: one-row files
// (R2-20) and long text that wraps (R2-18).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { engine, runRowsWith } = require('../fixtures/run-sample.js');
const { buildReport } = require('../src/report.js');
const { checkView } = require('../ui/check.js');

const ROOT = path.join(__dirname, '..');
const ONE_ROW = [['Ann Ames', 'ann@example.com', 'Plumber', 'Dana Wu', 'Offer Sent', '2026-11-10']];

test('R2-20: one row is "The 1 row is accounted for" on Check and in the report', () => {
  const r = runRowsWith(ONE_ROW);
  assert.equal(r.rowsRead, 1);
  const check = checkView.checkScreen({ result: r, settings: engine.defaultSettings, dates: engine, table: null, asOfIsToday: true });
  assert.match(check, /The 1 row is accounted for/);
  assert.doesNotMatch(check, /All 1 rows/);
  const report = buildReport(r, engine.defaultSettings);
  assert.match(report, /<p class="box ok">The 1 row is accounted for\.<\/p>/);
  assert.match(buildReport(runRowsWith(ONE_ROW.concat(ONE_ROW.map((row) => [row[0] + 'x'].concat(row.slice(1))))), engine.defaultSettings),
    /<p class="box ok">All 2 rows are accounted for\.<\/p>/);
});

test('R2-20: the command line says it the same way', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-r220-'));
  const file = path.join(dir, 'one.csv');
  fs.writeFileSync(file, 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date\n' + ONE_ROW[0].join(',') + '\n');
  const out = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'stuck.js'), file, '--as-of', '2026-11-30', '--out', path.join(dir, 'out')], { encoding: 'utf8' });
  assert.match(out.stdout, /^The 1 row is accounted for\.$/m);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('R2-18: a very long company name and long table cells wrap instead of pushing the page sideways', () => {
  const styles = fs.readFileSync(path.join(ROOT, 'ui', 'styles.css'), 'utf8');
  const check = fs.readFileSync(path.join(ROOT, 'ui', 'css', 'check.css'), 'utf8');
  assert.match(styles, /\.brand-company \{[^}]*overflow-wrap: anywhere;/);
  assert.match(styles, /\.brand > div \{ min-width: 0; \}/);
  assert.match(check, /\.t-candidates td \{ overflow-wrap: anywhere; \}/);
});

test('R2-8: the old-file warning keeps a gap between its two buttons, and they wrap on a narrow screen', () => {
  const check = fs.readFileSync(path.join(ROOT, 'ui', 'css', 'check.css'), 'utf8');
  assert.match(check, /\.notice-actions \{[^}]*flex-wrap: wrap;[^}]*gap: 8px;/);
});
