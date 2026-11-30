// Records real play for the replay tests (tests/play-replay.test.mjs):
// plays each mission in a browser under ?record, working the controls a
// player uses (the helm keys, every station, the periscope, sonar pings,
// photographs, the drone, a contact and a torpedo, the deck gun and a
// noisemaker, the time rates and pausing), then resumes each scenario save
// (tests/saves) and gives the order its moment is for. Each recording is then replayed
// in the same browser, through the Elm simulation, which shows the
// recording missed nothing the page put in, and through the Elm worker;
// the worker must reach the page's oracle. Node's oracle is added, and the
// recording written, gzipped, to OUTDIR/<mission>.json.gz. Exits nonzero
// if the console was not quiet or a replay parted from the page.
//   nix develop -c node --experimental-transform-types --no-warnings scripts/record-play.mjs CDP_URL SITE_URL OUTDIR [MISSIONS]
// See scripts/cdp.mjs for starting the browser and serving the site.
import {gzipSync} from 'node:zlib';
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {openPage, beginPatrol, pause, heardSince} from './cdp.mjs';
import * as sim from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport, strict} from '../tests/elm-simulation-harness.mjs';
sim.useElmSimulation(await elmSimulation(transport(), strict));
import {addOracle, exactJson, fromExactJson} from '../src/play-recording.js';

const [cdp, site, out, only = ''] = process.argv.slice(2);
if (!cdp || !site || !out) { console.error('usage: node scripts/record-play.mjs CDP_URL SITE_URL OUTDIR [MISSIONS]'); process.exit(2); }
const url = site + '?record', page = await openPage(cdp), checker = await openPage(cdp);
// The replays run on a page of the site that is not the game.
await checker.load(site + 'build-provenance.json');
mkdirSync(out, {recursive: true});
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
// The page pauses a patrol when it loses focus; a headless page must keep it.
await page.send('Emulation.setFocusEmulationEnabled', {enabled: true});
await page.load(url);
await page.until('document.querySelectorAll("[data-mission]").length > 0');
const missions = (await page.evaluate('[...document.querySelectorAll("[data-mission]")].map(b => b.dataset.mission)')).filter(m => !only || only.split(',').includes(m));
const scenarios = readdirSync(new URL('../tests/saves/', import.meta.url)).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')).filter(s => !only || only.split(',').includes(s));

// Presses a key by its code, holding it `ms` milliseconds, as a player would.
const press = async (code, ms = 60) => {
  const letter = /^Key([A-Z])$/.exec(code)?.[1], digit = /^Digit([0-9])$/.exec(code)?.[1];
  const key = letter ? letter.toLowerCase() : digit ?? (code === 'Space' ? ' ' : code);
  const windowsVirtualKeyCode = letter ? letter.charCodeAt(0) : digit ? digit.charCodeAt(0) : code === 'Space' ? 32 : code === 'Escape' ? 27 : 0;
  await page.send('Input.dispatchKeyEvent', {type: 'rawKeyDown', code, key, windowsVirtualKeyCode});
  await pause(ms);
  await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code, key, windowsVirtualKeyCode});
  await pause(150);
};
// Clicks a control if the page shows it enabled; a mission without it skips it.
const click = selector => page.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b || b.disabled) return false; b.click(); return true; })()`);
const rate = async (r, seconds) => { await click(`.time-controls [data-time="${r}"]`); await pause(seconds * 1000); };
// Waits up to `seconds` for a control to be shown enabled, then clicks it.
const clickWhenReady = async (selector, seconds) => {
  const ready = `(() => { const b = document.querySelector(${JSON.stringify(selector)}); return !!b && !b.disabled && !b.closest('.hidden,[hidden],dialog:not([open])'); })()`;
  try { await page.until(ready, seconds * 1000); } catch { return false; }
  return click(selector);
};
// Clicks the middle of an element with the mouse, as a player taps the chart.
const tap = async selector => {
  const at = await page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r && r.width ? {x: r.x + r.width / 2, y: r.y + r.height / 2} : null; })()`);
  if (!at) return false;
  for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', {type, x: at.x, y: at.y, button: 'left', clickCount: 1});
  return true;
};
// Whether the deck gun can be manned: the boat is surfaced.
const surfaced = () => page.evaluate(`!!document.querySelector('#open-gun') && !document.querySelector('#open-gun').disabled`);

// Replays a recording in the browser, through a fresh Elm worker: where each first parts from the page's oracle, or null.
const replayInBrowser = text => checker.evaluate(`(async () => {
  const sim = await import('/simulation.js'), rec = await import('/play-recording.js'), {elmSimulation, workerTransport} = await import('/elm-simulation.js');
  const recording = rec.fromExactJson(${JSON.stringify(text)});
  const worker = new Worker('/sim-worker.js');
  sim.useElmSimulation(await elmSimulation(workerTransport(worker)));
  try { return {elm: await rec.checkReplay(recording, sim)}; } finally { sim.useElmSimulation(null); worker.terminate(); }
})()`);

let noisy = false, parted = false;
for (const mission of missions) {
  const from = page.heard.length;
  // A tab behind another gets few animation frames.
  await page.send('Page.bringToFront');
  await beginPatrol(page, url, mission);
  await pause(1000);
  // A photograph through the raised periscope, and the deck gun while
  // a boat that starts surfaced still is.
  await press('Digit1'); await press('KeyF'); await pause(600);
  if (await surfaced()) {
    await press('Digit6'); await pause(400);
    if (await click('#contacts .contact-row')) await clickWhenReady('#aim-gun', 2);
    await press('KeyJ', 700); await pause(600); await click('#decoy');
  }
  // Orbital reconnaissance: a box placed on the chart, then requested.
  if (await click('#show-recon-chart')) { await pause(500); await tap('#tactical'); await clickWhenReady('#request-recon', 3); }
  // The helm and the stations.
  await press('Digit1'); await press('KeyA', 1200); await press('KeyW', 800); await press('KeyC', 400);
  await press('Digit2'); await press('KeyG'); await pause(1500);
  await press('Digit3'); await click('#plot-home'); await pause(800); await click('#clear-route');
  await press('Digit1'); await press('KeyP'); await pause(600); await press('KeyP');
  await press('KeyD', 1000); await press('KeyR'); await pause(800); await press('KeyR');
  await press('Digit5'); await pause(800); await press('Digit7'); await pause(500);
  // The drone: slow to its launch speed, launch, photograph, recall.
  await press('Digit4'); await press('KeyS', 2500); await click('.time-controls [data-time="5"]');
  if (await clickWhenReady('#deploy-drone', 20)) {
    await click('.time-controls [data-time="1"]'); await pause(2500);
    await clickWhenReady('#drone-photo', 4); await pause(500); await click('#recall-drone');
  }
  // Under way again after the drone's slow launch.
  await click('.time-controls [data-time="1"]'); await press('Digit1'); await press('KeyW', 2500);
  // Time passing, then a contact and a torpedo if one is heard.
  await rate(5, 4); await rate(20, 10);
  await press('Escape'); await pause(800); await press('Escape');
  if (await click('#contacts .contact-row')) { await pause(400); await click('#fire'); }
  await rate(20, 8); await rate(1, 2);
  await finish(mission, from);
}

// Each scenario save (tests/saves) resumed in the page, and the order its
// moment is for given: a rescue begun on station, a patrol ended early at
// the pickup. Playing up to those moments takes minutes and is chancy.
for (const name of scenarios) {
  const from = page.heard.length, saved = readFileSync(new URL(`../tests/saves/${name}.json`, import.meta.url), 'utf8').trim();
  await page.send('Page.bringToFront');
  // Leave the game first: it saves its own patrol as it goes.
  await page.load('about:blank');
  await checker.evaluate(`localStorage.clear(); localStorage.setItem('quiet-depths-v1', ${JSON.stringify(saved)})`);
  await page.load(url);
  await page.until(`document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')`);
  await page.evaluate(`document.getElementById('resume').click()`);
  await page.until(`!document.getElementById('briefing').open`, 10000);
  await pause(1500);
  if (name.endsWith('on-station')) { await clickWhenReady('#start-rescue', 10); await rate(5, 8); }
  if (name.endsWith('at-pickup')) { await clickWhenReady('#end-mission-confirm', 20); await pause(2000); }
  await rate(1, 2);
  await finish(name, from);
}
await page.close();
await checker.close();
process.exit(noisy || parted ? 1 : 0);

// Takes the page's recording, replays it in the browser, adds Node's oracle
// and writes it, gzipped, to OUTDIR/<name>.json.gz.
async function finish(name, from) {
  const text = await page.evaluate('quietDepthsRecording.text()');
  const summary = await page.evaluate(`(() => { const r = quietDepthsRecording.recording(), c = r.calls;
    return {calls: c.length, steps: c.filter(x => x.call === 'step').length, actions: [...new Set(c.filter(x => x.call !== 'step').map(x => x.call))].join(' '),
      digests: Object.keys(Object.values(r.oracles)[0].digests).length, status: JSON.parse(localStorage.getItem('quiet-depths-v1') ?? '{}').status}; })()`);
  const replayed = await replayInBrowser(text), recording = fromExactJson(text), [recorded] = Object.values(recording.oracles);
  const node = await addOracle(recording, sim, 'Node ' + process.versions.node), strange = Object.keys(node.threw).filter(i => !(i in recorded.threw));
  const gz = gzipSync(exactJson(recording), {level: 9});
  writeFileSync(`${out}/${name}.json.gz`, gz);
  noisy ||= page.heard.length > from;
  parted ||= replayed.elm !== null || strange.length > 0;
  console.log(name.padEnd(26), JSON.stringify(summary), `| gzipped ${(gz.length / 1024).toFixed(0)} KB | replayed in the browser:`, JSON.stringify(replayed),
    strange.length ? `| THREW IN NODE at ${strange.join(', ')}: ${node.threw[strange[0]]}` : '', '| console:', heardSince(page.heard, from));
}
