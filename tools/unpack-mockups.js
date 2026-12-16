// Unpacks docs/mockups/screens.html (a bundled board of seven screens) into one
// standalone page per screen, so each can be opened and read on its own.
// Usage: node tools/unpack-mockups.js
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MOCKUP_DIR = path.join(__dirname, '..', 'docs', 'mockups');
const BOARD = path.join(MOCKUP_DIR, 'screens.html');

function readBundleScript(html, type) {
  const pattern = new RegExp('<script type="__bundler/' + type + '">\\s*([\\s\\S]*?)\\s*</script>');
  const match = html.match(pattern);
  if (!match) throw new Error('The mockup board has no "' + type + '" section.');
  return JSON.parse(match[1]);
}

function unpackEntry(entry) {
  const bytes = Buffer.from(entry.data, 'base64');
  return entry.compressed ? zlib.gunzipSync(bytes) : bytes;
}

function slugify(title) {
  return title.replace(/^[0-9]+b?\.\s*/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function screenTitles(template) {
  const titles = {};
  const pattern = /<iframe src="about:blank#([0-9a-f-]+)" title="([^"]+)"/g;
  let match;
  while ((match = pattern.exec(template)) !== null) titles[match[1]] = match[2];
  return titles;
}

function main() {
  const html = fs.readFileSync(BOARD, 'utf8');
  const manifest = readBundleScript(html, 'manifest');
  const order = readBundleScript(html, 'page_order');
  const titles = screenTitles(readBundleScript(html, 'template'));
  order.forEach(function (id, index) {
    const title = titles[id] || 'screen ' + (index + 1);
    const file = String(index + 1).padStart(2, '0') + '-' + slugify(title) + '.html';
    fs.writeFileSync(path.join(MOCKUP_DIR, file), unpackEntry(manifest[id]));
    console.log('Wrote docs/mockups/' + file + '  (' + title + ')');
  });
}

main();
