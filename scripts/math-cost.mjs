// Measures how much of the simulation's time goes to the math functions
// whose results differ between JavaScript engines (sin, exp, log and the
// rest; +, -, *, / and sqrt are exact to the last bit everywhere), to
// bound what replacing them with slower functions of our own would cost.
// It counts their calls per simulated second, then times whole patrols
// with each call made K times as costly (the same result computed K times),
// which plays identically, since the values are unchanged.
//   nix develop -c node --experimental-transform-types --no-warnings scripts/math-cost.mjs [SECONDS]
import assert from 'node:assert/strict';
import {compiledElm} from '../tests/sim-harness.mjs';
import {synchronousPorts} from '../tests/elm-sim.mjs';
import {worldDigest} from '../src/play-recording.js';

let core = null, answer = null;
function call(fn, ...args) {
  answer = null;
  core.ports.calls.send({id: 1, fn, batch: [args]});
  if (!answer || answer.error) throw new Error(answer?.error ?? 'No synchronous reply');
  return answer.results[0];
}

const NAMES = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log1p', 'log2', 'log10', 'pow', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh'];
const native = Object.fromEntries(NAMES.map(n => [n, Math[n]]));
const calls = Object.fromEntries(NAMES.map(n => [n, 0]));
let sink = 0;
// Each function counted, or made K times as costly; the result is always the native one.
const install = (mode, k = 1) => {
  for (const n of NAMES) {
    const f = native[n];
    Math[n] = mode === 'native' ? f
      : mode === 'count' ? (...a) => { calls[n]++; return f(...a); }
      : (...a) => { let r = f(...a); for (let i = 1; i < k; i++) { const again = f(...a); sink += again === r ? 0 : 1; r = again; } return r; };
  }
  // Elm binds Math functions when loaded, so each mode gets a fresh program.
  core = compiledElm('elm/SimHarness.elm', synchronousPorts).SimHarness.init();
  core.ports.results.subscribe(reply => { answer = reply; });
};
const seconds = Number(process.argv[2] ?? 600);
const missions = ['recon', 'wolf-in-the-henhouse', 'surface-rescue', 'tiebreaker', 'big-kahuna'];
// Plays `seconds` of patrol at 4x, as the page steps it with no feed open, and returns milliseconds.
const play = mission => {
  let s = call('patrolCreate.createGame', mission, 91, {});
  Object.assign(s, {targetDepth: 60, silent: true, targetSpeed: 4});
  const t0 = process.hrtime.bigint();
  for (let t = 0; t < seconds && s.status === 'patrol'; t++)
    s = call('sim.step', s, 1, {timeRate: 4, observation: null}).at(-1)?.world ?? s;
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return {ms, time: s.time, digest: worldDigest(s)};
};

for (const mission of missions) {
  install('count');
  for (const n of NAMES) calls[n] = 0;
  const counted = play(mission);
  const total = NAMES.reduce((a, n) => a + calls[n], 0);
  const top = NAMES.filter(n => calls[n]).sort((a, b) => calls[b] - calls[a]).slice(0, 5).map(n => `${n} ${Math.round(calls[n] / counted.time)}`).join(', ');
  const times = {};
  for (const [label, mode, k] of [['native', 'native', 1], ['4x', 'slow', 4], ['10x', 'slow', 10]]) {
    install(mode, k);
    play(mission);
    const runs = Array.from({length: 3}, () => {
      const result = play(mission);
      assert.equal(result.digest, counted.digest, mission + ': instrumentation changed the patrol');
      return result.ms;
    }).sort((a, b) => a - b);
    times[label] = runs[1];
  }
  install('native');
  const per = ms => (ms / counted.time * 1000).toFixed(0) + ' µs';
  console.log(`${mission}: ${Math.round(total / counted.time)} calls per simulated second (${top}); per simulated second: native ${per(times.native)}, 4x ${per(times['4x'])} (+${((times['4x'] / times.native - 1) * 100).toFixed(0)}%), 10x ${per(times['10x'])} (+${((times['10x'] / times.native - 1) * 100).toFixed(0)}%)`);
}
if (sink) console.log('a function gave two results for one input', sink);
