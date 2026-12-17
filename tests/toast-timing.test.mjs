// The toast's timing, proved to the millisecond without waiting: its own
// init, update and subscriptions (elm/Toast.elm), run by elm/ToastHarness.elm
// under node:test's fake clock, which moves only when the test ticks it. A
// browser draws a frame only every 100 to 500 ms on a busy machine, so a rule
// about a window shorter than that can be proved here and not there;
// scripts/browser-panels-check.mjs proves in a real page that a toast shows
// up and that the page's ?toast-ms= setting reaches it.
import {test, mock} from 'node:test';
import assert from 'node:assert/strict';
import {compiledElm} from './sim-harness.mjs';

// Bind the browser frame API to the same fake clock as Elm's Process.sleep.
// A frame due immediately preserves the original exact-duration checks.
const framesAfter = delay => compiledElm('elm/ToastHarness.elm', js => `
  const requestAnimationFrame = callback => setTimeout(callback, ${delay});
  const cancelAnimationFrame = id => clearTimeout(id);
  ${js}`).ToastHarness;
const immediate = framesAfter(0);

// A toast shown for `ms`, its clock fake. `drawn()` is what the view draws now:
// Elm hands a port's value over after a 0 ms timer, so it first runs the timers
// due now, which moves the clock not at all.
function toastFor(override, harness = immediate) {
  const app = harness.init({flags: override}), seen = [];
  app.ports.toastDrawn.subscribe(d => seen.push(d));
  return {
    show(text, seq) {
      app.ports.toastReading.send({text, seq, show: true});
      mock.timers.tick(0);
    },
    clear: seq => app.ports.toastReading.send({text: '', seq, show: false}),
    drawn: () => { mock.timers.tick(0); return seen.at(-1); },
  };
}
function withFakeClock(work) {
  mock.timers.enable({apis: ['setTimeout']});
  try { work(ms => mock.timers.tick(ms)); } finally { mock.timers.reset(); }
}

test('a toast is up for exactly its display time', () => withFakeClock(tick => {
  const t = toastFor('100');
  t.show('Waypoint plotted', 1);
  assert.deepEqual(t.drawn(), {text: 'Waypoint plotted', shown: true, seq: 1});
  tick(99);
  assert.equal(t.drawn().shown, true, 'still up a millisecond before its time');
  tick(1);
  assert.deepEqual(t.drawn(), {text: 'Waypoint plotted', shown: false, seq: 1}, 'gone at its time');
}));

test('the default display time is 4.5 s in play', () => withFakeClock(tick => {
  const t = toastFor(null);
  t.show('Noisemaker deployed.', 1);
  tick(4499);
  assert.equal(t.drawn().shown, true);
  tick(1);
  assert.equal(t.drawn().shown, false);
}));

test('a delayed first frame leaves the entire display interval for the player', () => withFakeClock(tick => {
  const t = toastFor(null, framesAfter(6000));
  t.show('Noisemaker deployed.', 1);
  tick(6000);
  assert.deepEqual(t.drawn(), {text: 'Noisemaker deployed.', shown: true, seq: 1});
  tick(4499);
  assert.equal(t.drawn().shown, true);
  tick(1);
  assert.equal(t.drawn().shown, false);
}));

test('only a whole number from 1 to 60000 overrides the toast', () => {
  const cases = [
    ['', 4500], ['?sim=elm', 4500], ['?toast-ms=', 4500], ['?toast-ms=0', 4500], ['?toast-ms=-5', 4500],
    ['?toast-ms=1.5', 4500], ['?toast-ms=1e3', 4500], ['?toast-ms=60001', 4500], ['?toast-ms=99999', 4500],
    ['?toast-ms=abc', 4500], ['?toast-ms=%2012', 4500], ['?toast-ms=１２', 4500], ['?toast-ms=000001', 4500],
    ['?toast-ms=1', 1], ['?toast-ms=40', 40], ['?sim=elm&toast-ms=120', 120], ['?toast-ms=60000', 60000],
    ['?toast-ms=00003&toast-ms=50', 3],
  ];
  for (const [search, duration] of cases) withFakeClock(tick => {
    const t = toastFor(new URLSearchParams(search).get('toast-ms'));
    t.show('Contact lost', 1);
    assert.equal(t.drawn().shown, true, search);
    tick(duration - 1);
    assert.equal(t.drawn().shown, true, search);
    tick(1);
    assert.equal(t.drawn().shown, false, search);
  });
});

test('an older toast\'s timer leaves a newer toast up, for the newer one\'s whole time', () => withFakeClock(tick => {
  const t = toastFor('100');
  t.show('Waypoint 1 plotted', 1);
  tick(90);
  t.show('Waypoint 2 plotted', 2);
  tick(10);
  assert.deepEqual(t.drawn(), {text: 'Waypoint 2 plotted', shown: true, seq: 2}, 'the older toast\'s time is up and the newer one stays');
  tick(89);
  assert.equal(t.drawn().shown, true, 'still up a millisecond before its own time');
  tick(1);
  assert.deepEqual(t.drawn(), {text: 'Waypoint 2 plotted', shown: false, seq: 2});
}));

test('the same words again start their time over', () => withFakeClock(tick => {
  const t = toastFor('100');
  t.show('Waypoint plotted', 1);
  tick(50);
  t.show('Waypoint plotted', 2);
  tick(50);
  assert.deepEqual(t.drawn(), {text: 'Waypoint plotted', shown: true, seq: 2}, 'the first one\'s time is up, the second\'s is not');
  tick(50);
  assert.equal(t.drawn().shown, false);
}));

test('a clear hides the toast at once, and a cleared toast\'s timer leaves the next one up', () => withFakeClock(tick => {
  const t = toastFor('100');
  t.show('Waypoint plotted', 1);
  tick(30);
  t.clear(2);
  assert.deepEqual(t.drawn(), {text: 'Waypoint plotted', shown: false, seq: 2}, 'hidden at once');
  tick(30);
  t.show('Waypoint cleared.', 3);
  tick(40);
  assert.deepEqual(t.drawn(), {text: 'Waypoint cleared.', shown: true, seq: 3}, 'the first toast\'s time is up and the newest stays');
  tick(60);
  assert.equal(t.drawn().shown, false);
}));
