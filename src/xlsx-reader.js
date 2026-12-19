// readFile: turns whatever file she drops into a table of text cells, plus
// reading Excel files (.xlsx and .xls) with SheetJS from vendor/.
// It lives here, below csv.js and dates.js, because it uses both (PLAN 4.1).
// It also stops the tool's own downloaded spreadsheet, which is not an export.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../vendor/xlsx.full.min.js'), require('./dates.js'),
      require('./csv.js'), require('./messages.js'), require('./spreadsheet.js'), require('./columns.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    // ns: spreadsheet.js and columns.js load after this file, and are looked up when a file is read.
    var api = factory(root.XLSX, ns, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (XLSX, dates, csv, messageModule, spreadsheet, columns) {
  'use strict';

  var fatal = messageModule.messages.fatal;
  var WORKBOOK_STREAMS = ['Workbook', 'Book', 'EncryptionInfo', 'EncryptedPackage'];
  var EXCEL_NAME = /\.xlsx?$/i;

  // readFile('export.csv', bytesOrText, settings) -> { table, fatal, otherSheets, sheet }
  // table is string[][] with the header first; fatal is null or a message.
  // otherSheets (workbooks only): [{ name, top }], the first rows of every other
  // sheet, so engine.run can say when the candidates are on one of them.
  // sheet (workbooks only): { name, skipped } when the candidates were read from
  // another sheet than the first; null otherwise.
  function readFile(fileName, data, settings) {
    var name = fileName === null || fileName === undefined ? '' : String(fileName);
    var read = readAny(name, data, settings);
    var own = read.fatal ? null : spreadsheet.looksLikeOwnSpreadsheet(read.table);
    return own ? stopped(fatal.ownSpreadsheet(name, own.countedUpTo)) : read;
  }

  function readAny(name, data, settings) {
    if (typeof data === 'string') return readText(name, data, settings);
    var bytes = toUint8(data);
    if (bytes.length === 0) return stopped(fatal.empty(name));
    var format = csv.sniffFormat(bytes);
    if (format === 'notSpreadsheet') return stopped(fatal.notSpreadsheet(name));
    if (format === 'xlsx') return readWorkbook(name, bytes, 'array', settings);
    if (format === 'xls') return readXls(name, bytes, settings);
    return readText(name, csv.decodeText(bytes), settings);
  }

  function readText(name, text, settings) {
    if (!/\S/.test(text)) return stopped(fatal.empty(name));
    if (!csv.textLooksLikeSpreadsheet(text)) {
      // Some systems save a web page table with an .xls name. Excel opens
      // those, so the tool tries too. Any other web page or XML is not an export.
      return EXCEL_NAME.test(name) ? readWebPageTable(name, text, settings) : stopped(fatal.notSpreadsheet(name));
    }
    return { table: csv.parseCsv(text), fatal: null };
  }

  // A page with no table in it is not "empty": it is not a spreadsheet.
  function readWebPageTable(name, text, settings) {
    var result = readWorkbook(name, text, 'string', settings);
    return result.table.length ? result : stopped(fatal.notSpreadsheet(name));
  }

  // .xls files share their container with Word and Outlook files, so look
  // inside first: no workbook means it is not a spreadsheet at all.
  function readXls(name, bytes, settings) {
    if (!XLSX) return stopped(fatal.unexpected(name));
    var container;
    try {
      container = XLSX.CFB.read(bytes, { type: 'array' });
    } catch (err) {
      return stopped(fatal.unreadable(name));
    }
    var hasWorkbook = WORKBOOK_STREAMS.some(function (stream) { return !!XLSX.CFB.find(container, stream); });
    if (!hasWorkbook) return stopped(fatal.notSpreadsheet(name));
    return readWorkbook(name, bytes, 'array', settings);
  }

  // Damaged files and password-protected files both make SheetJS throw;
  // either way she sees "The file couldn't be opened".
  function readWorkbook(name, data, type, settings) {
    if (!XLSX) return stopped(fatal.unexpected(name));
    var workbook;
    try {
      workbook = XLSX.read(data, { type: type, cellDates: false, cellNF: true, dense: true });
    } catch (err) {
      return stopped(fatal.unreadable(name));
    }
    var date1904 = uses1904Dates(workbook);
    var firstName = workbook.SheetNames[0];
    var table = firstName !== undefined ? sheetToTable(workbook.Sheets[firstName], date1904) : [];
    var otherSheets = workbook.SheetNames.slice(1).map(function (sheetName) {
      return { name: sheetName, top: sheetToTable(workbook.Sheets[sheetName], date1904, OTHER_SHEET_ROWS) };
    });
    var picked = settings ? pickOtherSheet(table, otherSheets, settings) : null;
    if (picked) {
      return {
        table: sheetToTable(workbook.Sheets[picked], date1904), fatal: null,
        otherSheets: otherSheets.filter(function (other) { return other.name !== picked; }),
        sheet: { name: picked, skipped: firstName }
      };
    }
    if (isAllBlank(table)) return stopped(blankFirstSheetFatal(name, otherSheets, settings));
    return { table: table, fatal: null, otherSheets: otherSheets, sheet: null };
  }

  // An empty first sheet: she is told which sheets have the column names or,
  // when none has them, which one has anything in it.
  function blankFirstSheetFatal(name, otherSheets, settings) {
    var named = settings ? otherSheets.filter(function (other) { return columns.findHeader(other.top, settings); }) : [];
    if (named.length > 1) return fatal.candidatesOnSheets(named.map(function (other) { return other.name; }));
    var filled = named.length ? named : otherSheets.filter(function (other) { return !isAllBlank(other.top); });
    return filled.length ? fatal.candidatesOnOtherSheet(filled[0].name) : fatal.empty(name);
  }

  // The first sheet has no column names, and exactly one other sheet has them on
  // its first filled row: the candidates are plainly there, so that sheet is
  // read (decision 13). Two or more such sheets, or names under a title line,
  // and the tool reads none: engine.run tells her which sheets.
  // -> the sheet's name, or null.
  function pickOtherSheet(table, otherSheets, settings) {
    if (columns.findHeader(table, settings)) return null;
    var found = otherSheets.filter(function (other) { return columns.findHeader(other.top, settings); });
    if (found.length !== 1 || columns.findHeader(found[0].top, settings).belowTitle) return null;
    return found[0].name;
  }

  // Enough rows of another sheet to find column names under a title line or two.
  var OTHER_SHEET_ROWS = 10;

  function uses1904Dates(workbook) {
    return !!(workbook.Workbook && workbook.Workbook.WBProps && workbook.Workbook.WBProps.date1904);
  }

  // Always starts at A1, even when the sheet's used range starts lower, so
  // table[i] is spreadsheet row i + 1. Every row is as wide as the used range.
  // maxRows (optional) reads only the first rows.
  function sheetToTable(sheet, date1904, maxRows) {
    if (!sheet || !sheet['!ref']) return [];
    var range = XLSX.utils.decode_range(sheet['!ref']);
    var rows = sheet['!data'];
    var table = [];
    var last = maxRows ? Math.min(range.e.r, maxRows - 1) : range.e.r;
    for (var r = 0; r <= last; r++) {
      var row = new Array(range.e.c + 1);
      for (var c = 0; c <= range.e.c; c++) row[c] = cellText(getCell(sheet, rows, r, c), date1904);
      table.push(row);
    }
    return table;
  }

  function getCell(sheet, rows, r, c) {
    if (rows) return rows[r] ? rows[r][c] : undefined;
    return sheet[XLSX.utils.encode_cell({ r: r, c: c })];
  }

  // Date-formatted numbers become 'YYYY-MM-DD' through UTC day maths, never a
  // JS Date (PLAN 2, rule 2). Other numbers are String(value), so a score of 85
  // stays "85". TRUE/FALSE and errors such as #N/A keep the text Excel shows.
  function cellText(cell, date1904) {
    if (!cell || cell.v === undefined || cell.v === null) return '';
    if (cell.t === 'n') {
      if (typeof cell.z === 'string' && XLSX.SSF.is_date(cell.z)) {
        var iso = dates.excelSerialToIso(cell.v, date1904);
        if (iso) return iso;
      }
      return String(cell.v);
    }
    if (cell.t === 'b' || cell.t === 'e') return cell.w !== undefined ? String(cell.w) : String(cell.v);
    return String(cell.v);
  }

  function isAllBlank(table) {
    for (var r = 0; r < table.length; r++) {
      for (var c = 0; c < table[r].length; c++) {
        if (/\S/.test(table[r][c])) return false;
      }
    }
    return true;
  }

  function toUint8(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (data && ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    throw new TypeError('readFile expects text or file bytes (Uint8Array, ArrayBuffer or Buffer)');
  }

  function stopped(problem) {
    return { table: [], fatal: problem };
  }

  return { readFile: readFile };
});
