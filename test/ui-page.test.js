'use strict';
// Checks on the page as a whole: it must open straight from the computer
// (no modules, nothing from the internet) and follow the PLAN section 6 search.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const UI = path.join(ROOT, 'ui');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const uiFiles = fs.readdirSync(UI).filter((f) => /\.(js|css)$/.test(f));

function read(file) { return fs.readFileSync(path.join(UI, file), 'utf8'); }

test('index.html loads no modules and nothing from the internet', () => {
  assert.doesNotMatch(indexHtml, /type\s*=\s*["']module["']/);
  assert.doesNotMatch(indexHtml, /(src|href)\s*=\s*["'](https?:)?\/\//);
});

test('every ui script in index.html exists, and every ui script is loaded', () => {
  const loaded = [...indexHtml.matchAll(/<script src="ui\/([^"]+)"/g)].map((m) => m[1]);
  for (const file of loaded) assert.ok(fs.existsSync(path.join(UI, file)), 'missing ui/' + file);
  for (const file of uiFiles.filter((f) => f.endsWith('.js'))) assert.ok(loaded.includes(file), 'not loaded: ui/' + file);
  assert.equal(loaded[loaded.length - 1], 'app.js', 'app.js must load last, after the views it uses');
});

test('ui files pass the PLAN section 6 search', () => {
  for (const file of uiFiles) {
    const text = read(file);
    assert.doesNotMatch(text, /^\s*(import|export)\s|\bexport\s+(default|function|const|var|let|class|\{)/m, file + ': import/export');
    assert.doesNotMatch(text, /type\s*=\s*["']module/, file + ': module');
    assert.doesNotMatch(text, /https?:/, file + ': http');
    assert.doesNotMatch(text, /getDate\(/, file + ': getDate(');
    assert.doesNotMatch(text, /toLowerCase\(/, file + ': toLowerCase(');
    assert.doesNotMatch(text, /catch\s*(\([^)]*\))?\s*\{\s*\}/, file + ': empty catch');
  }
});

test('ui scripts use nothing that Chrome blocks on a page opened from disk', () => {
  for (const file of uiFiles.filter((f) => f.endsWith('.js'))) {
    const text = read(file);
    assert.doesNotMatch(text, /\bfetch\(|new Worker\(|XMLHttpRequest|importScripts/, file);
  }
});

test('the font comes from the assets folder', () => {
  const css = read('styles.css');
  assert.match(css, /url\('\.\.\/assets\/fonts\/inter-latin-var\.woff2'\)/);
  assert.match(css, /font-weight: 400 700/);
});

test('ui files stay under about 400 lines', () => {
  for (const file of uiFiles) assert.ok(read(file).split('\n').length <= 420, file + ' is too long');
});
