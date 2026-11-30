// Operation rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
import type {Patrol} from './missions-types.ts';
export type {Site, Operation} from './operation-types.ts';
export const operationApproach = (s: Patrol) => {
  const value = readingsOf(s).operation.approach;
  return value ? {...value} : null;
};
export const operationConditions = (s: Patrol) => {
  const value = readingsOf(s).operation.conditions;
  return value ? {...value} : null;
};
export const rescueCriteria = (s: Patrol) => ({...readingsOf(s).operation.criteria});
