// readFile: turns whatever file she drops into a table of text cells, plus
// reading Excel files (.xlsx and .xls) with SheetJS from vendor/.
// It lives here, below csv.js and dates.js, because it uses both (PLAN 4.1).
// It also stops the tool's own downloaded spreadsheet, which is not an export.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../vendor/xlsx.full.min.js'), require('./dates.js'),
      require('./csv.js'), require('./messages.js'), require('./spreadsheet.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    // ns: spreadsheet.js loads after this file, and is looked up when a file is read.
    var api = factory(root.XLSX, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (XLSX, dates, csv, messageModule, spreadsheet) {
  'use strict';

  var fatal = messageModule.messages.fatal;
  var WORKBOOK_STREAMS = ['Workbook', 'Book', 'EncryptionInfo', 'EncryptedPackage'];
  var EXCEL_NAME = /\.xlsx?$/i;

  // readFile('export.csv', bytesOrText, settings) -> { table, fatal, otherSheets }
  // table is string[][] with the header first; fatal is null or a message.
  // otherSheets (workbooks only): [{ name, top }], the first rows of every other
  // sheet, so engine.run can say when the candidates are on one of them.
  function readFile(fileName, data, settings) {
    var name = fileName === null || fileName === undefined ? '' : String(fileName);
    var read = readAny(name, data);
    var own = read.fatal ? null : spreadsheet.looksLikeOwnSpreadsheet(read.table);
    return own ? stopped(fatal.ownSpreadsheet(name, own.countedUpTo)) : read;
  }

  function readAny(name, data) {
    if (typeof data === 'string') return readText(name, data);
    var bytes = toUint8(data);
    if (bytes.length === 0) return stopped(fatal.empty(name));
    var format = csv.sniffFormat(bytes);
    if (format === 'notSpreadsheet') return stopped(fatal.notSpreadsheet(name));
    if (format === 'xlsx') return readWorkbook(name, bytes, 'array');
    if (format === 'xls') return readXls(name, bytes);
    return readText(name, csv.decodeText(bytes));
  }

  function readText(name, text) {
    if (!/\S/.test(text)) return stopped(fatal.empty(name));
    if (!csv.textLooksLikeSpreadsheet(text)) {
      // Some systems save a web page table with an .xls name. Excel opens
      // those, so the tool tries too. Any other web page or XML is not an export.
      return EXCEL_NAME.test(name) ? readWebPageTable(name, text) : stopped(fatal.notSpreadsheet(name));
    }
    return { table: csv.parseCsv(text), fatal: null };
  }

  // A page with no table in it is not "empty": it is not a spreadsheet.
  function readWebPageTable(name, text) {
    var result = readWorkbook(name, text, 'string');
    return result.table.length ? result : stopped(fatal.notSpreadsheet(name));
  }

  // .xls files share their container with Word and Outlook files, so look
  // inside first: no workbook means it is not a spreadsheet at all.
  function readXls(name, bytes) {
    if (!XLSX) return stopped(fatal.unexpected(name));
    var container;
    try {
      container = XLSX.CFB.read(bytes, { type: 'array' });
    } catch (err) {
      return stopped(fatal.unreadable(name));
    }
    var hasWorkbook = WORKBOOK_STREAMS.some(function (stream) { return !!XLSX.CFB.find(container, stream); });
    if (!hasWorkbook) return stopped(fatal.notSpreadsheet(name));
    return readWorkbook(name, bytes, 'array');
  }

  // Damaged files and password-protected files both make SheetJS throw;
  // either way she sees "The file couldn't be opened".
  function readWorkbook(name, data, type) {
    if (!XLSX) return stopped(fatal.unexpected(name));
    var workbook;
    try {
      workbook = XLSX.read(data, { type: type, cellDates: false, cellNF: true, dense: true });
    } catch (err) {
      return stopped(fatal.unreadable(name));
    }
    var date1904 = uses1904Dates(workbook);
    var sheet = workbook.SheetNames.length ? workbook.Sheets[workbook.SheetNames[0]] : null;
    var table = sheet ? sheetToTable(sheet, date1904) : [];
    var otherSheets = workbook.SheetNames.slice(1).map(function (sheetName) {
      return { name: sheetName, top: sheetToTable(workbook.Sheets[sheetName], date1904, OTHER_SHEET_ROWS) };
    });
    if (isAllBlank(table)) {
      var filled = otherSheets.filter(function (other) { return !isAllBlank(other.top); })[0];
      return stopped(filled ? fatal.candidatesOnOtherSheet(filled.name) : fatal.empty(name));
    }
    return { table: table, fatal: null, otherSheets: otherSheets };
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
