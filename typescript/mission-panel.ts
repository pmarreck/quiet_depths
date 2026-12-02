// Mission objective readings come from Elm.
import type {Patrol} from './missions-types.ts';
import {readingsOf} from './worker-readings.ts';

export function objectiveState(s: Patrol) {
  const reading = readingsOf(s).objective;
  if (!reading) throw new Error('This rescue has no mission site or station conditions');
  return {...reading};
}
