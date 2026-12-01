// Worker-computed rules stay outside the saved patrol and replay digest.
import {bool, list, nullable, num, oneOf, record, str, validate} from './page-shape.ts';
import {environmentShape, rememberEnvironment} from './environment-readings.ts';
import type {TypeOf} from './page-shape.ts';
const prompt = record({ask: bool, armed: bool});
const stationMessage = record({headline: str, detail: str, mastHint: bool, touchHint: str});
export const workerReadingsShape = record({alert: record({seriousRepairs: bool}), plantDisplay: record({status: str, availableSpeed: num}), plant: record({generator: num, battery: num,
  propulsion: record({generator: num, drive: num, ahead: num, astern: num, chargeRate: num, assistDrain: num}),
  routing: oneOf('', 'CHARGING', 'BATTERY FULL', 'BATTERY OFFLINE', 'CHARGE OFF', 'ASSIST UNAVAILABLE', 'BATTERY ASSIST ACTIVE', 'BATTERY ASSIST READY'),
}), viewMessages: record({scope: stationMessage, gun: stationMessage, tower: stationMessage, drone: stationMessage}), feeds: record({orbit: bool, scope: bool, tower: bool, gun: bool, drone: bool}), finding: nullable(record({title: str, angle: num, reason: str})), environment: environmentShape, optics: record({scopeWashed: bool}), lamp: record({selected: nullable(oneOf('allied', 'convoy')), lit: bool,
  copyPercent: num, range: num, hail: nullable(str), pin: nullable(record({radius: num, contact: nullable(str)})),
}), tubes: record({port: nullable(num), starboard: nullable(num), next: nullable(oneOf('port', 'starboard'))}), extraction: record({
  whenArmed: prompt, whenDisarmed: prompt, offered: bool,
  partialCredit: bool, partialSummary: nullable(str),
}), combat: record({maxRun: num, armingTime: num,
  firingBearings: list(record({id: str, bearing: num})),
}), drone: record({deployReason: str, status: record({deployed: bool, distance: num, returnSpeed: num, outrunning: bool, canRecover: bool, warning: str})}), operation: record({
  approach: nullable(record({x: num, y: num, depth: num, radius: num})),
  conditions: nullable(record({range: num, depth: num, onStation: bool, holding: bool})),
  criteria: record({closestRange: num, farthestRange: num, depthTolerance: num, fastestKnots: num, transferSeconds: num}),
}), objective: nullable(record({label: str, text: str, progress: str, advice: str})), pressure: record({depthLimit: num, level: num}), recon: record({
  footprint: num, panel: record({phase: str, title: str, detail: str, progress: num,
    canRequest: bool, cooldownRemaining: num, linkLabel: str}),
})});
export type WorkerReadings = TypeOf<typeof workerReadingsShape>;
const readings = new WeakMap<object, WorkerReadings>();
export function rememberReadings(world: object, value: unknown): void {
  const {problems} = validate(workerReadingsShape, value);
  if (problems.length) throw new Error('Invalid worker readings: ' + problems.join('; '));
  const valid = value as WorkerReadings;
  rememberEnvironment(world, valid.environment);
  readings.set(world, valid);
}
export function readingsOf(world: object): WorkerReadings {
  const value = readings.get(world);
  if (!value) throw new Error('This patrol has no worker readings');
  return value;
}
