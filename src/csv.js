// Reading CSV text into a table, turning file bytes into text, and telling
// what kind of file the bytes are. readFile (in xlsx-reader.js) uses all three.
// Cells are never trimmed or changed: cleaning happens later, in normalize.js.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory();
    for (var k in api) ns[k] = api[k];
  }
})(this, function () {
  'use strict';

  var QUOTE = 34, COMMA = 44, SEMICOLON = 59, TAB = 9, LF = 10, CR = 13;
  var BOM = 0xFEFF;

  // ---- CSV text to table ----

  // parseCsv('a,b\n1,2\n') -> [['a','b'], ['1','2']]
  // Every row is padded with '' to the header's length; longer rows are kept whole.
  // Blank lines stay as rows so row numbers stay true. A final newline adds no row.
  function parseCsv(text, delimiter) {
    var source = String(text);
    if (source.charCodeAt(0) === BOM) source = source.slice(1);
    if (source.length === 0) return [];
    var delim = delimiter ? delimiter.charCodeAt(0) : detectDelimiterCode(source);
    return padRows(splitRows(source, delim));
  }

  function splitRows(text, delim) {
    var rows = [];
    var row = [];
    var n = text.length;
    var i = 0;
    while (true) {
      var field = readField(text, i, delim);
      row.push(field.value);
      i = field.end;
      if (i >= n) { rows.push(row); break; }
      if (text.charCodeAt(i) === delim) { i++; continue; }
      i += text.charCodeAt(i) === CR && text.charCodeAt(i + 1) === LF ? 2 : 1;
      rows.push(row);
      row = [];
      if (i >= n) break;
    }
    return rows;
  }

  function readField(text, start, delim) {
    if (text.charCodeAt(start) === QUOTE) {
      var quoted = readQuoted(text, start, delim);
      if (quoted) return quoted;
    }
    return readPlain(text, start, delim);
  }

  // A quoted field: "a, ""b""" -> a, "b". Returns null when the quote never
  // closes properly (no closing quote, or text straight after it). Then the
  // field is read as plain text, quote included, so one stray quote can never
  // swallow the rows after it.
  function readQuoted(text, start, delim) {
    var n = text.length;
    var value = '';
    var from = start + 1;
    while (true) {
      var close = text.indexOf('"', from);
      if (close === -1) return null;
      if (text.charCodeAt(close + 1) === QUOTE) {
        value += text.slice(from, close + 1);
        from = close + 2;
        continue;
      }
      var after = close + 1;
      if (after < n && !isFieldEnd(text.charCodeAt(after), delim)) return null;
      return { value: value + text.slice(from, close), end: after };
    }
  }

  function readPlain(text, start, delim) {
    var n = text.length;
    var i = start;
    while (i < n && !isFieldEnd(text.charCodeAt(i), delim)) i++;
    return { value: text.slice(start, i), end: i };
  }

  function isFieldEnd(code, delim) {
    return code === delim || code === LF || code === CR;
  }

  // The header is the first line with anything in it: blank lines above it are skipped.
  function padRows(rows) {
    var top = 0;
    while (top < rows.length - 1 && rows[top].length === 1 && rows[top][0] === '') top++;
    var width = rows[top].length;
    for (var r = 0; r < rows.length; r++) {
      while (r !== top && rows[r].length < width) rows[r].push('');
    }
    return rows;
  }

  // The delimiter used most in the header line, outside quotes: comma,
  // semicolon or tab. A tie or none at all gives a comma. Empty lines above
  // the header are passed over.
  function detectDelimiter(text) {
    return String.fromCharCode(detectDelimiterCode(String(text)));
  }

  function detectDelimiterCode(text) {
    var counts = {};
    counts[COMMA] = 0; counts[SEMICOLON] = 0; counts[TAB] = 0;
    var inQuotes = false;
    var start = 0;
    while (start < text.length && (text.charCodeAt(start) === LF || text.charCodeAt(start) === CR)) start++;
    for (var i = start; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c === QUOTE) inQuotes = !inQuotes;
      else if (!inQuotes && (c === LF || c === CR)) break;
      else if (!inQuotes && counts[c] !== undefined) counts[c]++;
    }
    var best = COMMA;
    if (counts[SEMICOLON] > counts[best]) best = SEMICOLON;
    if (counts[TAB] > counts[best]) best = TAB;
    return best;
  }

  // ---- Bytes to text ----

  // UTF-8 (byte order mark removed), or UTF-16 when it starts with a UTF-16
  // byte order mark (Excel's "Unicode Text"). Anything that is not valid UTF-8
  // was most likely saved by Excel on Windows, so it is read as Windows-1252.
  function decodeText(data) {
    var bytes = toBytes(data);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    var body = bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF ? bytes.subarray(3) : bytes;
    return isValidUtf8(body) ? new TextDecoder('utf-8').decode(body) : decodeWindows1252(body);
  }

  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    throw new TypeError('Expected file bytes (Uint8Array, ArrayBuffer or Buffer)');
  }

  function isValidUtf8(bytes) {
    var n = bytes.length;
    var i = 0;
    while (i < n) {
      var b = bytes[i];
      if (b < 0x80) { i++; continue; }
      var extra, min;
      if (b >= 0xC2 && b <= 0xDF) { extra = 1; min = 0x80; }
      else if (b >= 0xE0 && b <= 0xEF) { extra = 2; min = 0x800; }
      else if (b >= 0xF0 && b <= 0xF4) { extra = 3; min = 0x10000; }
      else return false;
      var code = b & (0x3F >> extra);
      for (var k = 1; k <= extra; k++) {
        var next = bytes[i + k];
        if (next === undefined || (next & 0xC0) !== 0x80) return false;
        code = (code << 6) | (next & 0x3F);
      }
      if (code < min || code > 0x10FFFF || (code >= 0xD800 && code <= 0xDFFF)) return false;
      i += extra + 1;
    }
    return true;
  }

  // Windows-1252 matches Latin-1 except 0x80-0x9F, which hold € ‚ ƒ „ … † ‡ ˆ ‰ Š ‹ Œ Ž
  // ‘ ’ “ ” • – — ˜ ™ š › œ ž Ÿ. The five unused bytes keep their own value.
  var CP1252_HIGH = [
    0x20AC, 0x81, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x8D, 0x017D, 0x8F,
    0x90, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x9D, 0x017E, 0x0178
  ];

  function decodeWindows1252(bytes) {
    var chunks = [];
    var CHUNK = 8192;
    for (var start = 0; start < bytes.length; start += CHUNK) {
      var end = Math.min(start + CHUNK, bytes.length);
      var codes = new Array(end - start);
      for (var i = start; i < end; i++) {
        var b = bytes[i];
        codes[i - start] = b >= 0x80 && b <= 0x9F ? CP1252_HIGH[b - 0x80] : b;
      }
      chunks.push(String.fromCharCode.apply(null, codes));
    }
    return chunks.join('');
  }

  // ---- What kind of file is this? ----

  var NOT_SPREADSHEET_STARTS = [
    [0x25, 0x50, 0x44, 0x46],        // %PDF
    [0x89, 0x50, 0x4E, 0x47],        // PNG
    [0xFF, 0xD8, 0xFF],              // JPEG
    [0x47, 0x49, 0x46, 0x38],        // GIF8
    [0x7B, 0x5C, 0x72, 0x74, 0x66],  // {\rtf
    [0x1F, 0x8B],                    // gzip
    [0x52, 0x61, 0x72, 0x21],        // Rar!
    [0x37, 0x7A, 0xBC, 0xAF]         // 7z
  ];
  var XLSX_START = [0x50, 0x4B, 0x03, 0x04];             // PK.. (a zip)
  var XLS_START = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
  var XLSX_PART = [0x78, 0x6C, 0x2F];                    // "xl/" inside the zip
  var SNIFF_LENGTH = 4096;

  // 'xlsx' | 'xls' | 'text' | 'notSpreadsheet', decided by the bytes, never the name.
  function sniffFormat(data) {
    var bytes = toBytes(data);
    if (startsWith(bytes, XLSX_START)) return containsBytes(bytes, XLSX_PART) ? 'xlsx' : 'notSpreadsheet';
    if (startsWith(bytes, XLS_START)) return 'xls';
    for (var i = 0; i < NOT_SPREADSHEET_STARTS.length; i++) {
      if (startsWith(bytes, NOT_SPREADSHEET_STARTS[i])) return 'notSpreadsheet';
    }
    if (hasUtf16Bom(bytes)) return 'text';
    return looksBinary(bytes) ? 'notSpreadsheet' : 'text';
  }

  // For text already decoded: a web page or XML is not a spreadsheet export.
  function textLooksLikeSpreadsheet(text) {
    var start = String(text).replace(/^[﻿\s]+/, '');
    return !(start.charAt(0) === '<' || start.slice(0, 4) === '%PDF' || start.slice(0, 5) === '{\\rtf');
  }

  function startsWith(bytes, signature) {
    if (bytes.length < signature.length) return false;
    for (var i = 0; i < signature.length; i++) {
      if (bytes[i] !== signature[i]) return false;
    }
    return true;
  }

  function containsBytes(bytes, part) {
    var last = bytes.length - part.length;
    outer: for (var i = 0; i <= last; i++) {
      for (var k = 0; k < part.length; k++) {
        if (bytes[i + k] !== part[k]) continue outer;
      }
      return true;
    }
    return false;
  }

  function hasUtf16Bom(bytes) {
    return (bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF);
  }

  // Text files have no zero bytes and almost no control characters.
  function looksBinary(bytes) {
    var n = Math.min(bytes.length, SNIFF_LENGTH);
    var control = 0;
    for (var i = 0; i < n; i++) {
      var b = bytes[i];
      if (b === 0) return true;
      if (b < 0x20 && b !== TAB && b !== LF && b !== CR && b !== 12) control++;
    }
    return n > 0 && control / n > 0.1;
  }

  return {
    parseCsv: parseCsv,
    detectDelimiter: detectDelimiter,
    decodeText: decodeText,
    sniffFormat: sniffFormat,
    textLooksLikeSpreadsheet: textLooksLikeSpreadsheet
  };
});
