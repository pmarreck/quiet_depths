import {pageSource} from './page-source.mjs';
import {loopFixture} from './page-loop-fixture.mjs';
import {createGame} from './elm-sim.mjs';
// The test clock: under ?test-clock a check may hold the patrol's clock still while it works
// controls that need no time to pass, so nothing the game does on its own can overtake a press.
// scripts/browser-panels-check.mjs holds it for the time-rate presses.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const app = await pageSource();

test('only ?test-clock offers the hold', () => {
  const testClockAllowed = search => new URLSearchParams(search).has('test-clock');
  assert.deepEqual(['', '?sim=elm', '?toast-ms=100', '?record', '?testclock'].map(testClockAllowed), [false, false, false, false, false]);
  assert.deepEqual(['?test-clock', '?sim=elm&test-clock=1', '?toast-ms=100&test-clock'].map(testClockAllowed), [true, true, true]);
  assert.ok(app.includes('const launchQuery=new URLSearchParams(location.search);'));
  assert.ok(app.includes("if(launchQuery.has('test-clock'))window.quietDepthsTestClock=loop.testClock;"), 'the page offers it only when asked');
});

test('a held clock starts no step and saves up no frame time, and the hold waits for a step in flight',async()=>{
 const f=loopFixture();try{
  f.begin();f.frame(100);f.frame(200);f.frame(300);assert.equal(f.jobs.length,1);assert.equal(f.calls.length,1);assert.equal(f.calls[0].dt,.1);assert.equal(f.calls[0].observation,null);
  let answered=false;const held=f.loop.testClock.hold().then(time=>{answered=true;return time;});f.frame(400);await Promise.resolve();assert.equal(answered,false);
  assert.equal(await f.finish(held),.1);assert.equal(answered,true);f.frame(500);assert.equal(f.calls.length,1);
  f.loop.testClock.release();f.frame(600);assert.equal(f.calls.length,2);assert.ok(Math.abs(f.calls[1].dt-.3)<1e-12,'only the two waiting frames and the released frame accrue');
  const old=f.page.state;f.page.state=createGame('recon',32);const notices=f.trace.filter(t=>t[0]==='notices').length;await f.finish();assert.equal(f.trace.filter(t=>t[0]==='notices').length,notices,'an old patrol reply cannot announce notices for its replacement');assert.equal(f.page.state.time,0);assert.ok(Math.abs(old.time-.4)<1e-12);
  f.loop.testClock.release();f.frame(700);assert.equal(f.calls.at(-1).seed,32);await f.finish();assert.equal(f.trace.filter(t=>t[0]==='notices').length,notices+1);
  f.page.nodes.briefing.open=true;f.loop.suspend();assert.equal(f.frames.size,0);f.begin(900);f.loop.testClock.release();f.frame(850);assert.equal(f.calls.at(-1).dt,0,'a frame older than the resumed clock never steps backward');await f.finish();
  const calls=f.calls.length;f.page.paused=true;f.loop.testClock.release();f.frame(1000);assert.equal(f.calls.length,calls);assert.ok(f.trace.some(t=>t[0]==='paper'),'each landed tick reaches the imager paper');
 }finally{f.dispose();}
});
