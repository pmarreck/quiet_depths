// Mirrored geometry in elm/Sim/PatrolCreate.elm: change both; tests/soundings-reading-parity.test.mjs holds them equal.
import {bottom} from './mechanics.ts';
import {soundings} from './environment.ts';
import type {World} from './patrol-world.ts';
export function getSoundings(s: World, drone = false) {
  const v = drone ? s.drone : s;
  return soundings(bottom(v.x, v.y, s.environment.chartSeed), v.depth, drone ? .7 : 5 + 27.5 * Math.abs(Math.sin(s.pitch)));
}
