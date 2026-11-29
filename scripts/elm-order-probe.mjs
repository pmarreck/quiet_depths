// Probes how promptly orders from the Elm views reach the page. An order sent
// through an Elm port is handled at once only when that view's port manager
// is idle: after any update of the view, each of its port managers sleeps
// until the next zero-delay timer, and an order sent meanwhile waits for it
// (elm/core's _Platform_setupOutgoingPort returns _Process_sleep(0)). Found
// through a flake of browser-settings-check.mjs (2026-11-29); see
// docs/plan_context/simulation-to-elm.md, "A held order".
//
// Each load starts the game with clear storage, opens settings, and rebinds
// Photograph to Y from the keyboard (which updates the view), then:
//   MODE=invert (default): turns the ROV pitch inversion on, reads at once
//     whether the page stored it, measures how long it took if not (and how
//     late a zero-delay timer ran meanwhile), reloads, and reads it again.
//   MODE=choose: chooses a shortcut and presses Z at once, as a hurried check
//     would, and reports whether the page took Z for it.
//   node scripts/elm-order-probe.mjs CDP_URL SITE_URL [LOADS]
import {openPage} from './cdp.mjs';

const [cdp, url, loads = '100'] = process.argv.slice(2);
const mode = process.env.MODE ?? 'invert', key = 'quiet-depths-invert-rov-pitch';
const page = await openPage(cdp);
const press = async (code, k, vk) => {
  await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk});
  await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk});
};
const status = () => page.evaluate(`document.getElementById('shortcut-status').textContent`);
const tally = {atOnce: 0, held: 0, kept: 0, lost: 0};
for (let i = 1; i <= Number(loads); i++) {
  await page.clear(url);
  await page.load(url);
  await page.until(`document.getElementById('briefing').open`);
  await page.evaluate(`document.getElementById('briefing-settings').click()`);
  await page.until(`!!document.querySelector('#shortcut-list [data-shortcut]') && document.getElementById('settings-dialog').open`);
  await page.evaluate(`document.querySelector('[data-shortcut="KeyF"]').click()`);
  await page.until(`document.getElementById('shortcut-status').textContent === 'Press a key for Photograph.'`);
  await press('KeyY', 'y', 89);
  await page.until(`document.getElementById('shortcut-status').textContent === 'Photograph set to Y.'`);
  if (mode === 'choose') {
    await page.evaluate(`document.querySelector('[data-shortcut="KeyP"]').click()`);
    await press('KeyZ', 'z', 90);
    const said = await page.evaluate(`new Promise(done => setTimeout(() => done(document.getElementById('shortcut-status').textContent), 300))`);
    const took = said === 'Raise or lower periscope set to Z.';
    tally[took ? 'atOnce' : 'held']++;
    if (!took) console.log(JSON.stringify({load: i, said}));
    continue;
  }
  const atOnce = await page.evaluate(`(() => { document.getElementById('invert-rov-pitch').click(); return localStorage.getItem('${key}'); })()`);
  const waited = atOnce === 'true' ? null : await page.evaluate(`new Promise(done => {
    const t0 = performance.now(); let timerLate = null;
    setTimeout(() => { timerLate = Math.round(performance.now() - t0); }, 0);
    const poll = () => localStorage.getItem('${key}') === 'true' ? done({ms: Math.round(performance.now() - t0), timerLate})
      : performance.now() - t0 > 3000 ? done({ms: 'over 3000', timerLate}) : setTimeout(poll, 1);
    poll();
  })`);
  tally[atOnce === 'true' ? 'atOnce' : 'held']++;
  await page.load(url);
  const after = await page.evaluate(`localStorage.getItem('${key}')`);
  tally[after === 'true' ? 'kept' : 'lost']++;
  if (atOnce !== 'true' || after !== 'true') console.log(JSON.stringify({load: i, atOnce, waited, after}));
}
console.log('summary', mode, JSON.stringify(tally));
await page.close();
