// For the UI tests: the real engine, and the real sample run through it the
// same way the page does (readFile, then run), counted up to Mon 30 Nov 2026.
// Lives in fixtures/, not test/, because Node runs every .js file under test/.
'use strict';

const fs = require('fs');
const path = require('path');
const engine = require('../src/index.js');

const SAMPLE = fs.readFileSync(path.join(__dirname, '..', 'samples', 'discovered-sample.csv'));
const MESSY = path.join(__dirname, 'messy');

// Reads a file the way the page does, then checks it. fileName is what she dropped.
function runFile(bytes, fileName, settings, asOf) {
  const read = engine.readFile(fileName, bytes, settings);
  if (read.fatal) return { asOf: asOf, fileName: fileName, rowsRead: 0, fatal: read.fatal };
  return engine.run({ fileName: fileName, table: read.table, otherSheets: read.otherSheets, sheet: read.sheet, asOf: asOf, settings: settings });
}

function runSample(settings, asOf) {
  return runFile(SAMPLE, 'export-30-nov.csv', settings || engine.defaultSettings, asOf || '2026-11-30');
}

function runMessy(name, settings, asOf) {
  return runFile(fs.readFileSync(path.join(MESSY, name)), name, settings || engine.defaultSettings, asOf || '2026-11-30');
}

// A few rows with the columns Candidate Name, Email, Job Title, Hiring Manager, Status, Status Date.
function runRowsWith(rows, settings, asOf) {
  const table = [['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date']].concat(rows);
  return engine.run({ fileName: 'rows.csv', table: table, asOf: asOf || '2026-11-30', settings: settings || engine.defaultSettings });
}

module.exports = { engine, runFile, runSample, runMessy, runRowsWith };
