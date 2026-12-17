// Drives a real Chrome or Edge, headless, with index.html opened straight from
// disk (file://), the way the office manager opens it. It runs a list of steps
// (open, drop a file, click, type, screenshot) and prints what the page shows,
// plus any error the page wrote to its console.
//
//   node tools/browse.js steps.json [--browser chrome|edge] [--port 9301] [--out shots]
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
  const args = { browser: 'chrome', port: 9301, out: 'shots', width: 1280, height: 900 };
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
    default: throw new Error('Unknown step: ' + JSON.stringify(step));
  }
}

async function main() {
  const args = readArgs(process.argv.slice(2));
  const steps = JSON.parse(fs.readFileSync(args.steps, 'utf8'));
  if (await portInUse(args.port)) throw new Error('Another browser is still running on port ' + args.port + '. Close it, or use another --port.');
  const profile = args.profile ? path.resolve(args.profile) : fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-browse-'));
  const browser = spawn(findBrowser(args.browser), ['--headless=new', '--remote-debugging-port=' + args.port, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--window-size=' + args.width + ',' + args.height, 'about:blank'], { stdio: 'ignore' });
  const problems = [];
  const log = (line) => console.log(line);
  let cdp;
  try {
    cdp = connect(await waitForBrowser(args.port), (method, params) => {
      if (method === 'Runtime.exceptionThrown') problems.push('page error: ' + (params.exceptionDetails.exception || {}).description);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') problems.push('console error: ' + params.args.map(a => a.value || a.description).join(' '));
      if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push('browser: ' + params.entry.text + (params.entry.url ? ' (' + params.entry.url + ')' : ''));
    });
    await cdp.ready;
    await Promise.all(['Page.enable', 'Runtime.enable', 'DOM.enable', 'Log.enable'].map(m => cdp.send(m)));
    // Downloads go into the --out folder, never the person's own Downloads.
    const downloads = path.resolve(args.out, 'downloads');
    fs.mkdirSync(downloads, { recursive: true });
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: Number(args.width), height: Number(args.height), deviceScaleFactor: 1, mobile: false });
    for (const step of steps) {
      log('> ' + JSON.stringify(step));
      await runStep(cdp, step, args, log);
    }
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
