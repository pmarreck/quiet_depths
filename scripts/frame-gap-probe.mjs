// Measures the gaps between animation frames in the checks' browser, at the deck-gun step of
// the panels check, and whether each noisemaker's toast was ever drawn shown. Written to find
// why a toast of a few milliseconds was not drawn (2026-11-29).
//   node scripts/frame-gap-probe.mjs CDP_URL SITE_URL TOAST_MS
import {openPage, beginPatrol, eventually} from './cdp.mjs';
const [cdp, site, ms] = process.argv.slice(2);
const url = site + '?toast-ms=' + ms, page = await openPage(cdp);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await page.clear(url);
await beginPatrol(page, url, 'wolf-in-the-henhouse');
await page.evaluate(`window.gaps = []; window.toastSeen = []; let last = performance.now();
  const tick = now => { window.gaps.push(now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  new MutationObserver(() => { const e = document.getElementById('toast'); window.toastSeen.push({t: performance.now(), shown: e.classList.contains('show'), text: e.textContent}); })
    .observe(document.getElementById('toast'), {attributes: true, childList: true, characterData: true, subtree: true});`);
await page.evaluate(`document.getElementById('decoy').click()`);
await eventually(() => page.evaluate(`document.getElementById('decoy-count').textContent`), t => { if (t !== '2 LEFT') throw new Error(t); });
await page.evaluate(`new Promise(done => setTimeout(done, 2000))`);
const r = await page.evaluate(`(() => { const g = window.gaps.slice(1).sort((a, b) => a - b), q = p => Math.round(g[Math.floor(p * (g.length - 1))]);
  return {frames: g.length, median: q(.5), p90: q(.9), p99: q(.99), max: Math.round(g.at(-1)),
    noisemakerDrawnShown: window.toastSeen.some(e => e.shown && e.text.startsWith('Noisemaker')), noisemakerText: window.toastSeen.some(e => e.text.startsWith('Noisemaker'))}; })()`);
console.log(JSON.stringify(r));
await page.close();
