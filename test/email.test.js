'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { buildEmail } = require('../src/email.js');
const { resultSample } = require('../fixtures/result-sample.js');
const defaultSettings = require('../settings.js');
const { mergeSettings } = require('../src/settings-tools.js');
const golden = require('./expected/sample-2026-11-30.json');

function fresh() { return JSON.parse(JSON.stringify(resultSample)); }
// The mockups show a company and an office manager by these placeholder names. The
// standard settings leave them empty (QA-15), so the mockup tests set them.
const MOCKUP = mergeSettings(defaultSettings, { company: { name: 'Sample Home Services', officeManagerName: 'Office Manager', officeManagerEmail: 'office@example.com' } });
function listFor(result, manager) { return result.lists.find((l) => l.manager === manager); }

// Typed by hand from docs/mockups/png/04-send.png, with the approved decisions:
// full action headings, "Send Assessment since ... · score 72" for score rows, and the
// closing built from {office_manager_name} (the mockup says "the office manager").
// Each action heading is followed by "Why: " and the reason, so every stuck candidate
// says why they are stuck, as the brief asks (added after the mockup, on the user's request).
const DANA_TEXT = [
  'Hi Dana, these candidates have been waiting on a next step as of Mon 30 Nov. Longest wait first.',
  '',
  'Act now · 12',
  '',
  'Record the interview result: offer or reject',
  'Why: Interview has probably happened, but no result is recorded',
  'Kai Lopez · Office Assistant · Interview Scheduled since 10 Nov · 20 days',
  'Sam Santos · Office Assistant · Interview Scheduled since 14 Nov · 16 days',
  'Ana Patel · Customer Service Rep · Interview Scheduled since 21 Nov · 9 days',
  '',
  'Follow up on the offer',
  'Why: No answer to the offer',
  'Pia Patel · Customer Service Rep · Offer Sent since 11 Nov · 19 days',
  'Dev Garcia · Customer Service Rep · Offer Sent since 15 Nov · 15 days',
  'Carla Garcia · Office Assistant · Offer Sent since 18 Nov · 12 days',
  '',
  'Update the status and call: score is in, status says Send Assessment',
  'Why: Has a score, but the status was never updated',
  'Ana Kim · Customer Service Rep · Send Assessment since 11 Nov · 19 days · score 72',
  'Nia Brown · Office Assistant · Send Assessment since 12 Nov · 18 days · score 72',
  '',
  'Call to set up an interview',
  'Why: Finished the assessment, nobody has followed up',
  'Omar Patel · Office Assistant · Assessment Completed since 19 Nov · 11 days',
  'Ivan Santos · Office Assistant · Assessment Completed since 26 Nov · 4 days · also applied: Plumber',
  'Lena Smith · Customer Service Rep · Assessment Completed since 27 Nov · 3 days',
  '',
  'Check the assessment was sent, then nudge the candidate',
  'Why: Assessment not done after a week',
  'Tara Lee · Office Assistant · Send Assessment since 19 Nov · 11 days',
  '',
  'Coming up this week · 5',
  'Not stuck yet. Each becomes stuck on the date shown if nothing changes.',
  'Carla Patel · Office Assistant · Assessment Completed · stuck from Tue 1 Dec',
  'Tara Smith · Office Assistant · Send Assessment, has a score · stuck from Wed 2 Dec',
  'Marco Garcia · Office Assistant · Interview Scheduled · stuck from Sun 6 Dec',
  'Marco Reyes · Customer Service Rep · New candidate · stuck from Sun 6 Dec',
  'Eli Kim · Office Assistant · Interview Scheduled · stuck from Mon 7 Dec · also applied: Electrician',
  '',
  'Needs a check · 2',
  "The tool couldn't judge these. Check them in Discovered.",
  'Pia Lee · Customer Service Rep · Interview Requested · status date missing · also applied: Electrician',
  'Quinn Santos · Office Assistant · Send Assessment · status date missing · score 85',
  '',
  'Questions about this list? Reply to Office Manager.'
];

function danaEmail() {
  const result = fresh();
  const list = listFor(result, 'Dana Wu');
  list.email = 'dana.wu@example.com';
  list.noEmailYet = false;
  return buildEmail(list, result, MOCKUP);
}

test("Dana's text email matches the mockup line for line", () => {
  const lines = danaEmail().text.split('\n');
  DANA_TEXT.forEach((expected, i) => assert.equal(lines[i], expected, 'line ' + (i + 1)));
  assert.equal(lines.length, DANA_TEXT.length);
});

test("Dana's subject and address", () => {
  const email = danaEmail();
  assert.equal(email.subject, 'Candidates waiting on a next step (as of Mon 30 Nov)');
  assert.equal(email.to, 'dana.wu@example.com');
  assert.equal(email.empty, false);
});

test("Dana's html follows the phone mockup", () => {
  const html = danaEmail().html;
  assert.doesNotMatch(html, /<style|<table|class=|<script/i, 'inline styles only, no tables');
  // Section headings with the mockup colors, in order.
  const order = [
    'background: #FDEDE3; color: #7A2D08;">Act now · 12<',
    '>Record the interview result: offer or reject<',
    'color: #5B6170;">Why: Interview has probably happened, but no result is recorded<',
    '>Kai Lopez<',
    '>Office Assistant · Interview Scheduled<',
    'color: #7A2D08;">since 10 Nov · 20 days<',
    '>Ana Kim<',
    '>Customer Service Rep · Send Assessment · score 72<',
    '>since 11 Nov · 19 days<',
    '>Office Assistant · Assessment Completed · also applied: Plumber<',
    'background: #E7EEFC; color: #183A91;">Coming up this week · 5<',
    '>Not stuck yet. Each becomes stuck on the date shown if nothing changes.<',
    '>Office Assistant · Send Assessment, has a score<',
    'color: #183A91;">stuck from Wed 2 Dec<',
    'background: #EEECF6; color: #3B3270;">Needs a check · 2<',
    '>Customer Service Rep · Interview Requested · also applied: Electrician<',
    'color: #3B3270;">status date missing<',
    '>Office Assistant · Send Assessment · score 85<',
    '>Questions about this list? Reply to Office Manager.<'
  ];
  let at = 0;
  order.forEach((piece) => {
    const found = html.indexOf(piece, at);
    assert.ok(found !== -1, 'missing or out of order: ' + piece);
    at = found + piece.length;
  });
  assert.match(html, /^<div style="[^"]*max-width: 600px/, 'reads well on a 390 px phone');
});

test('the No manager list goes to the office manager and names the Electrician job', () => {
  const result = fresh();
  const list = result.lists.find((l) => l.isNoManager);
  list.email = 'office@example.com'; // as the engine fills it in once her email is set
  const email = buildEmail(list, result, MOCKUP);
  assert.equal(email.to, 'office@example.com');
  assert.deepEqual(email.text.split('\n').slice(0, 5), [
    'Hi Office,', // her first name, as managers get theirs (R2-17)
    '',
    'The Electrician job has no hiring manager in Discovered, so these candidates come to you. Please assign one.',
    '',
    'These candidates have been waiting on a next step as of Mon 30 Nov. Longest wait first.'
  ]);
  assert.match(email.text, /\nAct now · 6\n/);
  assert.match(email.html, />The Electrician job has no hiring manager in Discovered/);
  assert.doesNotMatch(email.text + email.html, /Reply to/, 'her own list does not ask her to reply to herself');
  const dana = buildEmail(result.lists.find((l) => l.manager === 'Dana Wu'), result, MOCKUP);
  assert.match(dana.text, /\n\nQuestions about this list\? Reply to Office Manager\.$/);
});

// The candidate names under each heading, read back from the text email.
function namesByHeading(text) {
  const out = [];
  text.split('\n\n').forEach((block) => {
    const lines = block.split('\n').filter((l) => !l.startsWith('Why: '));
    if (lines.length < 2 || lines[1].indexOf(' · ') === -1) return;
    out.push({ heading: lines[0], names: lines.slice(1).map((l) => l.split(' · ')[0]) });
  });
  return out;
}

test("Mike's email is in the golden file's order", () => {
  const result = fresh();
  const expected = golden.lists[1];
  const nameOf = (row) => result.records.find((r) => r.row === row).name;
  const email = buildEmail(listFor(result, 'Mike Torres'), result, MOCKUP);
  const blocks = namesByHeading(email.text);
  const actNow = blocks.slice(0, expected.actNowOrder.length);
  assert.deepEqual(actNow, expected.actNowOrder.map((g) => ({ heading: g.action, names: g.rows.map(nameOf) })));
  const comingUp = email.text.split('Coming up this week · 4\n')[1].split('\n\n')[0].split('\n').slice(1);
  assert.deepEqual(comingUp.map((l) => l.split(' · ')[0]), expected.comingUpOrder.map(nameOf));
  const check = email.text.split('Needs a check · 2\n')[1].split('\n\n')[0].split('\n').slice(1);
  assert.deepEqual(check.map((l) => l.split(' · ')[0]), expected.needsCheckOrder.map(nameOf));
  assert.equal(email.to, '', 'Mike has no email address yet');
});

function record(fields) {
  return Object.assign({
    row: 2, name: 'Test Person', email: '', job: 'Plumber', manager: 'Sam Field', status: 'Offer Sent',
    statusDateText: '', statusDate: '2026-11-20', score: null, stage: 'offerOut', group: 'stuck',
    days: 10, stuckFrom: '2026-11-28', reason: 'No answer to the offer', action: 'Follow up on the offer',
    flags: [], alsoApplied: [], veryOld: false
  }, fields);
}

function smallResult(list) {
  return { asOf: '2026-11-30', lists: [list], records: [] };
}

function smallList(fields) {
  return Object.assign({
    manager: 'Sam Field', email: 'sam@example.com', isNoManager: false, noEmailYet: false,
    jobsWithoutManager: [], counts: { stuck: 0, comingUp: 0, needsCheck: 0 },
    actNow: [], comingUp: [], needsCheck: [], veryOld: []
  }, fields);
}

test('very old candidates go last, under "consider closing these"', () => {
  const recent = record({ row: 3, name: 'Recent One' });
  const old = record({ row: 4, name: 'Old One', statusDate: '2026-09-01', days: 90, veryOld: true });
  const list = smallList({ actNow: [{ action: 'Follow up on the offer', records: [recent] }], veryOld: [old] });
  const email = buildEmail(list, smallResult(list), MOCKUP);
  const blocks = email.text.split('\n\n');
  assert.equal(blocks[1], 'Act now · 1');
  assert.equal(blocks[2], 'Follow up on the offer\nWhy: No answer to the offer\nRecent One · Plumber · Offer Sent since 20 Nov · 10 days');
  assert.equal(blocks[3], 'Waiting more than 45 days: consider closing these · 1\nOld One · Plumber · Offer Sent since 1 Sep · 90 days');
  assert.equal(blocks[4], 'Questions about this list? Reply to Office Manager.');
  assert.match(email.html, />Waiting more than 45 days: consider closing these · 1<.*>Old One</);
});

test('when one action has candidates with different reasons, each line says its own (brief: why each is stuck)', () => {
  const a = record({ row: 3, name: 'First One', reason: 'No answer to the offer' });
  const b = record({ row: 4, name: 'Second One', reason: 'Offer is about to expire' });
  const list = smallList({ actNow: [{ action: 'Follow up on the offer', records: [a, b] }] });
  const email = buildEmail(list, smallResult(list), MOCKUP);
  assert.equal(email.text.split('\n\n')[2], 'Follow up on the offer\n' +
    'First One · Plumber · Offer Sent since 20 Nov · 10 days · No answer to the offer\n' +
    'Second One · Plumber · Offer Sent since 20 Nov · 10 days · Offer is about to expire');
  assert.doesNotMatch(email.text, /Why: /);
  assert.match(email.html, />Plumber · Offer Sent · Offer is about to expire</);
});

test('a group whose stage has no reason set gets no empty "Why:" line', () => {
  const list = smallList({ actNow: [{ action: 'Follow up on the offer', records: [record({ reason: '' })] }] });
  const email = buildEmail(list, smallResult(list), MOCKUP);
  assert.doesNotMatch(email.text, /Why:/);
  assert.doesNotMatch(email.html, /Why:/);
});

test('the very-old heading uses the days from settings', () => {
  const old = record({ days: 70, veryOld: true });
  const list = smallList({ veryOld: [old] });
  const settings = mergeSettings(defaultSettings, { rules: { considerClosingAfterDays: 60 } });
  assert.match(buildEmail(list, smallResult(list), settings).text, /\nWaiting more than 60 days: consider closing these · 1\n/);
});

test('Coming up can be turned off; Needs a check never can, so nobody is left out (QA-6)', () => {
  const result = fresh();
  const list = listFor(result, 'Dana Wu');
  // includeNeedsCheck: false is what older saved settings may still hold: it is ignored.
  const settings = mergeSettings(defaultSettings, { email: { includeComingUp: false, includeNeedsCheck: false } });
  const email = buildEmail(list, result, settings);
  assert.match(email.text, /Act now · 12/);
  assert.doesNotMatch(email.text + email.html, /Coming up this week|Carla Patel/);
  assert.match(email.text, /\nNeeds a check · 2\n/);
  assert.match(email.text, /Quinn Santos/);
});

test('with her name not set yet, nothing made up goes in: "Hi," and "Just reply to this email." (QA-15)', () => {
  const result = fresh();
  const mine = buildEmail(listFor(result, ''), result, defaultSettings);
  assert.equal(defaultSettings.company.officeManagerName, '');
  assert.match(mine.text, /^Hi,\n\nThe Electrician job has no hiring manager/);
  assert.doesNotMatch(mine.text, /Hi ,|Office Manager/);
  const dana = buildEmail(listFor(result, 'Dana Wu'), result, defaultSettings);
  assert.match(dana.text, /\n\nQuestions about this list\? Just reply to this email\.$/);
  const custom = mergeSettings(defaultSettings, { email: { closing: 'Thanks! Ask {office_manager_name} at {company_name} if unsure.' } });
  assert.match(buildEmail(listFor(result, 'Dana Wu'), result, custom).text, /Thanks! Ask me at if unsure\.$|Thanks! Ask me if unsure\.$/);
  const named = mergeSettings(defaultSettings, { company: { officeManagerName: 'Nora Diaz', name: 'Acme' } });
  assert.match(buildEmail(listFor(result, 'Dana Wu'), result, named).text, /Reply to Nora Diaz\.$/);
});

test('a manager with no email yet gets an empty To', () => {
  const result = fresh();
  const list = listFor(result, 'Dana Wu');
  assert.equal(list.email, null);
  assert.equal(buildEmail(list, result, MOCKUP).to, '');
});

test('names with <, & and " are escaped in the html and unchanged in the text', () => {
  const tricky = record({ name: 'Al <b>"Bo"</b> & Co', job: 'R&D <Lead>' });
  const list = smallList({ manager: 'Jo "J" <Smith>', actNow: [{ action: 'Follow up on the offer', records: [tricky] }] });
  const email = buildEmail(list, smallResult(list), MOCKUP);
  assert.match(email.text, /^Hi Jo, /);
  assert.ok(email.text.includes('Al <b>"Bo"</b> & Co · R&D <Lead> · Offer Sent since 20 Nov · 10 days'));
  assert.ok(email.html.includes('>Al &lt;b&gt;&quot;Bo&quot;&lt;/b&gt; &amp; Co<'));
  assert.ok(email.html.includes('>R&amp;D &lt;Lead&gt; · Offer Sent<'));
  assert.doesNotMatch(email.html, /<b>|<Lead>/);
});

test('templates fill every placeholder from settings', () => {
  const list = smallList({ actNow: [{ action: 'Follow up on the offer', records: [record({})] }] });
  const settings = mergeSettings(defaultSettings, {
    company: { name: 'Acme Pipes', officeManagerName: 'Maria Lopez' },
    email: {
      subject: '{company_name}: list for {manager_name} ({as_of_date})',
      opening: 'Dear {manager_first_name}, from {office_manager_name}. {unknown_word}',
      closing: 'Thanks, {office_manager_name}'
    }
  });
  const email = buildEmail(list, smallResult(list), settings);
  assert.equal(email.subject, 'Acme Pipes: list for Sam Field (Mon 30 Nov)');
  assert.ok(email.text.startsWith('Dear Sam, from Maria Lopez. {unknown_word}\n'));
  assert.ok(email.text.endsWith('\n\nThanks, Maria Lopez'));
});

test('a list with nothing to send is marked empty, and shows no empty sections', () => {
  const list = smallList({});
  const email = buildEmail(list, smallResult(list), MOCKUP);
  assert.equal(email.empty, true);
  assert.doesNotMatch(email.text, /· 0/);
});

test('a candidate with no name shows the email, and one with neither shows the row', () => {
  const a = record({ row: 7, name: '', email: 'x@example.com', group: 'needsCheck', checkReason: 'no status', status: '', statusDate: null, days: null });
  const b = record({ row: 8, name: '', email: '', group: 'needsCheck', checkReason: 'no name or email' });
  const list = smallList({ needsCheck: [a, b] });
  const text = buildEmail(list, smallResult(list), MOCKUP).text;
  assert.ok(text.includes('\nx@example.com · Plumber · no status\n'));
  assert.ok(text.includes('\nNo name or email (row 8) · Plumber · Offer Sent · no name or email\n'));
});

test('buildEmail does not change the Result it is given', () => {
  const result = fresh();
  const before = JSON.stringify(result);
  result.lists.forEach((l) => buildEmail(l, result, MOCKUP));
  assert.equal(JSON.stringify(result), before);
});

test('R2-17: her own list greets her by first name', () => {
  const result = fresh();
  const list = result.lists.find((l) => l.isNoManager);
  const pat = mergeSettings(defaultSettings, { company: { name: 'Acme', officeManagerName: 'Pat Office', officeManagerEmail: 'pat@example.com' } });
  assert.equal(buildEmail(list, result, pat).text.split('\n')[0], 'Hi Pat,');
});

test('R2-17: a list with only "Needs a check" keeps the greeting and says nothing is waiting', () => {
  const result = fresh();
  const dana = result.lists.find((l) => l.manager === 'Dana Wu');
  const onlyCheck = Object.assign({}, dana, { actNow: [], veryOld: [], comingUp: [] });
  const text = buildEmail(onlyCheck, result, MOCKUP).text;
  assert.equal(text.split('\n')[0], 'Hi Dana, nothing on your list is waiting on a next step as of Mon 30 Nov. The candidates below need a check.');
  assert.doesNotMatch(text, /Longest wait first/);
  const own = Object.assign({}, result.lists.find((l) => l.isNoManager), { actNow: [], veryOld: [], comingUp: [], needsCheck: dana.needsCheck });
  assert.deepEqual(buildEmail(own, result, MOCKUP).text.split('\n').slice(0, 5), ['Hi Office,', '',
    'The Electrician job has no hiring manager in Discovered, so these candidates come to you. Please assign one.', '',
    'Nothing on your list is waiting on a next step as of Mon 30 Nov. The candidates below need a check.']);
  const usual = buildEmail(dana, result, MOCKUP).text.split('\n')[0];
  assert.equal(usual, 'Hi Dana, these candidates have been waiting on a next step as of Mon 30 Nov. Longest wait first.');
});
