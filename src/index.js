// Node entry point: gathers every engine module into one StuckTool object,
// the same object the browser builds from the <script> tags in index.html.
// Shared file: change it only in the main folder (see PLAN.md).
'use strict';

const StuckTool = {};
const MODULES = [
  './normalize.js',
  './messages.js',
  './settings-tools.js',
  './dates.js',
  './csv.js',
  './xlsx-reader.js',
  './columns.js',
  './records.js',
  './classify.js',
  './date-hints.js',
  './engine.js',
  './email.js',
  './eml.js',
  './send-log.js',
  './send-record.js',
  './spreadsheet.js',
  './report.js'
];

MODULES.forEach(function (file) {
  Object.assign(StuckTool, require(file));
});
StuckTool.defaultSettings = require('../settings.js');

module.exports = StuckTool;
