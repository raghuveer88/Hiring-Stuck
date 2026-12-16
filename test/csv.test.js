'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  parseCsv, detectDelimiter, decodeText, sniffFormat, textLooksLikeSpreadsheet
} = require('../src/csv.js');

const bytes = (...values) => Uint8Array.from(values);
const ascii = text => Uint8Array.from(Buffer.from(text, 'latin1'));

test('a plain file', () => {
  assert.deepEqual(parseCsv('Name,Status\nKai,New candidate\nLena,Hired'), [
    ['Name', 'Status'], ['Kai', 'New candidate'], ['Lena', 'Hired']
  ]);
});

test('cells are kept exactly, spaces and all', () => {
  assert.deepEqual(parseCsv('Name , Status\n  Kai ,New\t'), [['Name ', ' Status'], ['  Kai ', 'New\t']]);
});

test('quoted commas, "" escapes and newlines inside quotes', () => {
  const text = 'Name,Note\n"Lopez, Kai","She said ""yes"""\n"Lee","line one\nline two"\n"",x';
  assert.deepEqual(parseCsv(text), [
    ['Name', 'Note'],
    ['Lopez, Kai', 'She said "yes"'],
    ['Lee', 'line one\nline two'],
    ['', 'x']
  ]);
});

test('a CRLF inside quotes stays in the cell', () => {
  assert.deepEqual(parseCsv('a,b\r\n"1\r\n2",3\r\n'), [['a', 'b'], ['1\r\n2', '3']]);
});

test('CRLF, LF and CR line endings all work, even mixed', () => {
  const expected = [['a', 'b'], ['1', '2'], ['3', '4']];
  assert.deepEqual(parseCsv('a,b\r\n1,2\r\n3,4\r\n'), expected);
  assert.deepEqual(parseCsv('a,b\n1,2\n3,4\n'), expected);
  assert.deepEqual(parseCsv('a,b\r1,2\r3,4\r'), expected);
  assert.deepEqual(parseCsv('a,b\r\n1,2\r3,4\n'), expected);
});

test('a byte order mark at the start is removed', () => {
  assert.deepEqual(parseCsv('﻿Name,Status\nKai,Hired'), [['Name', 'Status'], ['Kai', 'Hired']]);
  assert.equal(decodeText(bytes(0xEF, 0xBB, 0xBF, 0x41, 0x2C, 0x42)), 'A,B');
});

test('semicolon and tab delimiters are found from the header', () => {
  assert.deepEqual(parseCsv('Name;Status;Score\nKai;Hired;85,5'), [['Name', 'Status', 'Score'], ['Kai', 'Hired', '85,5']]);
  assert.deepEqual(parseCsv('Name\tStatus\nLopez, Kai\tHired'), [['Name', 'Status'], ['Lopez, Kai', 'Hired']]);
  assert.equal(detectDelimiter('a;b;c\n1,2,3,4,5'), ';');
  assert.equal(detectDelimiter('"a,b";c;d'), ';');      // the comma inside quotes does not count
  assert.equal(detectDelimiter('Name'), ',');
  assert.equal(detectDelimiter('a,b;c'), ',');          // a tie goes to the comma
});

test('short rows are padded and long rows are kept whole', () => {
  assert.deepEqual(parseCsv('a,b,c\n1\n1,2,3,4,5\n1,2'), [
    ['a', 'b', 'c'], ['1', '', ''], ['1', '2', '3', '4', '5'], ['1', '2', '']
  ]);
});

test('blank rows are kept, so row numbers stay true', () => {
  const table = parseCsv('a,b\n1,2\n\n3,4\n,\n5,6\n');
  assert.deepEqual(table, [['a', 'b'], ['1', '2'], ['', ''], ['3', '4'], ['', ''], ['5', '6']]);
  assert.deepEqual(table[3], ['3', '4']);   // spreadsheet row 4
});

test('a final newline makes no row, but a real blank line at the end is kept', () => {
  assert.equal(parseCsv('a,b\n1,2\n').length, 2);
  assert.equal(parseCsv('a,b\r\n1,2\r\n').length, 2);
  assert.deepEqual(parseCsv('a,b\n1,2\n\n'), [['a', 'b'], ['1', '2'], ['', '']]);
});

test('a trailing delimiter is an empty last cell', () => {
  assert.deepEqual(parseCsv('a,b,\n1,2,'), [['a', 'b', ''], ['1', '2', '']]);
});

test('an empty file and a whitespace-only file', () => {
  assert.deepEqual(parseCsv(''), []);
  assert.deepEqual(parseCsv('﻿'), []);
  assert.deepEqual(parseCsv('   '), [['   ']]);   // readFile stops this one as empty before parsing
});

test('an unclosed quote keeps its row and every row after it', () => {
  const text = [
    'Candidate Name,Email,Status',
    'Kai Lopez,kai@example.com,Hired',
    '"Lena Lee,lena@example.com,Interview Requested',
    'Hana Lee,hana@example.com,Send Assessment',
    'Ben Kim,"ben@example.com",Rejected'
  ].join('\n');
  const table = parseCsv(text);
  assert.equal(table.length, 5, 'every line is still its own row');
  assert.deepEqual(table[2], ['"Lena Lee', 'lena@example.com', 'Interview Requested']);
  assert.deepEqual(table[3], ['Hana Lee', 'hana@example.com', 'Send Assessment']);
  assert.deepEqual(table[4], ['Ben Kim', 'ben@example.com', 'Rejected']);
});

test('an unclosed quote on the last row keeps the row', () => {
  assert.deepEqual(parseCsv('a,b\n1,"2\n'), [['a', 'b'], ['1', '"2']]);
});

test('quotes in the middle of a cell, or text after a closing quote, are kept as typed', () => {
  assert.deepEqual(parseCsv('a,b\nKai "KJ" Lopez,5" pipe'), [['a', 'b'], ['Kai "KJ" Lopez', '5" pipe']]);
  assert.deepEqual(parseCsv('a,b\n"Kai" Lopez,x'), [['a', 'b'], ['"Kai" Lopez', 'x']]);
});

test('UTF-8 text is decoded, including names with accents', () => {
  assert.equal(decodeText(Uint8Array.from(Buffer.from('Name\nJosé Núñez\n', 'utf8'))), 'Name\nJosé Núñez\n');
  assert.equal(decodeText(Buffer.from('Zoë', 'utf8')), 'Zoë');                         // a Node Buffer
  assert.equal(decodeText(Uint8Array.from(Buffer.from('A', 'utf8')).buffer), 'A');     // an ArrayBuffer
});

test('Windows-1252 text (José saved as ANSI) is decoded', () => {
  assert.equal(decodeText(bytes(0x4A, 0x6F, 0x73, 0xE9)), 'José');
  assert.equal(decodeText(bytes(0x93, 0x4B, 0x61, 0x69, 0x94, 0x20, 0x80, 0x35, 0x96, 0x36)), '“Kai” €5–6');
  assert.equal(decodeText(bytes(0x4F, 0x27, 0x42, 0x72, 0x69, 0x65, 0x6E, 0x2C, 0xD1)), "O'Brien,Ñ");
});

test('UTF-16 text with a byte order mark (Excel "Unicode Text") is decoded', () => {
  const le = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('Name\tStatus\nJosé\tHired', 'utf16le')]);
  assert.equal(sniffFormat(le), 'text');
  assert.deepEqual(parseCsv(decodeText(le)), [['Name', 'Status'], ['José', 'Hired']]);
});

test('broken UTF-8 falls back to Windows-1252 rather than losing text', () => {
  // A lone continuation byte, a cut-off character and an overlong form are not valid UTF-8.
  assert.equal(decodeText(bytes(0x41, 0x80)), 'A€');
  assert.equal(decodeText(bytes(0x41, 0xC3)), 'AÃ');
  assert.equal(decodeText(bytes(0xC0, 0xAF)), 'À¯');
});

test('sniffFormat tells file kinds apart by their first bytes', () => {
  assert.equal(sniffFormat(ascii('Name,Status\nKai,Hired')), 'text');
  assert.equal(sniffFormat(ascii('PK\x03\x04....[Content_Types].xml....xl/workbook.xml')), 'xlsx');
  assert.equal(sniffFormat(ascii('PK\x03\x04....[Content_Types].xml....word/document.xml')), 'notSpreadsheet');
  assert.equal(sniffFormat(bytes(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0)), 'xls');
  assert.equal(sniffFormat(new Uint8Array(0)), 'text');
});

test('a PDF is not a spreadsheet', () => {
  assert.equal(sniffFormat(ascii('%PDF-1.7\n%âãÏÓ\n1 0 obj')), 'notSpreadsheet');
  assert.equal(sniffFormat(ascii('%PDF-1.7')), 'notSpreadsheet');
});

test('pictures, archives and other binary files are not spreadsheets', () => {
  assert.equal(sniffFormat(bytes(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)), 'notSpreadsheet');
  assert.equal(sniffFormat(bytes(0xFF, 0xD8, 0xFF, 0xE0)), 'notSpreadsheet');
  assert.equal(sniffFormat(ascii('GIF89a')), 'notSpreadsheet');
  assert.equal(sniffFormat(bytes(0x1F, 0x8B, 0x08)), 'notSpreadsheet');
  assert.equal(sniffFormat(ascii('{\\rtf1\\ansi')), 'notSpreadsheet');
  assert.equal(sniffFormat(bytes(0x4D, 0x5A, 0x90, 0x00, 0x03)), 'notSpreadsheet');   // a program
  assert.equal(sniffFormat(bytes(1, 2, 3, 4, 5, 6, 7, 8, 65, 66)), 'notSpreadsheet');
});

test('a web page or XML is not a spreadsheet export', () => {
  assert.equal(textLooksLikeSpreadsheet('<!DOCTYPE html><html>'), false);
  assert.equal(textLooksLikeSpreadsheet('﻿  <?xml version="1.0"?>'), false);
  assert.equal(textLooksLikeSpreadsheet('%PDF-1.7'), false);
  assert.equal(textLooksLikeSpreadsheet('Candidate Name,Email'), true);
});

test('the sample file reads into the right shape', () => {
  const file = fs.readFileSync(path.join(__dirname, '..', 'samples', 'discovered-sample.csv'));
  const table = parseCsv(decodeText(file));
  const lines = file.toString('utf8').split(/\r\n|\n|\r/);
  if (lines[lines.length - 1] === '') lines.pop();
  assert.equal(table.length, lines.length);
  assert.deepEqual(table[0], ['Candidate Name', 'Email', 'Job Title', 'Hiring Manager', 'Status', 'Status Date', 'Assessment Score']);
  assert.deepEqual(table[1], ['Kai Lopez', 'kai.lopez@example.com', 'Office Assistant', 'Dana Wu', 'Interview Scheduled', '2026-11-10', '']);
  for (const row of table) assert.ok(row.length >= 7);
});

test('100,000 rows are read in well under a second', t => {
  const header = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
  const line = 'Kai Lopez,kai.lopez@example.com,"HVAC Technician, Senior",Dana Wu,Interview Scheduled,11/12/2026,85\n';
  const text = header + line.repeat(100000);
  const data = Uint8Array.from(Buffer.from(text, 'utf8'));
  const started = process.hrtime.bigint();
  const table = parseCsv(decodeText(data));
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assert.equal(table.length, 100001);
  assert.equal(table[100000][2], 'HVAC Technician, Senior');
  assert.ok(ms < 1000, 'took ' + Math.round(ms) + ' ms');
  t.diagnostic('100,000 rows decoded and parsed in ' + Math.round(ms) + ' ms');
});
