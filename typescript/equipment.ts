// Equipment outputs, labels and optics are computed in Elm and arrive with every worker world.
export * from './equipment-data.ts';
import {readingsOf} from './worker-readings.ts';
import type {WorkerReadings} from './worker-readings.ts';
type Device = keyof WorkerReadings['equipment']['outputs'];
export const equipmentOutput = (s: object, key: Device) => readingsOf(s).equipment.outputs[key];
export const opticCondition = (s: object, station: 'scope' | 'drone') => ({...readingsOf(s).equipment.optics[station]});
