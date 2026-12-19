// Prints what a re-run downloaded: the spreadsheet's Lists sheet, the "List sent"
// column of chosen rows, and the report's text around "Sent".
//   node out/r2-after/show.js <folder> [row numbers, comma separated]
'use strict';
const fs = require('fs');
const path = require('path');
const XLSX = require('../../vendor/xlsx.full.min.js');
const dir = path.join(process.argv[2], 'downloads');
const rows = (process.argv[3] || '').split(',').filter(Boolean);
for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  const file = path.join(dir, name);
  if (name.endsWith('.xlsx')) {
    const book = XLSX.read(fs.readFileSync(file), { type: 'buffer' });
    const lists = XLSX.utils.sheet_to_json(book.Sheets.Lists, { header: 1, defval: '' });
    console.log('-- ' + name + ': Lists sheet');
    lists.forEach((line) => console.log('  ' + line.join(' | ')));
    const all = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: '' });
    console.log('  first line: ' + all[0].join(' | '));
    const head = all[1];
    const sent = head.indexOf('List sent');
    for (const r of rows) {
      const line = all.find((l) => String(l[0]) === r);
      console.log('  row ' + r + ': ' + (line ? line[1] + ' | ' + line[head.indexOf('What happened')] + ' | List sent: ' + (sent >= 0 ? line[sent] : '(no column)') : '(none)'));
    }
  } else if (name.endsWith('.html')) {
    const text = fs.readFileSync(file, 'utf8').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<(td|th)[^>]*>/g, ' | ').replace(/<\/tr>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ');
    console.log('-- ' + name);
    text.split('\n').filter((l) => /sent|Sent|accounted|Changed/.test(l)).slice(0, 14).forEach((l) => console.log('  ' + l.trim().slice(0, 400)));
  } else console.log('-- ' + name);
}
