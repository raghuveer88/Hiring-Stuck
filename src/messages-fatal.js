// Every reason a file can't be used at all, in plain words. It becomes
// messages.fatal and messages.FATAL_INTRO: in Node through src/messages.js, on
// the page by adding itself after src/messages.js has loaded (index.html order).
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    var ns = root.StuckTool = root.StuckTool || {};
    ns.messages = ns.messages || {};
    ns.messages.FATAL_INTRO = api.FATAL_INTRO;
    ns.messages.fatal = api.fatal;
  }
})(this, function () {
  'use strict';

  var FATAL_INTRO = {
    title: "This file can't be used yet",
    subtitle: 'Nothing has been checked or sent. Fix the file and try again.'
  };

  // Each returns { problem, detail, whatToDo[] }. The screens add FATAL_INTRO above it.
  var fatal = {
    notSpreadsheet: function (fileName) {
      return {
        problem: "This isn't a CSV or Excel file",
        detail: '"' + fileName + '" is not a file the tool can read. It reads .csv, .xlsx and .xls files.',
        whatToDo: ['Export again from Discovered and choose CSV or Excel.', 'Drop the new file here.']
      };
    },
    unreadable: function (fileName) {
      return {
        problem: "The file couldn't be opened",
        detail: '"' + fileName + '" looks damaged or is protected with a password.',
        whatToDo: ['Export again from Discovered.', 'If it opens in Excel, save it as CSV and drop that file here.']
      };
    },
    empty: function (fileName) {
      return {
        problem: 'The file is empty',
        detail: '"' + fileName + '" has nothing in it, not even column names.',
        whatToDo: ['Export again from Discovered. Make sure the date range includes last week.']
      };
    },
    headersOnly: function (fileName) {
      return {
        problem: 'The file has column names but no candidates',
        detail: '"' + fileName + '" has a header row and nothing under it.',
        whatToDo: ['Check the date range and filters in Discovered, then export again.']
      };
    },
    noStatusColumn: function (columnsFound, namesLookedFor) {
      return {
        problem: 'The file has no Status column',
        detail: "Without each candidate's status, the tool can't tell who is stuck.",
        columnsFound: columnsFound,
        namesLookedFor: namesLookedFor,
        whatToDo: [
          'Export again from Discovered, with the Status column included.',
          'If your export names it differently, add that name under Settings, Advanced, Column names.'
        ]
      };
    },
    noStatusDateColumn: function (columnsFound, namesLookedFor) {
      return {
        problem: 'The file has no Status Date column',
        detail: "Without the date each status last changed, the tool can't tell how long anyone has waited.",
        columnsFound: columnsFound,
        namesLookedFor: namesLookedFor,
        whatToDo: [
          'Export again from Discovered, with the Status Date column included.',
          'If your export names it differently, add that name under Settings, Advanced, Column names.'
        ]
      };
    },
    // The column names are on a lower row, under a title line (rowNumber counts from 1).
    headersLower: function (rowNumber) {
      return {
        problem: "The column names aren't on the first row",
        detail: 'They seem to be on row ' + rowNumber + ', under ' + (rowNumber === 2 ? 'a title line' : 'some other lines') + '.',
        whatToDo: [
          'Open the file, delete the ' + (rowNumber === 2 ? 'line' : 'lines') + ' above the column names, and save it.',
          'Drop the saved file here.'
        ]
      };
    },
    // An Excel file whose candidates are on another sheet than the first.
    candidatesOnOtherSheet: function (sheetName) {
      return {
        problem: 'The candidates are on another sheet',
        detail: 'The tool reads the first sheet of a workbook. In this file the candidates seem to be on the sheet "' + sheetName + '".',
        whatToDo: [
          'Open the file, move the "' + sheetName + '" sheet to the front, and save it.',
          'Or export again from Discovered and drop that file here.'
        ]
      };
    },
    // The first sheet has no column names, and two or more other sheets have them.
    candidatesOnSheets: function (sheetNames) {
      var quoted = sheetNames.map(function (name) { return '"' + name + '"'; });
      var list = quoted.slice(0, -1).join(', ') + ' and ' + quoted[quoted.length - 1];
      return {
        problem: 'The candidates seem to be on more than one sheet',
        detail: 'The first sheet of this workbook has no column names, and the sheets ' + list + ' all have them. The tool can\'t tell which one is this week\'s export.',
        whatToDo: [
          'Open the file, move the sheet with this week\'s candidates to the front, and save it.',
          'Or export again from Discovered and drop that file here.'
        ]
      };
    },
    noNameOrEmail: function (columnsFound, namesLookedFor) {
      return {
        problem: 'The file has neither a name nor an email column',
        detail: "Without a name or an email, the tool can't tell candidates apart.",
        columnsFound: columnsFound,
        namesLookedFor: namesLookedFor,
        whatToDo: [
          'Export again from Discovered, with the candidate name or email included.',
          'If your export names them differently, add those names under Settings, Advanced, Column names.'
        ]
      };
    },
    // The spreadsheet this tool downloads, dropped in place of the export (revision 2).
    // countedUpTo: 'Mon 30 Nov 2026', or '' when its top line was deleted.
    ownSpreadsheet: function (fileName, countedUpTo) {
      return {
        problem: "This is the tool's own spreadsheet, not a Discovered export",
        detail: '"' + fileName + '" is the record this tool made' + (countedUpTo ? ', with days counted up to ' + countedUpTo : '') +
          '. It lists what happened to each row, so it can\'t be checked again.',
        whatToDo: [
          'Drop the file you exported from Discovered instead.',
          'If you were part way through sending, your Sent ticks come back when you drop that same export again.'
        ]
      };
    },
    // For an error the tool did not expect (CLAUDE.md rule 8). The technical
    // details go to the console for whoever set the tool up, never on screen.
    unexpected: function (fileName) {
      return {
        problem: 'Something went wrong while checking the file',
        detail: 'The tool hit a problem it didn\'t expect with "' + fileName + '" and stopped, so nothing is half done.',
        whatToDo: [
          'Try the file again.',
          'If it happens again, send the file to whoever set up this tool.'
        ]
      };
    }
  };

  return { FATAL_INTRO: FATAL_INTRO, fatal: fatal };
});
