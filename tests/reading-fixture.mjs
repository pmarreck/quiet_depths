// Unrelated reading groups come from a real worker projection. Each reader's
// test replaces the group under test with independently chosen answers.
import {createGame} from './elm-sim.mjs';
import {readingsOf} from '../src/worker-readings.js';
let starting;
export function fixtureReadings(groups) {
  starting ??= readingsOf(createGame('recon', 7));
  return {...structuredClone(starting), ...groups};
}
