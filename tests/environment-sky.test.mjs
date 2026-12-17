import {test} from 'node:test';
import assert from 'node:assert/strict';
import {environment as env} from './elm-modules.mjs';
import {WEATHER} from '../src/environment.js';
import {elm, seeded} from './sim-harness.mjs';
import {readFileSync} from 'node:fs';
const oldTimes = JSON.parse(readFileSync(new URL('./environment-presets.json', import.meta.url), 'utf8')).TIMES;
const setupDraws = JSON.parse(readFileSync(new URL('./environment-readings.json', import.meta.url), 'utf8')).setup;

const times = ['dawn', 'day', 'dusk', 'night'], weathers = ['clear', 'cloudy', 'rain', 'storm'];
const selectedWeather=[...weathers,'fog'];

// Saved conditions: setup choices, older saves without a start day, the
// first days of 1972, Christmas and New Year's Day 1973.
function conditions(random, i) {
  const c = env.makeEnvironment(Math.floor(random() * 2 ** 32), {timeOfDay: i % 5 ? times[i % 4] : 'random', weather: i % 7 ? weathers[i % 4] : 'random', changing: i % 6 !== 0});
  if (i % 11 === 0) delete c.startDay;
  if (i % 13 === 0) c.startDay = null;
  if (i % 17 === 0) c.startDay = [0, 359, 366][i % 3];
  return c;
}
// Times near each front's change and the end of its 75 s blend.
const when = (random, i) => [random() * 20000, 300 * Math.floor(random() * 60) + [0, -1e-9, 37.5, 75, 74.999, 299.999][i % 6], random() * 2880 * 3][i % 3];

test('random condition choices preserve 204 independent TypeScript setup draws', async () => {
  assert.equal(setupDraws.length, 204);
  assert.deepEqual(await elm('environment.makeEnvironment', setupDraws.map(f => f.args)), setupDraws.map(f => f.expected));
});

test('setup conditions retain valid choices, defaults and unsigned seeds across the original corpus', async () => {
  const random = seeded(101), calls = [[], [7]];
  const seeds = [0, 1, -1, 2 ** 31, 2 ** 32 + 9, -(2 ** 33) - 3, 1.75, 19830604, ...Array.from({length: 60}, () => (random() - .3) * 2 ** 34)];
  for (const seed of seeds) for (const timeOfDay of [undefined, 'random', ...times, 'noon', 'constructor', 6]) for (const weather of [undefined, 'random', ...weathers, 'fog', 'toString', 3])
    calls.push([seed, {timeOfDay, weather, changing: [undefined, true, false, 0, null][Math.floor(random() * 5)]}]);
  const expected = await elm('environment.makeEnvironment', calls);
  for (let i = 0; i < calls.length; i++) {
    const [seed = 19830604, options = {}] = calls[i], value = expected[i];
    assert.equal(value.seed, seed >>> 0); assert.equal(value.chartSeed, seed >>> 0);
    assert.equal(value.changing, options.changing !== false);
    assert.ok(selectedWeather.includes(value.startWeather));
    if (options.weather !== 'random') assert.equal(value.startWeather, selectedWeather.includes(options.weather) ? options.weather : 'clear');
    if (options.timeOfDay !== 'random') assert.equal(value.startHour, Object.hasOwn(oldTimes, options.timeOfDay) ? oldTimes[options.timeOfDay].hour : 18);
    assert.ok(value.startDay >= 0 && value.startDay < 366);
  }
  assert.equal(new Set(expected.map(c => c.startHour)).size, 4, 'each start hour is drawn');
});

test('sky behavior retains fog, phases, sea states, holidays, blended fronts and exact flash boundaries', async () => {
  const random = seeded(102), skies = [{}, {time: 0}, {time: NaN, environment: env.makeEnvironment(5)}, {time: -0, wavePhase: 3}, {time: -40, environment: env.makeEnvironment(9)}, {time: -100000, environment: env.makeEnvironment(9, {timeOfDay: 'dawn'})}];
  for (let i = 0; i < 6000; i++) {
    const s = {environment: conditions(random, i), time: when(random, i)};
    if (i % 3 === 0) s.wavePhase = random() * 900;
    if (i % 4 === 0) {
      s.x = (random() - .5) * 9000; s.y = (random() - .5) * 9000;
      s.lightning = Array.from({length: i % 5}, (_, j) => ({time: s.time - [0, .75, .7499, .22, -1e-6, random()][j % 6], x: s.x + (random() - .5) * 40000, y: s.y + (random() - .5) * 40000}));
    }
    skies.push(s);
  }
  const unplaced = skies.length;
  skies.push({time: 10, lightning: [{time: 9.9, x: 0, y: 0}]});
  // A lone strike at each edge of its flash, so that edge alone decides it:
  // exactly 0.75 s old (over), just younger, just struck, and 2^-20 s
  // before it strikes. In the corpus above a younger strike always
  // outshines one at an edge, and its ages are rarely exact.
  const edges = [.75, .7499, 0, -(2 ** -20)];
  for (const age of edges) skies.push({time: 10, x: 0, y: 0, lightning: [{time: 10 - age, x: 0, y: 0}]});
  const expected = await elm('environment.environmentAt', skies.map(s => [s]));
  assert.deepEqual(expected.slice(-edges.length).map(e => e.flash > 0), [false, true, true, false], 'a strike flashes from the moment it strikes until 0.75 s');
  const seen = key => new Set(expected.map(e => e[key]));
  assert.ok(seen('weather').has('Morning fog') && seen('phase').size === 4 && seen('seaState').size === 4 && seen('holiday').size === 3 && seen('navigationLights').size === 2, 'the corpus covers fog, each phase, each sea state and both holidays');
  const presets = Object.values(WEATHER).map(w => w.cloud);
  assert.ok(expected.some(e => e.flash > .5), 'lightning flashes nearby');
  assert.equal(expected[unplaced].flash, 0, 'no flash without a listener position');
  assert.ok(expected.every(e => Number.isFinite(e.flash)), 'every sky has a finite brightness');
  assert.ok(expected.some(e => !presets.includes(e.cloud)), 'fronts are caught mid-blend');
});
