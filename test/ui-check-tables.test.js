'use strict';
// The tables on the Check screen: the cards under Things to know and the
// Candidates table, run against the real sample and the messy files.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { uiCheckTables: T } = require('../ui/check-tables.js');
const { checkView } = require('../ui/check.js');
const { engine, runSample, runMessy, runRowsWith } = require('../fixtures/run-sample.js');
const settings = require('../settings.js');

const ROOT = path.join(__dirname, '..');

// What the page passes: the result, the engine's date helpers, the settings and the file's cells.
function contextFor(result, table) {
  const ctx = { result: result, dates: engine, settings: settings, table: table || null, book: T.rowBook(result) };
  ctx.items = T.candidateItems(ctx);
  return ctx;
}

function tableOf(file) {
  return engine.readFile(path.basename(file), fs.readFileSync(path.join(ROOT, file)), settings).table;
}

function sample() { return contextFor(runSample(settings), tableOf('samples/discovered-sample.csv')); }
function messy(name) { return contextFor(runMessy(name, settings), tableOf('fixtures/messy/' + name)); }
function card(ctx, kind) { return T.noteCards(ctx).find((c) => c.kind === kind); }
function rowsOf(html) { return (html.match(/<tbody[\s\S]*<\/tbody>/) || [''])[0].split('<tr').length - 1; }

// ---------- Applied for more than one job ----------

test('the five people with more than one job get one block each, in order of their first row', () => {
  const people = card(sample(), 'alsoApplied');
  assert.equal(people.shape, 'people');
  assert.deepEqual(people.items.map((p) => [p.name, p.records.map((r) => r.row)]), [
    ['Lena Lee', [3, 21, 26]],
    ['Rosa Lopez', [6, 7]],
    ['Eli Kim', [12, 45]],
    ['Pia Lee', [20, 35]],
    ['Ivan Santos', [30, 42]]
  ]);
  assert.equal(people.rowCount, 11);
});

test('each application is on its own line with its job, manager, status, date and result', () => {
  const ctx = sample();
  const html = T.cardHtml(card(ctx, 'alsoApplied'), ctx, {});
  assert.equal((html.match(/<tbody class="t-group">/g) || []).length, 5);
  assert.match(html, /<th scope="col" class="num">Row<\/th><th scope="col">Job<\/th><th scope="col">Hiring manager<\/th><th scope="col">Status<\/th>/);
  assert.match(html, /Lena Lee<\/span><span class="t-group-sub">lena\.lee@example\.com<\/span><span class="t-group-sub">3 applications<\/span>/);
  assert.match(html, /<td class="num">21<\/td><td>Electrician<\/td><td><span class="muted">None<\/span><\/td><td>Interview Scheduled<\/td><td class="nowrap">Fri 20 Nov 2026<\/td><td><span class="badge badge-stuck">Stuck · 10 days<\/span>/);
  assert.match(html, /<td class="num">3<\/td><td>HVAC Technician<\/td><td>Mike Torres<\/td><td>Interview Requested<\/td><td class="nowrap"><span class="muted">None<\/span><\/td><td><span class="badge badge-check">Needs a check · status date missing/);
  assert.match(html, /Show 11 rows/);
});

test('two-jobs.csv: Mia Nolan and Ned Oakes, closed applications included', () => {
  const people = card(messy('two-jobs.csv'), 'alsoApplied');
  assert.deepEqual(people.items.map((p) => [p.name, p.records.map((r) => r.row)]), [['Mia Nolan', [2, 3]], ['Ned Oakes', [4, 5, 6]]]);
  const html = T.cardHtml(people, messy('two-jobs.csv'), {});
  assert.match(html, /Closed · rejected or withdrawn/);
});

test('people are matched by email, ignoring capitals and spaces; different names on one email are two people', () => {
  const same = runRowsWith([
    ['Sam Lee', 'SAM@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-28'],
    ['sam  lee', 'sam@example.com ', 'Electrician', 'Mike Torres', 'New candidate', '2026-11-28']
  ], settings);
  assert.deepEqual(card(contextFor(same), 'alsoApplied').items.map((p) => p.records.map((x) => x.row)), [[2, 3]]);
  const two = runRowsWith([
    ['Sam Lee', 'family@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-28'],
    ['Alex Lee', 'family@example.com', 'Electrician', 'Mike Torres', 'New candidate', '2026-11-28'],
    ['Sam Lee', 'family@example.com', 'HVAC Technician', 'Mike Torres', 'New candidate', '2026-11-28'],
    ['Alex Lee', 'family@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-27']
  ], settings);
  const people = card(contextFor(two), 'alsoApplied');
  assert.deepEqual(people.items.map((p) => [p.name, p.records.map((x) => x.row)]), [['Sam Lee', [2, 4]], ['Alex Lee', [3, 5]]]);
  assert.ok(card(contextFor(two), 'sameEmailDifferentNames'));
});

// ---------- Two records for the same job ----------

test('each pair stays together, the kept record first, with why it was kept', () => {
  const ctx = sample();
  const pairs = card(ctx, 'conflicts');
  assert.equal(pairs.shape, 'pairs');
  assert.deepEqual(pairs.items.map((s) => [s.keptRow, s.others.map((o) => o.row)]), [[6, [48]], [25, [24]]]);
  assert.deepEqual(pairs.items.map((s) => s.why), ['Row 6 was kept because it is further along.', 'Row 25 was kept because it is further along.']);
  const html = T.cardHtml(pairs, ctx, {});
  assert.match(html, /Tara Reyes<\/span><span class="t-group-sub">HVAC Technician<\/span><span class="t-group-why">Row 25 was kept because it is further along\.<\/span>/);
  assert.match(html, /<td class="num">25<\/td><td>Offer Sent<\/td><td class="nowrap">Tue 24 Nov 2026<\/td><td><span class="badge badge-kept">Kept<\/span>/);
  assert.match(html, /<td class="num">24<\/td><td>New candidate<\/td><td class="nowrap">Mon 30 Nov 2026<\/td><td><span class="badge badge-aside">Duplicate<\/span>/);
  assert.match(html, /<td class="num">6<\/td><td>Interview Scheduled<\/td><td class="nowrap">Tue 17 Nov 2026<\/td>[\s\S]*<td class="num">48<\/td>/);
  assert.match(html, /<th scope="col" class="num">Row<\/th><th scope="col">Status<\/th><th scope="col" class="nowrap">Status date<\/th><th scope="col">Result<\/th><\/tr>/);
});

test('conflicts.csv: the reason for each pair is the one that decided it', () => {
  const pairs = card(messy('conflicts.csv'), 'conflicts');
  assert.deepEqual(pairs.items.map((s) => [s.keptRow, s.others.map((o) => o.row), s.why]), [
    [3, [2], 'Row 3 was kept because it is further along.'],
    [4, [5], 'Row 4 was kept because it is further along.'],
    [6, [7], 'Row 6 was kept because it is further along.'],
    [10, [9], 'Row 10 was kept because it is the later row: the status date and stage are the same.']
  ]);
});

test('with more than one older record, the words say "newest"', () => {
  const r = runRowsWith([
    ['Ann Fox', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-10'],
    ['Ann Fox', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-20'],
    ['Ann Fox', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-12']
  ], settings);
  const pairs = card(contextFor(r), 'conflicts');
  assert.deepEqual(pairs.items.map((s) => [s.keptRow, s.others.map((o) => o.row), s.why]), [[3, [2, 4], 'Row 3 was kept because its status date is the newest.']]);
});

// ---------- Exact copies ----------

test('row 47 is shown beside row 5, the row it copies', () => {
  const ctx = sample();
  const copy = card(ctx, 'exactCopy');
  assert.equal(copy.shape, 'copies');
  assert.deepEqual(copy.items.map((s) => [s.keptRow, s.others.map((o) => o.row)]), [[5, [47]]]);
  const html = T.cardHtml(copy, ctx, {});
  assert.match(html, /<th scope="col">Row 5<\/th><th scope="col">Row 47<\/th>/);
  assert.match(html, /<th scope="row">Result<\/th><td><span class="badge badge-kept">Kept<\/span><\/td><td><span class="badge badge-aside">Duplicate · exact copy of row 5<\/span><\/td>/);
  assert.match(html, /<th scope="row">Email<\/th><td>hana\.lee@example\.com<\/td><td>hana\.lee@example\.com<\/td>/);
  assert.match(html, /<th scope="row">Hiring manager<\/th><td>Mike Torres<\/td><td>Mike Torres<\/td>/);
  assert.match(html, /<th scope="row">Status date<\/th><td>Thu 12 Nov 2026<\/td><td>Thu 12 Nov 2026<\/td>/);
  assert.match(html, /Show 2 rows/);
});

test('many-exact-copies.csv: one side-by-side table per kept row, with all its copies', () => {
  const ctx = messy('many-exact-copies.csv');
  const copies = card(ctx, 'exactCopies');
  assert.deepEqual(copies.items.map((s) => [s.keptRow, s.others.map((o) => o.row)]), [[2, [3, 4]], [5, [6, 7]]]);
  const html = T.cardHtml(copies, ctx, {});
  assert.equal((html.match(/<table class="t t-side">/g) || []).length, 2);
  assert.match(html, /<th scope="col">Row 2<\/th><th scope="col">Row 3<\/th><th scope="col">Row 4<\/th>/);
});

test('exact-copies.csv: each note gets its own card', () => {
  const cards = T.noteCards(messy('exact-copies.csv')).filter((c) => c.kind === 'exactCopy');
  assert.deepEqual(cards.map((c) => [c.key, c.items[0].keptRow, c.items[0].others[0].row]), [['exactCopy-0', 2, 3], ['exactCopy-1', 4, 5]]);
});

// ---------- Every other note ----------

test('the Electrician card lists its 10 rows with every column', () => {
  const ctx = sample();
  const html = T.cardHtml(card(ctx, 'noManager'), ctx, {});
  assert.match(html, /<th scope="col" class="num">Row<\/th><th scope="col">Candidate<\/th><th scope="col">Job<\/th><th scope="col">Hiring manager<\/th><th scope="col">Status in the file<\/th><th scope="col" class="nowrap">Status date<\/th><th scope="col">Result<\/th>/);
  assert.equal(rowsOf(html), 10);
  assert.match(html, /<td class="num">8<\/td><td><div class="person-name">Rosa Smith<\/div><div class="person-email">rosa\.smith@<wbr>example\.com<\/div><\/td><td>Electrician<\/td><td><span class="muted">None<\/span><\/td><td>Offer Sent<\/td><td class="nowrap">Sun 29 Nov 2026<\/td><td><span class="badge badge-coming">Coming up · stuck from Mon 7 Dec<\/span>/);
  assert.doesNotMatch(html, />Score</);
});

test('the score card adds a Score column', () => {
  const ctx = sample();
  const html = T.cardHtml(card(ctx, 'scoreButNotDone'), ctx, {});
  assert.match(html, /<th scope="col" class="nowrap">Score<\/th><th scope="col">Result<\/th>/);
  assert.match(html, /<td class="num">40<\/td>[^]*?<td class="nowrap">72<\/td>/);
});

test('bad-dates.csv: dates that could not be read are shown as written in the file', () => {
  const ctx = messy('bad-dates.csv');
  const unreadable = T.cardHtml(card(ctx, 'unreadableDates'), ctx, {});
  assert.match(unreadable, /<td class="num">4<\/td>[^]*?<td class="nowrap">N\/A <span class="as-written">as written<\/span><\/td>/);
  assert.match(unreadable, /<td class="num">5<\/td>[^]*?<td class="nowrap">02\/30\/2026 <span class="as-written">as written<\/span><\/td>/);
  const dayFirst = T.cardHtml(card(ctx, 'dayFirstDates'), ctx, {});
  assert.match(dayFirst, /25\/11\/2026 <span class="as-written">as written/);
  const future = T.cardHtml(card(ctx, 'futureDates'), ctx, {});
  assert.match(future, /Sat 5 Dec 2026[^]*Needs a check · status date is after Mon 30 Nov/);
});

test('the old-file, "no email yet" and totals notes are shown elsewhere on the screen, not as cards', () => {
  const ctx = messy('exact-copies.csv');
  assert.ok(ctx.result.notes.some((n) => n.kind === 'oldFile'));
  assert.equal(card(ctx, 'oldFile'), undefined);
  assert.equal(card(ctx, 'unknownManager'), undefined);
  const r = runSample(settings);
  r.notes.push({ kind: 'totalsDontAddUp', headline: 'x', text: 'y', rows: [] });
  assert.deepEqual(T.visibleNotes(r).map((n) => n.kind), ['noManager', 'missingDates', 'scoreButNotDone', 'conflicts', 'exactCopy', 'alsoApplied']);
});

test('cards stay short until opened, and stay open after a redraw', () => {
  const ctx = sample();
  const closed = T.cardHtml(card(ctx, 'missingDates'), ctx, {});
  assert.match(closed, /<details class="know-card" data-card="missingDates-0"><summary>/);
  assert.match(closed, /<span class="when-closed">Show 5 rows<\/span><span class="when-open">Hide rows<\/span>/);
  const open = T.cardHtml(card(ctx, 'missingDates'), ctx, { openCards: { 'missingDates-0': true } });
  assert.match(open, /<details class="know-card" data-card="missingDates-0" open>/);
});

test('a big note shows 50 rows at a time, with a button for the next ones', () => {
  const rows = [];
  for (let i = 0; i < 120; i++) rows.push(['Person ' + i, 'p' + i + '@example.com', 'Plumber', 'Mike Torres', 'New candidate', '']);
  const ctx = contextFor(runRowsWith(rows, settings));
  const missing = card(ctx, 'missingDates');
  let html = T.cardHtml(missing, ctx, {});
  assert.equal(rowsOf(html), 50);
  assert.match(html, /Showing 50 of 120 rows\.<\/span><button type="button" class="btn btn-small" data-action="check-note-more" data-card="missingDates-0">Show 50 more<\/button>/);
  html = T.cardHtml(missing, ctx, { cardLimits: { 'missingDates-0': 100 } });
  assert.equal(rowsOf(html), 100);
  assert.match(html, /Show 20 more/);
  html = T.cardHtml(missing, ctx, { cardLimits: { 'missingDates-0': 150 } });
  assert.equal(rowsOf(html), 120);
  assert.doesNotMatch(html, /check-note-more/);
});

test('Things to know says so when there is nothing to know', () => {
  const ctx = contextFor(runRowsWith([['Ann Fox', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-28']],
    Object.assign({}, settings, { managers: [{ name: 'Mike Torres', aliases: [], email: 'mike@example.com' }] })));
  assert.match(T.knowHtml(ctx, {}), /Nothing else to know about this file\./);
});

// ---------- the Candidates table: filters and counts ----------

test('every row of the sample is in the table, and the counts match the totals', () => {
  const ctx = sample();
  assert.equal(ctx.items.length, 47);
  assert.deepEqual(ctx.items.map((e) => e.row), Array.from({ length: 47 }, (_, i) => i + 2));
  assert.deepEqual(T.candidateCounts(ctx.items), { all: 47, stuck: 23, comingUp: 11, needsCheck: 5, fine: 1, closed: 4, setAside: 3 });
});

test('the counts match the totals on every messy file that reads', () => {
  for (const name of fs.readdirSync(path.join(ROOT, 'fixtures', 'messy'))) {
    if (!/\.(csv|xlsx)$/.test(name)) continue;
    const r = runMessy(name, settings);
    if (r.fatal) continue;
    const counts = T.candidateCounts(contextFor(r).items);
    const t = r.totals;
    assert.deepEqual(counts, { all: r.rowsRead, stuck: t.stuck, comingUp: t.comingUp, needsCheck: t.needsCheck, fine: t.fine, closed: t.closed, setAside: t.setAside }, name);
  }
});

test('each filter keeps only its rows', () => {
  const ctx = sample();
  assert.deepEqual(T.filterCandidates(ctx.items, 'setAside', '').map((e) => e.row), [24, 47, 48]);
  assert.deepEqual(T.filterCandidates(ctx.items, 'fine', '').map((e) => e.row), [28]);
  assert.equal(T.filterCandidates(ctx.items, 'stuck', '').length, 23);
  assert.equal(T.filterCandidates(ctx.items, 'all', '').length, 47);
  const html = checkView.candidatesHtml(ctx, { filter: 'setAside' });
  assert.match(html, /aria-pressed="true" data-action="check-filter" data-filter="setAside" data-from="chip">Duplicate<span class="filter-count">3<\/span>/);
  assert.match(html, /aria-pressed="false" data-action="check-filter" data-filter="all" data-from="chip">All<span class="filter-count">47<\/span>/);
  assert.match(html, /Showing 1–3 of 3 rows under Duplicate\./);
  assert.match(html, /<td class="num">48<\/td><td><div class="person-name">Rosa Lopez<\/div><div class="person-email">rosa\.lopez@<wbr>example\.com<\/div><\/td><td>Plumber<\/td><td>Mike Torres<\/td><td>New candidate<\/td><td class="nowrap">Sat 28 Nov 2026<\/td><td><span class="badge badge-aside">Duplicate · earlier stage, row 6 kept<\/span><\/td><td>Nothing: row 6 is counted instead<\/td>/);
});

test('the Candidates table has the eight columns and says what to do next', () => {
  const ctx = sample();
  const html = checkView.candidatesHtml(ctx, {});
  assert.match(html, /<th scope="col" class="num">Row<\/th><th scope="col">Candidate<\/th><th scope="col">Job<\/th><th scope="col">Hiring manager<\/th><th scope="col">Status in the file<\/th><th scope="col" class="nowrap">Status date<\/th><th scope="col">Result<\/th><th scope="col">Next action<\/th>/);
  const next = (row) => T.nextAction(ctx.items.find((e) => e.row === row));
  assert.equal(next(9), 'Update the status and call: score is in, status says Send Assessment');
  assert.equal(next(3), 'Check this row in Discovered');
  assert.equal(next(28), 'Nothing yet');
  assert.equal(next(11), 'Nothing to do');
  assert.equal(next(47), 'Nothing: row 5 is counted instead');
  const unknown = contextFor(runMessy('unknown-status.csv', settings));
  assert.equal(T.nextAction(unknown.items.find((e) => e.row === 2)), 'Pick a stage for this status above');
});

test('blank lines are rows too: under All, as "Blank line, skipped"', () => {
  const ctx = messy('blank-lines.csv');
  assert.deepEqual(ctx.items.map((e) => [e.row, e.filter]), [[2, 'stuck'], [3, 'blank'], [4, 'comingUp'], [5, 'blank'], [6, 'blank'], [7, 'closed'], [8, 'blank']]);
  const html = checkView.candidatesHtml(ctx, {});
  assert.match(html, /<td class="num">3<\/td><td><\/td><td><\/td><td><\/td><td><\/td><td class="nowrap"><\/td><td><span class="muted">Blank line, skipped<\/span><\/td><td><\/td>/);
  assert.match(html, /Showing 1–7 of 7 rows\./);
});

// ---------- search ----------

test('the search matches name, email, job and manager, ignoring capitals and spaces', () => {
  const ctx = sample();
  const rows = (q, f) => T.filterCandidates(ctx.items, f || 'all', q).map((e) => e.row);
  assert.deepEqual(rows('  LENA   lee '), [3, 21, 26]);
  assert.deepEqual(rows('rosa.lopez@'), [6, 7, 48]);
  assert.equal(rows('electrician').length, 10);
  assert.equal(rows('dana wu').length, T.filterCandidates(ctx.items, 'all', '').filter((e) => e.fields.manager === 'Dana Wu').length);
  assert.deepEqual(rows('lee', 'needsCheck'), [3, 20]);
  assert.deepEqual(rows('nobody by this name'), []);
});

test('the search matches curly and straight quotes alike', () => {
  const r = runRowsWith([['Pat O’Brien', 'pat@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-28']], settings);
  assert.deepEqual(T.filterCandidates(contextFor(r).items, 'all', "o'brien").map((e) => e.row), [2]);
});

// ---------- pages ----------

function bigContext(n) {
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(['Person ' + i, 'p' + i + '@example.com', i % 2 ? 'Plumber' : 'Electrician', 'Mike Torres', 'New candidate', '2026-11-28']);
  return contextFor(runRowsWith(rows, settings));
}

test('the table shows 50 rows a page, with a pager', () => {
  const ctx = bigContext(120);
  const first = T.pageOf(ctx.items, 0);
  assert.deepEqual([first.page, first.pages, first.start, first.end, first.total, first.rows.length], [0, 3, 0, 50, 120, 50]);
  assert.equal(T.pageOf(ctx.items, 2).rows.length, 20);
  assert.equal(T.pageOf(ctx.items, 9).page, 2, 'a page past the end shows the last page');
  assert.equal(T.pageOf(ctx.items, -1).page, 0);
  let html = checkView.candidatesHtml(ctx, {});
  assert.equal(rowsOf(html), 50);
  assert.match(html, /Showing 1–50 of 120 rows\./);
  assert.match(html, /data-page="-1" disabled>[^]*Previous 50<\/button><span class="pager-where">Page 1 of 3<\/span><button type="button" class="btn btn-small" data-action="check-page" data-page="1">Next 50/);
  html = checkView.candidatesHtml(ctx, { page: 1 });
  assert.match(html, /Showing 51–100 of 120 rows\./);
  assert.match(html, /data-page="2">Next 20/);
  html = checkView.candidatesHtml(ctx, { page: 2 });
  assert.equal(rowsOf(html), 20);
  assert.match(html, /data-page="3" disabled>Next 50/);
  assert.doesNotMatch(checkView.candidatesHtml(sample(), {}), /class="pager"/);
});

test('a 100,000-row file stays fast: only one page is drawn, and searching is quick', () => {
  const { generate } = require('../tools/make-big-file.js');
  const table = generate({ rows: 100000 }).rows;
  const result = engine.run({ fileName: 'big.csv', table: table, asOf: '2026-11-30', settings: settings });
  let started = Date.now();
  const ctx = contextFor(result, table);
  const building = Date.now() - started;
  assert.equal(ctx.items.length, 100000);
  started = Date.now();
  const html = checkView.candidatesHtml(ctx, { search: 'lee', filter: 'stuck', page: 3 });
  const drawing = Date.now() - started;
  assert.equal(rowsOf(html), 50);
  assert.ok(html.length < 200000, 'only the visible page is built');
  assert.ok(building < 4000, 'building the rows took ' + building + ' ms');
  assert.ok(drawing < 500, 'a search and a redraw took ' + drawing + ' ms');
});

// ---------- empty state and escaping ----------

test('when nobody matches, the table says so and offers a way back', () => {
  const ctx = sample();
  let html = checkView.candidatesHtml(ctx, { search: 'zzz' });
  assert.match(html, /<div class="empty-title">Nobody matches &quot;zzz&quot;<\/div><div class="empty-text">Check the spelling, or clear the search to see more rows\.<\/div>/);
  assert.match(html, /data-action="check-clear-search">Clear the search<\/button>/);
  assert.match(html, /No rows matching &quot;zzz&quot;\./);
  assert.doesNotMatch(html, /<table/);
  html = checkView.candidatesHtml(ctx, { search: 'zzz', filter: 'closed' });
  assert.match(html, /Nobody under Closed matches &quot;zzz&quot;/);
  const none = contextFor(runRowsWith([['Ann Fox', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '2026-11-28']], settings));
  html = checkView.candidatesHtml(none, { filter: 'closed' });
  assert.match(html, /<div class="empty-title">No rows under Closed<\/div><div class="empty-text">Nothing in this file ended up here\.<\/div>/);
  assert.match(html, /data-filter="all" data-from="chip">Show all rows<\/button>/);
});

test('text from the file and from the search box is escaped everywhere', () => {
  const bad = '<img src=x onerror=alert(1)>';
  const r = runRowsWith([
    [bad, 'a@example.com', bad, bad, 'New candidate', '2026-11-28'],
    [bad, 'a@example.com', 'Plumber', bad, 'New candidate', ''],
    [bad, 'a@example.com', 'Plumber', bad, 'New candidate', '2026-11-29']
  ], settings);
  const ctx = contextFor(r);
  const html = T.knowHtml(ctx, {}) + checkView.candidatesHtml(ctx, { search: '"><script>x</script>' }) + checkView.candidatesHtml(ctx, {});
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /value="&quot;&gt;&lt;script&gt;x&lt;\/script&gt;"/);
});

// ---------- QA round: reapplied, records both kept, the date order card ----------

function qaFile(name) {
  const file = 'qa/files/' + name;
  const table = tableOf(file);
  return contextFor(engine.run({ fileName: name, table: table, asOf: '2026-11-30', settings: settings }), table);
}

test('a newer open record kept over a closed one says why (QA-1)', () => {
  const pairs = card(qaFile('reapplied.csv'), 'conflicts');
  assert.deepEqual(pairs.items.map((s) => [s.keptRow, s.why]), [
    [3, 'Row 3 was kept because it is newer and still open: the other one had already closed.'],
    [5, 'Row 5 was kept because it is newer and still open: the other one had already closed.']
  ]);
});

test('records the tool could not choose between get one block per candidate, counted in records (QA-4)', () => {
  const both = card(qaFile('people-dupes.csv'), 'bothKept');
  assert.equal(both.shape, 'people');
  assert.equal(both.unit, 'record');
  assert.equal(both.tone, 'check');
  assert.deepEqual(both.items.map((p) => [p.name, p.records.map((r) => r.row)]), [['John Smith', [8, 9]], ['Fi Lu', [19, 20]], ['Gu Po', [21, 22]]]);
  const html = T.cardHtml(both, qaFile('people-dupes.csv'), {});
  assert.match(html, /Show 6 rows/);
  assert.match(html, /<span class="t-group-name">John Smith<\/span><span class="t-group-sub">2 records<\/span>/);
});

test('the date order note is shown at the top of Check, not again under Things to know (QA-2)', () => {
  const result = runRowsWith([['Ann Ames', 'ann@example.com', 'Plumber', 'Mike Torres', 'New candidate', '25/11/2026']], settings);
  assert.ok(result.notes.some((n) => n.kind === 'dateOrder'));
  assert.ok(!T.visibleNotes(result).some((n) => n.kind === 'dateOrder'));
});
