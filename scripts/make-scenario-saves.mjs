// Writes saved patrols that stand at a moment worth testing, to
// tests/saves/<scenario>.json, each reached by playing the Elm
// simulation with the orders a player gives (the page's own: a route,
// speed, depth, a ping), never by editing the patrol, so each is a state
// the game can reach. Tests start from them (tests/scenario-saves.test.mjs),
// and scripts/record-play.mjs loads them into the page to record what a
// player does there.
//   nix develop -c node --experimental-transform-types --no-warnings scripts/make-scenario-saves.mjs [SCENARIO...]
import {mkdirSync, writeFileSync} from 'node:fs';
import {createGame, step, ping, save} from '../tests/elm-sim.mjs';
import {missions} from '../tests/elm-modules.mjs';
const {operationApproach, operationConditions} = missions;
import {earlyEndOffered} from '../src/worker-readings.js';

// Plays one second of patrol at 4x, as the page steps it with no feed open.
const second = s => step(s, 1, {timeRate: 4, observation: null});
// Plays until `done`, giving `orders` before each second, or fails after `limit` seconds.
const until = (s, done, what, orders = () => {}, limit = 7200) => {
  for (let t = 0; !done(); t++) {
    if (t >= limit || s.status !== 'patrol') throw new Error(`${s.mission}: never ${what} (status ${s.status} at ${s.time.toFixed(0)} s)`);
    orders();
    second(s);
  }
};

// On station beside the survivors, the rescue ready to begin: the site
// found by a ping in range, the approach plotted as the operation card
// plots it, then all stop once there.
function rescueOnStation(mission, seed) {
  const s = createGame(mission, seed);
  Object.assign(s, {targetSpeed: 6, silent: false});
  until(s, () => !s.search || s.search.located, 'found the site', () => searching(s));
  const p = operationApproach(s);
  if (!p) throw new Error(mission + ': no approach');
  Object.assign(s, {route: {x: p.x, y: p.y, radius: p.radius}, targetDepth: p.depth, targetSpeed: 3, silent: false});
  until(s, () => !!operationConditions(s)?.onStation, 'came on station', () => { if (!s.route) Object.assign(s, {targetSpeed: 0, targetDepth: p.depth}); });
  return s;
}
// Steers for the site and pings each time the sonar is ready within range.
function searching(s) {
  if (s.search && !s.search.located) {
    s.route = {x: s.site.x, y: s.site.y};
    if (Math.hypot(s.site.x - s.x, s.site.y - s.y) < 1200 && s.pingCooldown <= 0) ping(s);
  }
}
// Surfaced inside the pickup circle with the objective open, the early end
// offered: home plotted as the chart's PLOT EXTRACTION plots it, and up.
function atPickup(mission, seed) {
  const s = createGame(mission, seed);
  Object.assign(s, {route: {...s.home}, targetSpeed: 6, silent: false, targetDepth: 0});
  until(s, () => earlyEndOffered(s), 'reached the pickup surfaced');
  return s;
}

const SCENARIOS = {
  'surface-rescue-on-station': () => rescueOnStation('surface-rescue', 61),
  'undersea-rescue-on-station': () => rescueOnStation('undersea-rescue', 62),
  'recon-at-pickup': () => atPickup('recon', 63),
  'shadow-at-pickup': () => atPickup('shadow', 64),
};

const wanted = process.argv.slice(2);
mkdirSync(new URL('../tests/saves/', import.meta.url), {recursive: true});
for (const [name, make] of Object.entries(SCENARIOS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const s = make();
  writeFileSync(new URL(`../tests/saves/${name}.json`, import.meta.url), save(s) + '\n');
  console.log(`${name}: ${s.mission} at ${s.time.toFixed(0)} s, depth ${s.depth.toFixed(1)} m, speed ${s.speed.toFixed(2)} kn`);
}
