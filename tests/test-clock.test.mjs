import {pageSource} from './page-source.mjs';
import {loopFixture} from './page-loop-fixture.mjs';
import {createGame,step} from './elm-sim.mjs';
import {pageActions} from '../src/page-actions.js';
import {acceleratePatrol} from '../scripts/patrol-progress.mjs';
import {runInNewContext} from 'node:vm';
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

test('the survey stays empty across UI frames only if the clock is held before launch', async () => {
  const survey = () => createGame('survey', 19830604);
  const running = survey();
  for (let i = 0; i < 11; i++) step(running, .25, {timeRate: 1, observation: 'chart'});
  assert.equal(running.contacts.length, 0);
  step(running, .25, {timeRate: 1, observation: 'chart'});
  assert.ok(running.contacts.length > 0, 'the first listening sweep populated the list');

  const f = loopFixture();
  try {
    await f.loop.testClock.hold();
    f.page.state = survey();
    f.loop.resetPatrolClock(0);
    f.begin();
    for (let i = 1; i <= 24; i++) f.frame(i * 250);
    assert.equal(f.calls.length, 0);
    assert.equal(f.page.state.contacts.length, 0);
    assert.equal(f.loop.testClock.release(), 0);
    f.frame(6250);
    assert.equal(f.calls[0].dt, .25);
    await f.finish();
  } finally { f.dispose(); }
});

test('a contact landing between a speed order and the next frame can cancel the order', async () => {
  for (const scenario of ['race', 'synchronized', 'dropped']) {
    const f = loopFixture();
    try {
      const {page, loop} = f;
      page.state = createGame('intercept', 19830604);
      const advance = s => step(s, .25, {timeRate:1, observation:'scope'});
      for (let tick = 0; tick < 11; tick++) advance(page.state);
      const landing = createGame('intercept', 19830604);
      for (let tick = 0; tick < 12; tick++) advance(landing);
      assert.equal(landing.events[0].kind, 'contact');
      assert.ok(landing.events[0].t > page.state.time);
      page.extractionArmed = false;
      page.lastToast = '';
      page.sound.tone = page.toast = () => {};
      const {stepNotices} = pageActions(page);
      page.stepNotices = prior => {
        page.state.events = landing.events;
        stepNotices(prior);
      };
      let clicks = 0;
      const button = {
        disabled: false,
        click() {
          clicks++;
          if (scenario !== 'dropped') page.setRate(20);
        },
        classList: {contains: name => name === 'active'}, // Elm can show a pending choice.
      };
      const context = {
        window: {quietDepthsTestClock: loop.testClock},
        document: {querySelector: selector => {
          assert.equal(selector, '.time-controls [data-time="20"]');
          return button;
        }},
      };
      const harness = {
        evaluate: code => runInNewContext(code, context),
        until: code => assert.equal(runInNewContext(code, context), true, 'order must reach the page'),
      };
      f.begin();
      f.frame(250);
      if (scenario === 'race') {
        button.click();
        await f.finish();
        loop.testClock.release();
      } else {
        const change = acceleratePatrol(harness);
        assert.equal(clicks, 0);
        f.jobs.shift()();
        if (scenario === 'dropped') await assert.rejects(change, /order must reach the page/);
        else await change;
      }
      assert.equal(clicks, 1);
      const synchronized = scenario === 'synchronized';
      assert.deepEqual(f.trace.filter(([kind]) => kind === 'rate').map(([, rate]) => rate),
        synchronized ? [1, 20] : scenario === 'race' ? [20, 1] : [1]);
      f.frame(500);
      assert.equal(f.calls[1].timeRate, synchronized ? 20 : 1);
      await f.finish();
    } finally {
      f.dispose();
    }
  }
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
