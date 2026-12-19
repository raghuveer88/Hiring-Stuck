// QA copy of tools/browse.js with extra steps (see EXTRA STEPS below).
// Drives a real Chrome or Edge, headless, with index.html opened straight from
// disk (file://), the way the office manager opens it. It runs a list of steps
// (open, drop a file, click, type, screenshot) and prints what the page shows,
// plus any error the page wrote to its console.
//
//   node qa/qa-browse.js steps.json [--browser chrome|edge] [--port 9701] [--out shots]
//                                   [--profile folder] [--width 1280] [--height 900]
//
// Each session uses its own --port, so several can run at once. --profile keeps
// the browser's saved data in that folder between runs (to test "saved for next
// time" across a real restart); without it a fresh empty profile is used.
// Steps (a JSON array), for example:
//   { "do": "open" }                                  open index.html
//   { "do": "file", "path": "samples/discovered-sample.csv" }   choose a file (#file-input)
//   { "do": "click", "text": "Show the emails" }      or "selector": "[data-action=save-fix]"
//   { "do": "type", "selector": "#fix-email-0", "value": "dana@example.com" }
//   { "do": "waitFor", "text": "Here's what" }        wait until the page shows this text
//   { "do": "drag", "from": "[data-stage=new]", "to": "[data-stage=offerOut]" }
//   { "do": "shot", "name": "check", "full": true }   screenshot into --out
//   { "do": "text", "selector": "main" }              print what the page shows
//   { "do": "eval", "js": "localStorage.length" }     print the value of some JavaScript
//   { "do": "viewport", "width": 360, "height": 800 }, { "do": "reload" }, { "do": "wait", "ms": 300 }
// Files the page downloads are saved in <out>/downloads.
//
// EXTRA STEPS (this QA copy only):
//   { "do": "realClick", "selector": "#sent-0" }      a real mouse click at the element's centre
//   { "do": "whatIsAt", "selector": "..." }           is that element the one on top, or is something covering it?
//   { "do": "key", "key": "Tab", "shift": true, "times": 3 }   Tab, Enter, Space, Escape, arrows, Backspace, Delete, Home, End
//   { "do": "tabWalk", "times": 20 }                  press Tab and print where focus lands each time
//   { "do": "focused" }                               print the element that has focus, and its focus ring
//   { "do": "insertText", "value": "..." }            type into whatever has focus, like pasting
//   { "do": "dropFile", "path": "...", "selector": ".dropzone" }   a real drag of a file onto the page
//   { "do": "files", "paths": ["a.csv", "b.csv"] }    choose several files at once
//   { "do": "interceptChooser", "path": "..." }       answer the next file chooser with this file
//   { "do": "clock", "at": "2026-12-21T08:30:00" }    fake "now" from the next page load; then { "do": "jumpClock", "at": "..." }
//   { "do": "timezone", "id": "America/New_York" }, { "do": "locale", "id": "en-GB" }
//   { "do": "blockStorage" }, { "do": "fullStorage" } from the next page load: saving is refused, or the storage is full
//   { "do": "storage" }                               print everything the page has saved in the browser
//   { "do": "spy" } then { "do": "spyLog" }           record clipboard writes, opened emails (mailto), print and downloads
//   { "do": "grantClipboard" }                        let the page use the clipboard
//   { "do": "dialogs", "accept": false }              answer the next "Leave site?" or other dialog
//   { "do": "newTab" }, { "do": "targets" }, { "do": "switchTo", "index": 0 }   a second tab, and moving between tabs
//   { "do": "openUrl", "url": "index.html", "query": "?x" }, { "do": "openQuery", "query": "?x" }
//   { "do": "pdf", "name": "report" }                 print the page to a PDF in --out
//   { "do": "media", "media": "print" }, { "do": "cpu", "rate": 4 }   print styles; a slow computer
//   { "do": "timed", "text": "Here's what", "timeout": 60000 }   how long until the page shows this text
//   { "do": "initScript", "js": "..." }               run JavaScript before the page's own, on every load
//   { "do": "focusEmulation" }, { "do": "netLog" }    keep focus while headless; list any network request
// A developer tool only: it talks to the browser on 127.0.0.1. The page itself never uses the network.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const BROWSERS = {
  chrome: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'],
  edge: ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/microsoft-edge']
};

function readArgs(argv) {
  const args = { browser: 'chrome', port: 9701, out: 'shots', width: 1280, height: 900 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) args[a.slice(2)] = argv[++i];
    else args.steps = a;
  }
  if (!args.steps) throw new Error('Give a steps file: node tools/browse.js steps.json');
  return args;
}

function findBrowser(name) {
  const found = (BROWSERS[name] || []).find(p => fs.existsSync(p));
  if (!found) throw new Error('Could not find ' + name + '. Try --browser chrome or --browser edge.');
  return found;
}

const netLog = [];
const dialogPolicy = { accept: true, text: undefined };
const chooser = { path: null };
let currentCdp = null;
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// A browser left running on this port would answer instead of the new one, with its own
// saved data, so a run there would test the wrong thing.
async function portInUse(port) {
  try {
    await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(500) });
    return true;
  } catch (free) {
    return false;
  }
}

// Killing the process is not enough on Windows: Edge and Chrome keep helper processes
// running, still listening on the port. So the browser is asked to close itself, then
// the process tree is stopped, then the port is watched until it is free.
async function stopBrowser(browser, port) {
  try {
    const info = await (await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(1000) })).json();
    const root = connect(info.webSocketDebuggerUrl, () => {});
    await root.ready;
    root.send('Browser.close').catch(() => 'the browser closed before it answered, as expected');
    await sleep(300);
    root.close();
  } catch (alreadyGone) {
    console.log('(The browser could not be asked to close: ' + alreadyGone.message + '. Stopping it instead.)');
  }
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
  else browser.kill();
  for (let i = 0; i < 30 && await portInUse(port); i++) await sleep(100);
  if (await portInUse(port)) console.log('(A browser is still running on port ' + port + '. Close it before the next run.)');
}

async function waitForBrowser(port) {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (notYet) {
      if (i === 99) throw new Error('The browser did not start: ' + notYet.message);
    }
    await sleep(100);
  }
  throw new Error('The browser started but has no page.');
}

function connect(url, onEvent) {
  const socket = new WebSocket(url);
  const waiting = new Map();
  let id = 0;
  socket.addEventListener('message', (message) => {
    const data = JSON.parse(message.data);
    if (data.id && waiting.has(data.id)) {
      const { resolve, reject } = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) reject(new Error(data.error.message)); else resolve(data.result);
    } else if (data.method) onEvent(data.method, data.params);
  });
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve);
    socket.addEventListener('error', () => reject(new Error('Could not connect to the browser.')));
  });
  const send = (method, params) => new Promise((resolve, reject) => {
    id += 1;
    waiting.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params: params || {} }));
  });
  return { ready, send, close: () => socket.close() };
}

// Page-side helpers, sent once per evaluation.
const HELPERS = `
  function find(step) {
    if (step.selector) return document.querySelector(step.selector);
    const want = step.text.trim();
    const all = Array.from(document.querySelectorAll('button, a, summary, label, [data-action], [role=button]'));
    return all.find(el => el.innerText.trim() === want) || all.find(el => el.innerText.includes(want)) || null;
  }`;

async function evaluate(cdp, js) {
  const out = await cdp.send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
  if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception ? out.exceptionDetails.exception.description : out.exceptionDetails.text);
  return out.result.value;
}

async function inPage(cdp, step, body) {
  return evaluate(cdp, '(() => {' + HELPERS + ' const step = ' + JSON.stringify(step) + '; ' + body + ' })()');
}

async function runStep(cdp, step, args, log) {
  const pageUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  switch (step.do) {
    case 'open': await cdp.send('Page.navigate', { url: pageUrl }); await sleep(400); return;
    case 'reload': await cdp.send('Page.reload'); await sleep(400); return;
    case 'wait': await sleep(step.ms || 300); return;
    case 'viewport':
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: step.width, height: step.height, deviceScaleFactor: 1, mobile: false });
      return;
    case 'file': {
      const doc = await cdp.send('DOM.getDocument', { depth: 0 });
      const input = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: step.selector || '#file-input' });
      if (!input.nodeId) throw new Error('No file input on the page');
      await cdp.send('DOM.setFileInputFiles', { nodeId: input.nodeId, files: [path.resolve(ROOT, step.path)] });
      await sleep(step.ms || 600);
      return;
    }
    case 'click': {
      const ok = await inPage(cdp, step, 'const el = find(step); if (!el) return false; el.click(); return true;');
      if (!ok) throw new Error('Nothing to click: ' + (step.selector || step.text));
      await sleep(step.ms || 250);
      return;
    }
    case 'type': {
      const ok = await inPage(cdp, step, `const el = find(step); if (!el) return false; el.focus();
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, step.value);
        el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
      if (!ok) throw new Error('Nothing to type into: ' + step.selector);
      await sleep(step.ms || 150);
      return;
    }
    case 'drag': {
      const ok = await inPage(cdp, step, `const from = document.querySelector(step.from), to = document.querySelector(step.to);
        if (!from || !to) return false; const data = new DataTransfer();
        const fire = (el, type) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
        fire(from, 'dragstart'); fire(to, 'dragenter'); fire(to, 'dragover'); fire(to, 'drop'); fire(from, 'dragend'); return true;`);
      if (!ok) throw new Error('Could not drag ' + step.from + ' to ' + step.to);
      await sleep(step.ms || 250);
      return;
    }
    case 'waitFor': {
      for (let i = 0; i < (step.timeout || 8000) / 100; i++) {
        if (await inPage(cdp, step, 'return document.body.innerText.includes(step.text);')) return;
        await sleep(100);
      }
      throw new Error('The page never showed: ' + step.text);
    }
    case 'shot': {
      const metrics = await cdp.send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize || metrics.contentSize;
      const params = { format: 'png' };
      if (step.full) Object.assign(params, { captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
      const shot = await cdp.send('Page.captureScreenshot', params);
      fs.mkdirSync(path.resolve(args.out), { recursive: true });
      const file = path.resolve(args.out, (step.name || 'shot') + '.png');
      fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
      log('saved ' + file);
      return;
    }
    case 'text': log((await inPage(cdp, step, 'const el = find(step); return el ? el.innerText : "(nothing matches " + (step.selector || step.text) + ")";')).slice(0, step.max || 3000)); return;
    case 'eval': log(JSON.stringify(await evaluate(cdp, step.js))); return;

    case 'openUrl': await cdp.send('Page.navigate', { url: step.url.startsWith('file:') || step.url.startsWith('about:') ? step.url : 'file:///' + path.resolve(ROOT, step.url).replace(/\\/g, '/') + (step.query || '') }); await sleep(step.ms || 400); return;
    case 'openQuery': await cdp.send('Page.navigate', { url: pageUrl + (step.query || '') }); await sleep(400); return;
    case 'timezone': await cdp.send('Emulation.setTimezoneOverride', { timezoneId: step.id }); return;
    case 'locale': await cdp.send('Emulation.setLocaleOverride', { locale: step.id }); return;
    case 'clock': {
      // Fakes "now" from the next page load on: the clock starts at step.at (an ISO time) and keeps ticking.
      const at = Date.parse(step.at);
      const src = `(() => { const realNow = Date.now(); window.__qaOffset = ${at} - realNow; const RealDate = Date; window.__qaRealDate = RealDate;
        class FakeDate extends RealDate { constructor(...a) { if (a.length === 0) super(RealDate.now() + window.__qaOffset); else super(...a); }
          static now() { return RealDate.now() + window.__qaOffset; } }
        FakeDate.UTC = RealDate.UTC; FakeDate.parse = RealDate.parse; window.Date = FakeDate; })();`;
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
      return;
    }
    case 'jumpClock': await evaluate(cdp, 'window.__qaOffset = ' + Date.parse(step.at) + ' - window.__qaRealDate.now(); 1'); return;
    case 'initScript': await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: step.js }); return;
    case 'blockStorage': {
      const src = `(() => { const err = () => { throw new DOMException('The user denied permission to access the database.', 'SecurityError'); };
        try { Object.defineProperty(window, 'localStorage', { get: err, configurable: true }); Object.defineProperty(window, 'sessionStorage', { get: err, configurable: true }); } catch (e) { console.log('qa: could not block storage ' + e); } })();`;
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
      return;
    }
    case 'fullStorage': {
      const src = `(() => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }; })();`;
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
      return;
    }
    case 'spy': {
      // Records clipboard writes, window.open and mailto/location changes in window.__qa.
      const src = `(() => { window.__qa = { clip: [], opened: [], printed: 0, anchors: [] };
        try { const c = navigator.clipboard; if (c) { const w = c.writeText && c.writeText.bind(c); c.writeText = (t) => { window.__qa.clip.push(String(t)); return Promise.resolve(); };
          const w2 = c.write && c.write.bind(c); c.write = async (items) => { for (const it of items) { for (const type of it.types) { const b = await it.getType(type); window.__qa.clip.push(type + ': ' + await b.text()); } } }; } } catch (e) { console.log('qa spy clip ' + e); }
        const ex = document.execCommand.bind(document); document.execCommand = (cmd, ...r) => { if (cmd === 'copy') { const sel = String(window.getSelection()); window.__qa.clip.push('execCommand: ' + sel); } return ex(cmd, ...r); };
        document.addEventListener('copy', (e) => { setTimeout(() => {}, 0); }, true);
        const op = window.open; window.open = (u, ...r) => { window.__qa.opened.push(String(u)); return null; };
        window.print = () => { window.__qa.printed++; };
        document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a'); if (a) { window.__qa.anchors.push((a.getAttribute('download') ? 'download=' + a.getAttribute('download') + ' ' : '') + a.href.slice(0, 4000)); if (a.href.startsWith('mailto:')) e.preventDefault(); } }, true);
        const origClick = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__qa.anchors.push((this.getAttribute('download') ? 'download=' + this.getAttribute('download') + ' ' : '') + String(this.href).slice(0, 4000)); if (String(this.href).startsWith('mailto:')) return; return origClick.call(this); };
      })();`;
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
      return;
    }
    case 'key': {
      // Presses a key on whatever has focus: Tab, Enter, Space, Escape, ArrowDown, etc. step.shift for Shift.
      const KEYS = { Tab: [9, 'Tab'], Enter: [13, 'Enter', '\r'], Space: [32, 'Space', ' '], Escape: [27, 'Escape'], ArrowDown: [40, 'ArrowDown'], ArrowUp: [38, 'ArrowUp'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'], Backspace: [8, 'Backspace'], Delete: [46, 'Delete'], Home: [36, 'Home'], End: [35, 'End'] };
      const [code, codeName, text] = KEYS[step.key] || [0, step.key, step.key];
      const times = step.times || 1;
      for (let i = 0; i < times; i++) {
        const base = { windowsVirtualKeyCode: code, key: step.key === 'Space' ? ' ' : step.key, code: codeName, modifiers: (step.shift ? 8 : 0) | (step.ctrl ? 2 : 0) };
        await cdp.send('Input.dispatchKeyEvent', Object.assign({ type: text ? 'keyDown' : 'rawKeyDown', text: text || undefined }, base));
        await cdp.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
        await sleep(step.ms || 60);
      }
      return;
    }
    case 'insertText': await cdp.send('Input.insertText', { text: step.value }); await sleep(100); return;
    case 'focused': log(JSON.stringify(await evaluate(cdp, `(() => { const e = document.activeElement; if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        return { tag: e.tagName, id: e.id, action: e.getAttribute('data-action'), text: (e.innerText || e.value || e.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').slice(0, 70), visible: r.width > 0 && r.height > 0, inView: r.top >= 0 && r.bottom <= innerHeight, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, shadow: cs.boxShadow }; })()`))); return;
    case 'realClick': {
      const box = await inPage(cdp, step, 'const el = find(step); if (!el) return null; el.scrollIntoView({block: "center"}); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };');
      if (!box) throw new Error('Nothing to click: ' + (step.selector || step.text));
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await sleep(step.ms || 300);
      return;
    }
    case 'whatIsAt': log(JSON.stringify(await inPage(cdp, step, 'const el = find(step); if (!el) return null; el.scrollIntoView({block: "center"}); const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { same: top === el || el.contains(top), top: top && (top.tagName + "." + top.className + " " + (top.innerText || "").slice(0, 50)) };'))); return;
    case 'dropFile': {
      // A real drag of files from the desktop onto the element at step.selector (default: the drop zone).
      const box = await inPage(cdp, Object.assign({ selector: '.dropzone' }, step), 'const el = find(step); if (!el) return null; el.scrollIntoView({block: "center"}); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };');
      if (!box) throw new Error('No drop target');
      const files = (step.paths || [step.path]).map(p => path.resolve(ROOT, p));
      const data = { items: [], files, dragOperationsMask: 1 };
      for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: box.x, y: box.y, data });
      await sleep(step.ms || 800);
      return;
    }
    case 'files': {
      const doc = await cdp.send('DOM.getDocument', { depth: 0 });
      const input = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: step.selector || '#file-input' });
      if (!input.nodeId) throw new Error('No file input on the page');
      await cdp.send('DOM.setFileInputFiles', { nodeId: input.nodeId, files: step.paths.map(p => path.resolve(ROOT, p)) });
      await sleep(step.ms || 800);
      return;
    }
    case 'pdf': {
      const out = await cdp.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
      fs.mkdirSync(path.resolve(args.out), { recursive: true });
      const file = path.resolve(args.out, (step.name || 'print') + '.pdf');
      fs.writeFileSync(file, Buffer.from(out.data, 'base64'));
      log('saved ' + file);
      return;
    }
    case 'media': await cdp.send('Emulation.setEmulatedMedia', { media: step.media || '' }); return;
    case 'cpu': await cdp.send('Emulation.setCPUThrottlingRate', { rate: step.rate || 1 }); return;
    case 'timed': {
      const t0 = Date.now();
      for (let i = 0; i < (step.timeout || 60000) / 100; i++) {
        if (await inPage(cdp, step, 'return document.body.innerText.includes(step.text);')) { log('timed: "' + step.text + '" after ' + (Date.now() - t0) + ' ms'); return; }
        await sleep(100);
      }
      throw new Error('timed: never showed ' + step.text);
    }
    case 'storage': log(JSON.stringify(await evaluate(cdp, 'JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])))'))); return;
    case 'spyLog': log(JSON.stringify(await evaluate(cdp, 'JSON.stringify(window.__qa || null)'))); return;
    case 'dialogs': dialogPolicy.accept = step.accept !== false; dialogPolicy.text = step.text; return;
    case 'targets': { const list = await (await fetch('http://127.0.0.1:' + args.port + '/json/list')).json(); log('targets: ' + JSON.stringify(list.filter(t => t.type === 'page').map(t => t.id + ' ' + t.url.slice(-40) + ' | ' + t.title))); return; }
    case 'switchTo': {
      // Moves the driver to another open tab whose url contains step.url (or the newest page).
      const list = await (await fetch('http://127.0.0.1:' + args.port + '/json/list')).json();
      const pages = list.filter(x => x.type === 'page'); const t = step.id ? pages.find(x => x.id === step.id) : (step.index !== undefined ? pages[step.index] : pages.find(x => step.url ? x.url.includes(step.url) : true));
      if (!t) throw new Error('No tab like ' + step.url);
      const next = connect(t.webSocketDebuggerUrl, () => {}); await next.ready;
      await Promise.all(['Page.enable', 'Runtime.enable', 'DOM.enable'].map(m => next.send(m)));
      Object.assign(cdp, { send: next.send, close: next.close });
      log('switched to ' + t.url.slice(0, 120)); return;
    }
    case 'newTab': {
      const created = await (await fetch('http://127.0.0.1:' + args.port + '/json/new?' + encodeURI(step.url ? step.url : pageUrl), { method: 'PUT' })).json();
      log('new tab ' + created.id); await sleep(600); return;
    }
    case 'interceptChooser': chooser.path = step.path; await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true }); return;
    case 'tabWalk': {
      // Presses Tab step.times times and logs where focus lands each time.
      for (let i = 0; i < (step.times || 10); i++) {
        const base = { windowsVirtualKeyCode: 9, key: 'Tab', code: 'Tab', modifiers: step.shift ? 8 : 0 };
        await cdp.send('Input.dispatchKeyEvent', Object.assign({ type: 'rawKeyDown' }, base));
        await cdp.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
        await sleep(60);
        log('  tab ' + (i + 1) + ': ' + JSON.stringify(await evaluate(cdp, `(() => { const e = document.activeElement; if (!e || e === document.body) return 'BODY'; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
          return e.tagName + (e.id ? '#' + e.id : '') + ' "' + (e.innerText || e.value || e.getAttribute('aria-label') || e.title || '').replace(/\\s+/g, ' ').slice(0, 50) + '"' + (r.width === 0 || r.height === 0 ? ' [INVISIBLE]' : '') + (cs.outlineStyle === 'none' && cs.boxShadow === 'none' ? ' [NO FOCUS RING]' : ''); })()`)));
      }
      return;
    }
    case 'focusEmulation': await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); return;
    case 'grantClipboard': {
      const info = await (await fetch('http://127.0.0.1:' + args.port + '/json/version')).json();
      const root = connect(info.webSocketDebuggerUrl, () => {}); await root.ready;
      try { await root.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }); log('clipboard permission granted'); }
      catch (e) { log('could not grant clipboard: ' + e.message); }
      root.close(); return;
    }
    case 'netLog': log('network requests so far: ' + JSON.stringify(netLog)); return;
    default: throw new Error('Unknown step: ' + JSON.stringify(step));
  }
}

async function main() {
  const args = readArgs(process.argv.slice(2));
  const steps = JSON.parse(fs.readFileSync(args.steps, 'utf8'));
  if (await portInUse(args.port)) throw new Error('Another browser is still running on port ' + args.port + '. Close it, or use another --port.');
  const profile = args.profile ? path.resolve(args.profile) : fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-browse-'));
  const browser = spawn(findBrowser(args.browser), ['--headless=new', '--remote-debugging-port=' + args.port, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check',
    ...(args.flags ? args.flags.split(' ') : []), '--window-size=' + args.width + ',' + args.height, 'about:blank'], { stdio: 'ignore' });
  const problems = [];
  const log = (line) => console.log(line);
  let cdp;
  try {
    cdp = connect(await waitForBrowser(args.port), (method, params) => {
      if (method === 'Network.requestWillBeSent' && !/^(file|data|blob|about|chrome|devtools):/.test(params.request.url)) netLog.push(params.request.method + ' ' + params.request.url);
      if (method === 'Page.javascriptDialogOpening') { console.log('DIALOG ' + params.type + ': ' + params.message); if (currentCdp) currentCdp.send('Page.handleJavaScriptDialog', { accept: dialogPolicy.accept, promptText: dialogPolicy.text }).catch(() => 'dialog already gone'); }
      if (method === 'Runtime.consoleAPICalled' && args.console) console.log('console.' + params.type + ': ' + params.args.map(a => a.value || a.description).join(' '));
      if (method === 'Page.fileChooserOpened') { console.log('FILE CHOOSER opened (' + params.mode + ')'); if (currentCdp && chooser.path) currentCdp.send('DOM.setFileInputFiles', { backendNodeId: params.backendNodeId, files: [path.resolve(ROOT, chooser.path)] }).catch(e => console.log('chooser: ' + e.message)); }
      if (method === 'Page.downloadWillBegin') console.log('DOWNLOAD begins: ' + params.suggestedFilename);
      if (method === 'Runtime.exceptionThrown') problems.push('page error: ' + (params.exceptionDetails.exception || {}).description);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') problems.push('console error: ' + params.args.map(a => a.value || a.description).join(' '));
      if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push('browser: ' + params.entry.text + (params.entry.url ? ' (' + params.entry.url + ')' : ''));
    });
    await cdp.ready;
    currentCdp = cdp;
    await Promise.all(['Page.enable', 'Runtime.enable', 'DOM.enable', 'Log.enable', 'Network.enable'].map(m => cdp.send(m)));
    // Downloads go into the --out folder, never the person's own Downloads.
    const downloads = path.resolve(args.out, 'downloads');
    fs.mkdirSync(downloads, { recursive: true });
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: Number(args.width), height: Number(args.height), deviceScaleFactor: 1, mobile: false });
    if (args.tz) await cdp.send('Emulation.setTimezoneOverride', { timezoneId: args.tz });
    for (const step of steps) {
      log('> ' + JSON.stringify(step).slice(0, 300));
      try { await runStep(cdp, step, args, log); }
      catch (e) { log('STEP FAILED: ' + e.message); if (!args.keepGoing) throw e; }
    }
    if (netLog.length) console.log('\nNETWORK REQUESTS (not file/data/blob): ' + JSON.stringify(netLog)); else console.log('\nNo network requests.');
  } finally {
    if (cdp) cdp.close();
    await stopBrowser(browser, args.port);
    if (!args.profile) removeProfile(profile);
  }
  if (problems.length) { console.log('\nThe page reported problems:\n' + problems.join('\n')); process.exitCode = 1; }
  else console.log('\nNo errors from the page.');
}

// Edge can hold a file in its profile for a moment after it closes. A folder left in the
// temp folder is harmless, so that is said, and the page's own result is still printed.
function removeProfile(folder) {
  try {
    fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (error) {
    console.log('(The browser\'s temporary folder could not be removed yet: ' + folder + '. ' + error.code + ')');
  }
}

main().catch((error) => { console.error('browse.js stopped: ' + error.message); process.exitCode = 2; });
