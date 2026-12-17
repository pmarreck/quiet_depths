// A small DevTools protocol client over Node's own WebSocket for the
// browser scripts here: one page, its console warnings, errors and uncaught
// exceptions collected, and helpers to load the game and begin a patrol.
// scripts/browser-checks.mjs runs every check with a headless Chromium and
// a server of its own, as the site's build does. To run one by hand, start
// Chromium with --remote-debugging-port (headless is fine; WebGL needs
// --use-angle=swiftshader --enable-unsafe-swiftshader there) and serve a
// built site with scripts/serve.mjs.
//
// Every run keeps its own complete log in logs/browser-checks/ (ignored by
// git; the newest 200 are kept): all the script prints, every console
// message and exception from the page in full with its time, and the stack
// of a failure that ends the run. Each line is written as it happens, so a
// run that dies, or whose output a shell filtered, loses nothing.
// BROWSER_CHECK_LOG names the log file instead (scripts/browser-checks.mjs
// sets it, as the Nix build cannot write into the source).
import {appendFileSync, mkdirSync, readdirSync, renameSync} from 'node:fs';
import {basename, dirname} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';

const LOGS = fileURLToPath(new URL('../logs/browser-checks/', import.meta.url));
export const runLog = process.env.BROWSER_CHECK_LOG ?? `${LOGS}${basename(process.argv[1] ?? 'script', '.mjs')}-${new Date().toISOString().replace(/[:.]/g, '-')}.log`;
mkdirSync(dirname(runLog), {recursive: true});
const record = (tag, text) => appendFileSync(runLog, `${new Date().toISOString()} ${tag} ${text}\n`);
record('run', process.argv.slice(1).join(' '));
for (const level of ['log', 'error']) {
  const write = console[level].bind(console);
  console[level] = (...args) => { record(level, args.map(a => typeof a === 'string' ? a : String(a?.stack ?? JSON.stringify(a))).join(' ')); write(...args); };
}
process.on('uncaughtExceptionMonitor', error => record('failed', String(error?.stack ?? error)));
process.on('exit', code => { record('exit', String(code)); process.stderr.write(`full log: ${runLog}\n`); });
// In the project's own log directory, the oldest logs past the newest 200 go to the Trash, recoverably.
if (dirname(runLog) + '/' === LOGS) {
  const logs = readdirSync(LOGS).filter(f => f.endsWith('.log')).sort();
  if (logs.length > 200) {
    const trash = homedir() + '/.Trash';
    mkdirSync(trash, {recursive: true});
    for (const old of logs.slice(0, logs.length - 200)) renameSync(LOGS + old, `${trash}/quiet-depths-${old}`);
  }
}

export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Reads `read` until `check` accepts what it gives (check throws to refuse) and returns
// that; after `ms`, the check's own complaint fails the run. What follows an action shows
// when the page gets to it (the simulation answers from a worker, Elm draws on the next
// animation frame), so a check waits for its answer rather than for a fixed time, and a
// slow or busy machine delays a check without failing it.
export async function eventually(read, check, ms = 20000) {
  for (const t0 = Date.now(); ; await pause(100)) {
    const value = await read();
    try { check(value); return value; } catch (complaint) { if (Date.now() - t0 >= ms) throw complaint; }
  }
}

// The blank page setStorage opens: its icon is inline, so the browser fetches nothing more.
const STORAGE_PAGE = '<!doctype html><meta charset="utf-8"><title>storage</title><link rel="icon" href="data:,">';

// Opens a page in the browser at `cdp` (such as http://127.0.0.1:9222).
export async function openPage(cdp) {
  const target = await (await fetch(cdp + '/json/new?about:blank', {method: 'PUT'})).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let next = 0, loaded = null;
  const pending = new Map(), heard = [], listeners = [];
  ws.onmessage = event => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) {
      const {resolve, reject} = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      return;
    }
    for (const listener of listeners) listener(m);
    // The blank page setStorage opens on the site's origin, answered here rather than by the site.
    if (m.method === 'Fetch.requestPaused') {
      send('Fetch.fulfillRequest', {requestId: m.params.requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'text/html'}],
        body: Buffer.from(STORAGE_PAGE).toString('base64')});
      return;
    }
    // The page's console in full goes to the run's log; its warnings, errors and exceptions are also heard.
    const hear = (said, limit) => { record('page', said); heard.push(said.slice(0, limit)); };
    if (m.method === 'Runtime.consoleAPICalled') {
      const said = m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ');
      if (['error', 'warning', 'assert'].includes(m.params.type)) hear(said, 300); else record('page', said);
    }
    if (m.method === 'Inspector.targetCrashed') hear('crash: the page\'s renderer crashed', 300);
    if (m.method === 'Runtime.exceptionThrown') hear('exception: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text), 400);
    if (m.method === 'Log.entryAdded') {
      const said = 'log ' + m.params.entry.level + ': ' + m.params.entry.text + (m.params.entry.url ? ' (' + m.params.entry.url + ')' : '');
      if (['error', 'warning'].includes(m.params.entry.level)) hear(said, 300); else record('page', said);
    }
    if (m.method === 'Page.loadEventFired' && loaded) { loaded(); loaded = null; }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++next;
    pending.set(id, {resolve, reject});
    ws.send(JSON.stringify({id, method, params}));
  });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result.value;
  };
  // Waits until `expression` is true in the page.
  // Waits until `expression` is true; a timeout reports what the page showed instead.
  const until = async (expression, ms = 30000) => {
    let last = 'false';
    for (const t0 = Date.now(); Date.now() - t0 < ms; await pause(150)) {
      try { if (await evaluate(expression)) return; last = 'false'; } catch (error) { last = 'error: ' + error.message; }
    }
    // How many missions the picker shows tells whether the game's script finished starting.
    const seen = await evaluate(`JSON.stringify({href: location.href, ready: document.readyState, open: [...document.querySelectorAll('dialog[open]')].map(d => d.id), body: document.body?.className, missions: document.querySelectorAll('[data-mission]').length})`)
      .catch(error => 'the page could not answer: ' + error.message);
    throw new Error(`timed out waiting for ${expression}\n  last: ${last}\n  the page: ${seen}`);
  };
  const load = async url => {
    const done = new Promise(resolve => { loaded = resolve; });
    await send('Page.navigate', {url});
    await done;
  };
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Inspector.enable');
  return {
    send, evaluate, until, load, heard,
    // Calls `fn` with every DevTools event the page sends (enable its domain first).
    listen: fn => listeners.push(fn),
    // Starts from nothing: no service worker, caches or storage from earlier runs.
    clear: url => send('Storage.clearDataForOrigin', {origin: new URL(url).origin, storageTypes: 'all'}),
    // Waits for `n` animation frames: what the page sent its Elm views has been drawn.
    frames: (n = 2) => evaluate(`new Promise(done => { let left = ${n}; const next = () => --left > 0 ? requestAnimationFrame(next) : done(true); requestAnimationFrame(next); })`),
    // Replaces the site's local storage with `entries`, from a blank page on its origin that this
    // connection serves, so no page of the game runs (and saves over them) and none of the site's
    // other files is opened as a page (a JSON file has no icon, so the browser asks for
    // /favicon.ico, which the site does not have, and logs the 404).
    setStorage: async (site, entries) => {
      const blank = new URL('__browser-check-storage__.html', site).href;
      await send('Fetch.enable', {patterns: [{urlPattern: blank, requestStage: 'Request'}]});
      await load(blank);
      await evaluate(`localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(entries)})) localStorage.setItem(k, v);`);
      await send('Fetch.disable');
    },
    close: async () => { await fetch(cdp + '/json/close/' + target.id); ws.close(); },
  };
}

// Loads the game at `url` with no saved patrol and begins `mission` from the briefing.
export async function beginPatrol(page, url, mission) {
  await page.load(url);
  await page.evaluate('localStorage.clear()');
  await page.load(url);
  await page.until(`document.querySelector('[data-mission="${mission}"]') && document.getElementById('briefing').open`);
  await page.evaluate(`document.querySelector('[data-mission="${mission}"]').click()`);
  await page.until(`document.querySelector('[data-mission="${mission}"]').getAttribute('aria-pressed') === 'true'`);
  await page.evaluate(`document.getElementById('start').click()`);
  await page.until(`!document.getElementById('briefing').open`, 60000);
}

// Begins `mission` with clear storage and a fixed `seed`, typed into the briefing as a player
// would, so the patrol meets the same contacts every run. Copying the seed shows the page has
// it before Begin Mission (the check grants the clipboard so the copy cannot fall back).
export async function beginSeededPatrol(page, site, mission, seed, {holdClock = false} = {}) {
  await page.clear(site);
  await page.send('Browser.grantPermissions', {origin: new URL(site).origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']});
  await page.load(site);
  await page.until(`document.getElementById('briefing').open && document.querySelector('[data-mission="${mission}"]')`);
  await page.evaluate(`(() => { const e = document.getElementById('patrol-seed'); e.focus(); e.select(); })()`);
  await page.send('Input.insertText', {text: String(seed)});
  await page.evaluate(`document.getElementById('copy-seed').click()`);
  await page.until(`document.getElementById('seed-status').textContent === 'Copied seed ${seed}.'`);
  // Hold before Start. Waiting until the briefing closes can race the
  // first simulation step, even when the caller immediately takes a hold.
  if (holdClock) await page.evaluate('window.quietDepthsTestClock.hold()');
  await page.evaluate(`document.querySelector('[data-mission="${mission}"]').click()`);
  await page.until(`document.querySelector('[data-mission="${mission}"]').getAttribute('aria-pressed') === 'true'`);
  await page.evaluate(`document.getElementById('start').click()`);
  await page.until(`!document.getElementById('briefing').open`, 60000);
}

// The page's console since `from`, or that it stayed quiet.
export const heardSince = (heard, from = 0) => heard.length > from ? '\n    ' + [...new Set(heard.slice(from))].join('\n    ') : 'quiet';
