// Mission objective readings come from Elm; the page assembles the saved setup.
import {TIMES} from './environment.ts';
import type {Patrol} from './missions-types.ts';
import {readingsOf} from './worker-readings.ts';

export function patrolSetup(state: Patrol) {
  const env = state.environment;
  const timeOfDay = (Object.keys(TIMES) as (keyof typeof TIMES)[]).find(key => TIMES[key].hour === env.startHour);
  return {mission: state.mission, seed: state.patrol.seed, options: {
    timeOfDay: timeOfDay ?? 'random', weather: env.startWeather, changing: env.changing, difficulty: {...state.difficulty},
  }};
}

export function objectiveState(s: Patrol) {
  const reading = readingsOf(s).objective;
  if (!reading) throw new Error('This rescue has no mission site or station conditions');
  return {...reading};
}
