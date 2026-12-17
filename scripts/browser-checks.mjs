// Runs the browser checks against a built site in private Chromium profiles.
// Each check gets its own origin. Wait for every profile, print a failing
// check's full log and shut down all browsers. The site
// build runs it after installing (flake.nix), so ./test and CI run every
// check against the exact site they built.
//   node scripts/browser-checks.mjs SITE_DIR [CHECK...]
// CHROMIUM names the browser (default: chromium on PATH); BROWSER_CHECK_LOGS
// names where the runs' logs go (default: logs/browser-checks/).
import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync} from 'node:fs';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {browserChecks, browserGroups, slowestWaits} from './browser-check-list.mjs';
import {createPreviewServer} from './preview-server.mjs';

// Every browser check, found by name; each takes CDP_URL SITE_URL and its own arguments.
const CHECKS = browserChecks();
const LIMIT_MS = 15 * 60 * 1000;
const here = fileURLToPath(new URL('.', import.meta.url));
const [site, ...wanted] = process.argv.slice(2);
if (!site || !existsSync(join(site, 'index.html'))) { console.error('usage: node scripts/browser-checks.mjs SITE_DIR [CHECK...]'); process.exit(2); }
const unknown = wanted.filter(c => !CHECKS.some(k => k.script === c));
if (unknown.length) { console.error('no such browser check: ' + unknown.join(', ')); process.exit(2); }
const checks = wanted.length ? CHECKS.filter(k => wanted.includes(k.script)) : CHECKS;
const logs = resolve(process.env.BROWSER_CHECK_LOGS ?? join(here, '../logs/browser-checks'));
mkdirSync(logs, {recursive: true});
const work = mkdtempSync(join(tmpdir(), 'quiet-depths-browser-'));
const pause = ms => new Promise(r => setTimeout(r, ms));
// Waits until `ready` gives a value, or fails naming `what`.
const until = async (ready, what, ms = 60000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await pause(100)) { const v = await ready().catch(() => null); if (v) return v; }
  throw new Error('timed out waiting for ' + what);
};

const children = [];
const start = (what, command, args, options) => {
  const child = spawn(command, args, {detached: true, ...options});
  children.push({what, child});
  return child;
};
// Stops the browser's process group, waits for it to exit
// (killing what lingers past 10 s), then removes the run's own temporary browser profile,
// which would otherwise fill a RAM-backed temp directory run by run.
const running = () => children.filter(({child}) => child.exitCode === null && child.signalCode === null);
const stopAll = () => {
  for (const {what, child} of running()) {
    console.error(`stopping ${what} (pid ${child.pid})`);
    try { process.kill(-child.pid, 'SIGTERM'); } catch {}
  }
};
const finish = async code => {
  stopAll();
  for (const t0 = Date.now(); running().length && Date.now() - t0 < 10000;) await pause(100);
  for (const {what, child} of running()) { console.error(`killing ${what} (pid ${child.pid})`); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
  await pause(200);
  rmSync(work, {recursive: true, force: true});
  process.exit(code);
};
// If the run ends any other way, the processes are still stopped and the profile removed if it can be.
process.on('exit', () => { stopAll(); try { rmSync(work, {recursive: true, force: true}); } catch {} });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(130));

async function runGroup(group, index) {
  const profile = join(work, 'profile-' + index), browserLog = join(logs, `chromium-${index}-${new Date().toISOString().replace(/[:.]/g, '-')}.log`);
  const out = openSync(browserLog, 'a');
  start('Chromium', process.env.CHROMIUM ?? 'chromium', [
    // Clearing an origin can otherwise wait on the desktop keyring in a
    // headless session. This profile is private, disposable and has no logins.
    '--password-store=basic',
    '--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--disable-dev-shm-usage', '--mute-audio', '--noerrdialogs', '--ozone-platform=headless',
    '--ozone-override-screen-size=800,600', 'about:blank',
  ], {stdio: ['ignore', out, out]});
  const port = await until(() => Promise.resolve(existsSync(join(profile, 'DevToolsActivePort')) && readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]), 'Chromium\'s DevTools port');
  const cdp = `http://127.0.0.1:${port}`;
  await until(() => fetch(cdp + '/json/version').then(r => r.ok), 'Chromium\'s DevTools');
  console.log(`browser checks: ${(await (await fetch(cdp + '/json/version')).json()).Browser}`);

  const failed = [];
  for (const {script: check, args} of group) {
    // Keep the port reserved until the runner exits. A late write or service
    // worker from the previous check then belongs to a different browser origin.
    const server = createPreviewServer(site, '/quiet_depths/').listen(0, '127.0.0.1');
    await once(server, 'listening');
    const siteUrl = `http://127.0.0.1:${server.address().port}/`;
    const log = join(logs, `${check.replace(/\.mjs$/, '')}-${index}-${new Date().toISOString().replace(/[:.]/g, '-')}.log`);
    if (check === 'browser-check.mjs') console.log('Playing missions:', args.at(-1));
    const t0 = Date.now();
    const child = spawn(process.execPath, [join(here, check), cdp, siteUrl, ...args], {env: {...process.env, BROWSER_CHECK_LOG: log, BROWSER_CHECK_SITE: resolve(site)}, stdio: ['ignore', 'ignore', 'inherit']});
    const timer = setTimeout(() => { console.error(`${check}: over ${LIMIT_MS / 60000} minutes, stopping it`); child.kill('SIGKILL'); }, LIMIT_MS);
    const code = await new Promise(ok => child.on('exit', (c, s) => ok(c ?? s)));
    clearTimeout(timer);
    const seconds = ((Date.now() - t0) / 1000).toFixed(0);
    if (code === 0) {
      const waits = existsSync(log) ? slowestWaits(readFileSync(log, 'utf8')) : [];
      console.log(`${check}: passed in ${seconds} s` + (waits.length ? '; longest waits: ' + waits.map(w => `${w.seconds.toFixed(1)} s before "${w.before}"`).join(', ') : ''));
      continue;
    }
    failed.push(check);
    console.error(`${check}: FAILED (${code}) after ${seconds} s; its log:\n` + (existsSync(log) ? readFileSync(log, 'utf8') : '(no log)'));
  }
  if (failed.length) console.error('Chromium\'s own output:\n' + readFileSync(browserLog, 'utf8').split('\n').slice(-40).join('\n'));
  return failed;
}

const missions = checks.some(c => c.script === 'browser-check.mjs')
  ? (await import(pathToFileURL(resolve(site, 'mission-catalog.js')))).missions.map(m => m.id)
  : [];
const groups = browserGroups(checks, missions, Number(process.env.NIX_BUILD_CORES));
const results = await Promise.allSettled(groups.map(runGroup));
for (const result of results) if (result.status === 'rejected') console.error(result.reason);
await finish(results.every(result => result.status === 'fulfilled' && !result.value.length) ? 0 : 1);
