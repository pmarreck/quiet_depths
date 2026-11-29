// Loads the game in fresh tabs until one never finishes starting (no mission
// picker within 15 s), then reports what that page fetched and whether its
// simulation worker exists, loaded its program, and answers at all (a busy
// worker does not). Used to find why a start stalls about one load in fifty.
//   node scripts/start-stall-probe.mjs CDP_URL SITE_URL [LOADS]
import {openPage, pause} from './cdp.mjs';

const [cdp, site, loads = '200'] = process.argv.slice(2);
// Evaluates in a worker target through its own DevTools socket, or says it did not answer.
const askWorker = (socketUrl, expression, ms = 3000) => new Promise(resolve => {
  const ws = new WebSocket(socketUrl);
  const timer = setTimeout(() => { ws.close(); resolve('no answer in ' + ms + ' ms'); }, ms);
  ws.onopen = () => ws.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression, returnByValue: true}}));
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) { clearTimeout(timer); ws.close(); resolve(m.result?.result?.value ?? m.error ?? m.result); } };
  ws.onerror = () => { clearTimeout(timer); resolve('socket error'); };
});
const recoveries = [];
for (let k = 1; k <= +loads; k++) {
  const page = await openPage(cdp);
  // Every request the page starts, and how it ended, if it did.
  const requests = new Map();
  page.listen(m => {
    if (m.method === 'Network.requestWillBeSent') requests.set(m.params.requestId, {url: m.params.request.url.split('/').pop(), t: m.params.timestamp, end: null, by: m.params.initiator?.type + ':' + (m.params.initiator?.url ?? m.params.initiator?.stack?.callFrames?.[0]?.url ?? '').split('/').pop()});
    if (m.method === 'Network.responseReceived' && requests.has(m.params.requestId)) requests.get(m.params.requestId).status = m.params.response.status;
    if (m.method === 'Network.loadingFinished' && requests.has(m.params.requestId)) requests.get(m.params.requestId).end = 'finished';
    if (m.method === 'Network.loadingFailed' && requests.has(m.params.requestId)) Object.assign(requests.get(m.params.requestId), {end: 'failed: ' + m.params.errorText, canceled: m.params.canceled, blocked: m.params.blockedReason, failedAt: m.params.timestamp});
  });
  await page.send('Network.enable');
  if (process.env.BYPASS_SW) await page.send('Network.setBypassServiceWorker', {bypass: true});
  // Records any script element that fails to load, from the very start of each document.
  await page.send('Page.addScriptToEvaluateOnNewDocument', {source: `window.scriptErrors = []; window.addEventListener('error', e => { if (e.target && e.target.tagName === 'SCRIPT') window.scriptErrors.push(e.target.getAttribute('src')); }, true);`});
  await page.load(site);
  const t0 = Date.now();
  let started = false;
  while (Date.now() - t0 < 15000 && !(started = await page.evaluate(`document.querySelectorAll('[data-mission]').length > 0`).catch(() => false))) await pause(100);
  if (started) {
    // The start guard leaves its mark when it reloaded a start that failed.
    const recovered = await page.evaluate(`sessionStorage.getItem('quiet-depths-start-retry') !== null`);
    if (recovered) recoveries.push(k);
    process.stdout.write(`${k}:${Date.now() - t0}ms${recovered ? '(recovered)' : ''} `); await page.close(); continue;
  }
  console.log(`\nload ${k} did not start in 15 s`);
  console.log('page:', await page.evaluate(`JSON.stringify({ready: document.readyState, body: document.body.className, resources: performance.getEntriesByType('resource').map(e => e.name.split('/').pop() + ':' + Math.round(e.duration) + 'ms:' + e.transferSize)})`));
  const workers = (await (await fetch(cdp + '/json/list')).json()).filter(t => t.type === 'worker');
  console.log('worker targets:', workers.map(w => w.url).join(', ') || 'none');
  for (const w of workers) console.log(w.url.split('/').pop(), '->', JSON.stringify(await askWorker(w.webSocketDebuggerUrl, `JSON.stringify({elm: typeof Elm, handler: typeof self.onmessage})`)));
  console.log('requests never finished:', JSON.stringify([...requests.values()].filter(r => r.end !== 'finished')));
  console.log('requests started:', requests.size);
  console.log('script elements that failed:', JSON.stringify(await page.evaluate(`window.scriptErrors`)));
  await page.load(site);
  console.log('after one more load, started:', await page.until(`document.querySelectorAll('[data-mission]').length > 0`, 15000).then(() => true, e => e.message.split('\n')[0]));
  console.log('page heard:', JSON.stringify(page.heard));
  process.exit(1);
}
console.log(`\nevery load started; the start guard recovered loads ${recoveries.join(', ') || 'none'}`);
