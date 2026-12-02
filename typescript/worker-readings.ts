// Worker-computed rules stay outside the saved patrol and replay digest.
import {bool, list, namedContract, nullable, num, oneOf, optional, record, str} from './page-shape.ts';
import {rememberContactDisplay} from './contact-display-cache.js';
import {SIDES,VESSEL_KINDS} from './page-world.ts';
import {SYSTEM_KEYS, DRONE_PARTS} from './page-catalog.js';
const labelsFor = <K extends string>(keys: readonly K[]) => record(Object.fromEntries(keys.map(key => [key, str])) as Record<K, typeof str>);
const optic = record({condition: num, online: bool});
import {environmentShape, rememberEnvironment} from './environment-readings.js';
import type {TypeOf} from './page-shape.ts';
import type {AlliedLamp, Convoy} from './convoy-watch-types.ts';
import type {Transmission} from './signal-lamp-types.ts';
import type {Transmitters} from './sonar-imager.js';
const watchTrack = record({id: num, time: num, x: num, y: num, depth: num, speed: num, inboundRun: bool,
  arrival: nullable(num), fixes: num, activeAt: num, activeX: num, activeY: num, course: nullable(num)});
const affiliationLabel = oneOf('', 'FRIENDLY', 'HOSTILE', 'PROBABLE FRIENDLY', 'PROBABLE HOSTILE', 'MILITARY', 'NEUTRAL');
const exactContact = record({id: str, label: str, name: str, identified: bool, kind: oneOf(...VESSEL_KINDS), military: bool, side: optional(oneOf(...SIDES)), age: num, range: num, exact: bool, x: num, y: num, depthEstimate: optional(num), fix: record({time: num, x: num, y: num, vx: num, vy: num, positionSigma: num, velocitySigma: num, maneuverSigma: num})});
const contactEstimate = nullable(record({x: num, y: num, major: num, minor: num, angle: num, age: num, hasFix: bool}));
const contactDisplay = record({
  affiliations: list(record({id: str, label: affiliationLabel, sonar: record({bearing: num, range: nullable(num)}), estimate: contactEstimate})),
  chart: record({observed: list(str), exact: list(record({contact: exactContact, affiliation: affiliationLabel, estimate: contactEstimate}))}),
});
const reportDetail = record({title: str, body: str, medal: nullable(str), stamp: nullable(record({title: str, angle: num})), debrief: list(str), stats: list(record({label: str, value: str}))});
const notice = record({id: str, text: str, critical: optional(bool)});
const prompt = record({ask: bool, armed: bool});
const stationMessage = record({headline: str, detail: str, mastHint: bool, touchHint: str});
const sounding = record({waterDepth: num, referenceDepth: num, belowKeel: num, keelOffset: num});
export const workerReadingsShape = namedContract('readings', record({contactDisplay, report: record({victory: str, kills: record({ships: num, submarines: num}), afloat: record({friendly: num, hostile: num}), details: nullable(reportDetail)}), notices: record({hazards: list(notice), damage: list(notice), detectionPercent: nullable(num), fleet: nullable(notice), hail: bool, telegram: nullable(notice), air: nullable(notice), reports: list(notice)}), transmission: record({off: str, scribbler: str, painter: str, both: str}), audio: record({hushed: bool, restClear: bool, period: nullable(oneOf('sleep', 'breakfast', 'coffee', 'meal', 'music', 'lights-out'))}), crew: record({onAlert: bool, offDutyAlert: bool}), watch: record({suspicion: oneOf('Under pursuit', 'Searching', 'Suspicious', 'No suspicion'), threats: list(watchTrack)}), equipment: record({outputs: record({sonar: num, tubes: num, periscope: num, deckgun: num}), hullLabel: str, systemLabels: labelsFor(SYSTEM_KEYS), droneLabels: labelsFor(DRONE_PARTS), optics: record({scope: optic, drone: optic})}), alert: record({seriousRepairs: bool}), plantDisplay: record({status: str, availableSpeed: num}), plant: record({generator: num, battery: num,
  propulsion: record({generator: num, drive: num, ahead: num, astern: num, chargeRate: num, assistDrain: num}),
  routing: oneOf('', 'CHARGING', 'BATTERY FULL', 'BATTERY OFFLINE', 'CHARGE OFF', 'ASSIST UNAVAILABLE', 'BATTERY ASSIST ACTIVE', 'BATTERY ASSIST READY'),
}), electrical: optional(record({blackout: bool, critical: bool, repairable: bool})), viewMessages: record({scope: stationMessage, gun: stationMessage, tower: stationMessage, drone: stationMessage}), feeds: record({orbit: bool, scope: bool, tower: bool, gun: bool, drone: bool}), finding: nullable(record({title: str, angle: num, reason: str})), environment: environmentShape, optics: record({scopeWashed: bool}), lamp: record({selected: nullable(oneOf('allied', 'convoy')), lit: bool,
  copyPercent: num, range: num, hail: nullable(str), pin: nullable(record({radius: num, contact: nullable(str)})),
}), tubes: record({port: nullable(num), starboard: nullable(num), next: nullable(oneOf('port', 'starboard'))}), extraction: record({
  whenArmed: prompt, whenDisarmed: prompt, offered: bool,
  partialCredit: bool, partialSummary: nullable(str),
}), gunTargets: list(record({id: str, name: str, meters: num, aircraft: bool})), combat: record({maxRun: num, armingTime: num,
  firingBearings: list(record({id: str, bearing: num})),
}), drone: record({deployReason: str, status: record({deployed: bool, distance: num, returnSpeed: num, outrunning: bool, canRecover: bool, warning: str})}), operation: record({
  approach: nullable(record({x: num, y: num, depth: num, radius: num})),
  conditions: nullable(record({range: num, depth: num, onStation: bool, holding: bool})),
  criteria: record({closestRange: num, farthestRange: num, depthTolerance: num, fastestKnots: num, transferSeconds: num}),
}), objective: nullable(record({label: str, text: str, progress: str, advice: str})), pressure: record({depthLimit: num, level: num}),
soundings: record({boat: sounding, drone: sounding}), recon: record({
  footprint: num, settled: bool, panel: record({phase: str, title: str, detail: str, progress: num,
    canRequest: bool, cooldownRemaining: num, linkLabel: str}),
})}));
export type WorkerReadings = TypeOf<typeof workerReadingsShape>;
const readings = new WeakMap<object, WorkerReadings>();
const healthyElectrical = {blackout: false, critical: false, repairable: false};
export const electricalStatus = (world: object) => readings.get(world)?.electrical ?? healthyElectrical;
export function rememberReadings(world: object, value: unknown): void {
  const problems = workerReadingsShape.problems(value, '$');
  if (problems.length) throw new Error('Invalid worker readings: ' + problems.join('; '));
  const valid = value as WorkerReadings;
  rememberEnvironment(world, valid.environment);
  rememberContactDisplay(world, valid.contactDisplay);
  readings.set(world, valid);
}
export function readingsOf(world: object): WorkerReadings {
  const value = readings.get(world);
  if (!value) throw new Error('This patrol has no worker readings');
  return value;
}

export function objectiveState(world: object) {
  const objective = readingsOf(world).objective;
  if (!objective) throw new Error('This rescue has no mission site or station conditions');
  return {...objective};
}

export const patrolVictory = (world: object) => readingsOf(world).report.victory;

export function patrolReport(world: {mission: string}, captain: string) {
  const details = readingsOf(world).report.details;
  if (details === null) throw new Error('Mission ' + world.mission + ' has no partial credit');
  return {
    ...details, captain,
    stamp: details.stamp ? {...details.stamp} : null,
    debrief: [...details.debrief],
    stats: details.stats.map(stat => ({...stat})),
  };
}

export const depthLimit = (world: object) => readingsOf(world).pressure.depthLimit;
export const pressureLevel = (world: object) => readingsOf(world).pressure.level;
export const getSoundings = (world: object, drone = false) => ({...readingsOf(world).soundings[drone ? 'drone' : 'boat']});
export const equipmentOutput = (world: object, key: keyof WorkerReadings['equipment']['outputs']) =>
  readingsOf(world).equipment.outputs[key];
export const opticCondition = (world: object, station: 'scope' | 'drone') => ({...readingsOf(world).equipment.optics[station]});
export const droneDeployReason = (world: object) => readingsOf(world).drone.deployReason;
export const droneStatus = (world: object) => ({...readingsOf(world).drone.status});
export const generatorOutput = (world: object) => readingsOf(world).plant.generator;
export const batteryOutput = (world: object) => readingsOf(world).plant.battery;
export const propulsion = (world: object) => ({...readingsOf(world).plant.propulsion});
export const dieselRoutingStatus = (world: object) => readingsOf(world).plant.routing;
export const crewOnAlert = (world: object, actionStations = true) => {
  const crew = readingsOf(world).crew;
  return actionStations ? crew.onAlert : crew.offDutyAlert;
};
export const crewPeriod = (world: object) => readingsOf(world).audio.period;
export const crewHushed = (world: object) => readingsOf(world).audio.hushed;
export const crewRestClear = (world: object) => readingsOf(world).audio.restClear;

export function transmissionNotice(world: {imagers: Transmitters}): string {
  const {scribbler, painter} = world.imagers;
  const variant = scribbler ? (painter ? 'both' : 'scribbler') : (painter ? 'painter' : 'off');
  return readingsOf(world).transmission[variant];
}

export const lampLit = (world: object) => readingsOf(world).lamp.lit;
export const copyPercent = (world: object) => readingsOf(world).lamp.copyPercent;
export const lampRange = (world: object) => readingsOf(world).lamp.range;
export const matchingBearing = (world: object) => readingsOf(world).lamp.pin?.contact ?? undefined;

export function reportRadius(world: object): number {
  const pin = readingsOf(world).lamp.pin;
  if (!pin) throw new Error('This worker world has no lamp pin');
  return pin.radius;
}

export function stationLamp(world: {alliedLamp?: AlliedLamp; convoy?: Convoy}): Transmission | null | undefined {
  const selected = readingsOf(world).lamp.selected;
  let message: Transmission | null | undefined;
  switch (selected) {
    case null: return world.convoy?.message === null ? null : undefined;
    case 'allied': message = world.alliedLamp?.message; break;
    case 'convoy': message = world.convoy?.message; break;
    default: { const unexpected: never = selected; throw new Error('Unknown lamp source: ' + unexpected); }
  }
  if (!message) throw new Error('The selected worker lamp has no message');
  return message;
}

export function signalHail(world: object): string {
  const text = readingsOf(world).lamp.hail;
  if (text === null) throw new Error('This worker lamp has no hail');
  return text;
}

export const reconStatus = (world: object) => ({...readingsOf(world).recon.panel});
export const reconFootprint = (world: object) => readingsOf(world).recon.footprint;
export const reconSettled = (world: object) => readingsOf(world).recon.settled;
export function reconChart<T>(world: object, current: T | null, selected: T | null) {
  const {settled, panel} = readingsOf(world).recon;
  return {area: settled ? selected ?? current : current, active: !settled, phase: panel.phase, progress: panel.progress};
}
export const torpedoTubes = (world: object) => ({...readingsOf(world).tubes});
export const earlyEndOffered = (world: object) => readingsOf(world).extraction.offered;
export const partialCredit = (world: object) => readingsOf(world).extraction.partialCredit;
export const extractionPrompt = (armed: boolean, world: object) =>
  ({...readingsOf(world).extraction[armed ? 'whenArmed' : 'whenDisarmed']});

export function partialSummary(world: {mission: string}): string {
  const summary = readingsOf(world).extraction.partialSummary;
  if (summary === null) throw new Error('Mission ' + world.mission + ' has no partial credit');
  return summary;
}

export function operationApproach(world: object) {
  const approach = readingsOf(world).operation.approach;
  return approach ? {...approach} : null;
}

export function operationConditions(world: object) {
  const conditions = readingsOf(world).operation.conditions;
  return conditions ? {...conditions} : null;
}

export const rescueCriteria = (world: object) => ({...readingsOf(world).operation.criteria});
