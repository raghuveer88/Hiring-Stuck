'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mapColumns } = require('../src/columns.js');
const { messages } = require('../src/messages.js');
const settings = require('../settings.js');

const SAMPLE_HEADER = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date', 'Assessment Score'];

test('the sample header', () => {
  assert.deepEqual(mapColumns(SAMPLE_HEADER, settings), {
    found: { name: 0, email: 1, job: 2, manager: 3, status: 4, statusDate: 5, score: 6 },
    headers: SAMPLE_HEADER,
    ignored: [],
    repeated: [],
    fatal: null
  });
});

test('reordered columns are found by name', () => {
  const header = ['Status', 'Assessment Score', 'Email', 'Status Date', 'Candidate Name', 'Hiring Manager', 'Job Title'];
  const result = mapColumns(header, settings);
  assert.deepEqual(result.found, { status: 0, score: 1, email: 2, statusDate: 3, name: 4, manager: 5, job: 6 });
  assert.equal(result.fatal, null);
});

test('other names from the settings work too', () => {
  const header = ['Full Name', 'Candidate Email', 'Position', 'Manager', 'Current Status', 'Last Status Change', 'Score', 'Mobile'];
  assert.deepEqual(mapColumns(header, settings).found,
    { name: 0, email: 1, job: 2, manager: 3, status: 4, statusDate: 5, score: 6, phone: 7 });
});

test('an extra unknown column is listed in ignored', () => {
  const header = SAMPLE_HEADER.slice(0, 4).concat(['Source', 'Status', 'Status Date', 'Assessment Score', 'Notes']);
  const result = mapColumns(header, settings);
  assert.deepEqual(result.ignored, ['Source', 'Notes']);
  assert.equal(result.found.status, 5);
  assert.equal(result.found.score, 7);
  assert.equal(result.fatal, null);
});

test('capitals, spaces and punctuation are ignored when matching', () => {
  const header = ['candidate_name', 'EMAIL ADDRESS ', 'Status-Date', '  status  ', 'JOB.TITLE', 'hiring-manager'];
  const result = mapColumns(header, settings);
  assert.deepEqual(result.found, { name: 0, email: 1, statusDate: 2, status: 3, job: 4, manager: 5 });
  assert.deepEqual(result.ignored, []);
});

test('headers are shown cleaned, but not otherwise changed', () => {
  const result = mapColumns(['﻿Candidate  Name', 'EMAIL ADDRESS ', 'Status Date', 'Status'], settings);
  assert.deepEqual(result.headers, ['Candidate Name', 'EMAIL ADDRESS', 'Status Date', 'Status']);
  assert.deepEqual(result.found, { name: 0, email: 1, statusDate: 2, status: 3 });
});

test('two columns matching one field: the first wins, and the second is reported as repeated, not unused', () => {
  const result = mapColumns(['Name', 'Status', 'Candidate Name', 'Email', 'Stage', 'Status Date'], settings);
  assert.equal(result.found.name, 0);
  assert.equal(result.found.status, 1);
  assert.deepEqual(result.ignored, []);
  assert.deepEqual(result.repeated, [{ field: 'name', header: 'Candidate Name' }, { field: 'status', header: 'Stage' }]);
  assert.equal(result.fatal, null);
});

test('blank headers are neither found nor listed as ignored', () => {
  const result = mapColumns(['Candidate Name', '', 'Status', '   '], settings);
  assert.deepEqual(result.found, { name: 0, status: 2 });
  assert.deepEqual(result.ignored, []);
  assert.deepEqual(result.headers, ['Candidate Name', '', 'Status', '']);
});

test('no Status column stops, showing the columns found and the names looked for', () => {
  const header = ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status Date', 'Assessment Score', ''];
  const result = mapColumns(header, settings);
  assert.deepEqual(result.fatal, messages.fatal.noStatusColumn(
    ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status Date', 'Assessment Score'],
    ['Status', 'Stage', 'Current Status']
  ));
  assert.equal(result.fatal.problem, 'The file has no Status column');
  assert.deepEqual(result.found.name, 0);   // what was found is still reported
});

test('no name and no email column stops', () => {
  const result = mapColumns(['Job Title', 'Hiring Manager', 'Status', 'Status Date'], settings);
  assert.deepEqual(result.fatal, messages.fatal.noNameOrEmail(
    ['Job Title', 'Hiring Manager', 'Status', 'Status Date'],
    settings.columns.name.concat(settings.columns.email)
  ));
});

test('no Status column is reported first when both are missing', () => {
  const result = mapColumns(['Job Title', 'Status Date'], settings);
  assert.equal(result.fatal.problem, messages.fatal.noStatusColumn([], []).problem);
});

test('email only, with no name column, is fine', () => {
  const result = mapColumns(['Email', 'Status', 'Status Date'], settings);
  assert.equal(result.fatal, null);
  assert.deepEqual(result.found, { email: 0, status: 1, statusDate: 2 });
});

test('name only, with no email column, is fine', () => {
  assert.equal(mapColumns(['Candidate Name', 'Status', 'Status Date'], settings).fatal, null);
});

test('no Status Date column: the file is refused, because nobody\'s wait can be counted (DEFINITION decision 13)', () => {
  const fatal = mapColumns(['Candidate Name', 'Email', 'Status', 'Hiring Manager'], settings).fatal;
  assert.deepEqual(fatal, messages.fatal.noStatusDateColumn(['Candidate Name', 'Email', 'Status', 'Hiring Manager'], settings.columns.statusDate));
  assert.match(fatal.problem, /no Status Date column/);
  // Status and the name or email come first: they are the bigger problem.
  assert.match(mapColumns(['Candidate Name'], settings).fatal.problem, /no Status column/);
});

test('column names added in settings are used', () => {
  const custom = Object.assign({}, settings, {
    columns: Object.assign({}, settings.columns, { status: settings.columns.status.concat(['Pipeline Step']) })
  });
  assert.equal(mapColumns(['Name', 'pipeline_step'], custom).found.status, 1);
  assert.notEqual(mapColumns(['Name', 'pipeline_step'], settings).fatal, null);
});

test('the settings lists are not changed by a run', () => {
  const before = JSON.stringify(settings.columns);
  mapColumns(['Job Title'], settings);
  assert.equal(JSON.stringify(settings.columns), before);
});
