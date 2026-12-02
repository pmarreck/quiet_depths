import {rememberContactDisplay} from './contact-display-cache.js';
import {rememberEnvironment} from './environment-readings.js';
import {namedContract} from './page-shape.js';

// The worker's readings stay outside the saved patrol and replay digest.
export const workerReadingsShape = namedContract('readings');
const readings = new WeakMap();
const healthyElectrical = {blackout: false, critical: false, repairable: false};
export const electricalStatus = (world) => readings.get(world)?.electrical ?? healthyElectrical;
export function rememberReadings(world, value){
  const problems = workerReadingsShape.problems(value, '$');
  if (problems.length) throw new Error('Invalid worker readings: ' + problems.join('; '));
  const valid = value;
  rememberEnvironment(world, valid.environment);
  rememberContactDisplay(world, valid.contactDisplay);
  readings.set(world, valid);
}
export function readingsOf(world){
  const value = readings.get(world);
  if (!value) throw new Error('This patrol has no worker readings');
  return value;
}

export function objectiveState(world) {
  const objective = readingsOf(world).objective;
  if (!objective) throw new Error('This rescue has no mission site or station conditions');
  return {...objective};
}

export const patrolVictory = (world) => readingsOf(world).report.victory;

export function patrolReport(world, captain) {
  const details = readingsOf(world).report.details;
  if (details === null) throw new Error('Mission ' + world.mission + ' has no partial credit');
  return {
    ...details, captain,
    stamp: details.stamp ? {...details.stamp} : null,
    debrief: [...details.debrief],
    stats: details.stats.map(stat => ({...stat})),
  };
}

export const depthLimit = (world) => readingsOf(world).pressure.depthLimit;
export const pressureLevel = (world) => readingsOf(world).pressure.level;
export const getSoundings = (world, drone = false) => ({...readingsOf(world).soundings[drone ? 'drone' : 'boat']});
export const equipmentOutput = (world, key) =>
  readingsOf(world).equipment.outputs[key];
export const opticCondition = (world, station) => ({...readingsOf(world).equipment.optics[station]});
export const droneDeployReason = (world) => readingsOf(world).drone.deployReason;
export const droneStatus = (world) => ({...readingsOf(world).drone.status});
export const generatorOutput = (world) => readingsOf(world).plant.generator;
export const batteryOutput = (world) => readingsOf(world).plant.battery;
export const propulsion = (world) => ({...readingsOf(world).plant.propulsion});
export const dieselRoutingStatus = (world) => readingsOf(world).plant.routing;
export const crewOnAlert = (world, actionStations = true) => {
  const crew = readingsOf(world).crew;
  return actionStations ? crew.onAlert : crew.offDutyAlert;
};
export const crewPeriod = (world) => readingsOf(world).audio.period;
export const crewHushed = (world) => readingsOf(world).audio.hushed;
export const crewRestClear = (world) => readingsOf(world).audio.restClear;

export function transmissionNotice(world){
  const {scribbler, painter} = world.imagers;
  const variant = scribbler ? (painter ? 'both' : 'scribbler') : (painter ? 'painter' : 'off');
  return readingsOf(world).transmission[variant];
}

export const lampLit = (world) => readingsOf(world).lamp.lit;
export const copyPercent = (world) => readingsOf(world).lamp.copyPercent;
export const lampRange = (world) => readingsOf(world).lamp.range;
export const matchingBearing = (world) => readingsOf(world).lamp.pin?.contact ?? undefined;

export function reportRadius(world){
  const pin = readingsOf(world).lamp.pin;
  if (!pin) throw new Error('This worker world has no lamp pin');
  return pin.radius;
}

export function stationLamp(world){
  const selected = readingsOf(world).lamp.selected;
  let message;
  switch (selected) {
    case null: return world.convoy?.message === null ? null : undefined;
    case 'allied': message = world.alliedLamp?.message; break;
    case 'convoy': message = world.convoy?.message; break;
    default: { const unexpected= selected; throw new Error('Unknown lamp source: ' + unexpected); }
  }
  if (!message) throw new Error('The selected worker lamp has no message');
  return message;
}

export function signalHail(world){
  const text = readingsOf(world).lamp.hail;
  if (text === null) throw new Error('This worker lamp has no hail');
  return text;
}

export const reconStatus = (world) => ({...readingsOf(world).recon.panel});
export const reconFootprint = (world) => readingsOf(world).recon.footprint;
export const reconSettled = (world) => readingsOf(world).recon.settled;
export function reconChart(world, current, selected) {
  const {settled, panel} = readingsOf(world).recon;
  return {area: settled ? selected ?? current : current, active: !settled, phase: panel.phase, progress: panel.progress};
}
export const torpedoTubes = (world) => ({...readingsOf(world).tubes});
export const earlyEndOffered = (world) => readingsOf(world).extraction.offered;
export const partialCredit = (world) => readingsOf(world).extraction.partialCredit;
export const extractionPrompt = (armed, world) =>
  ({...readingsOf(world).extraction[armed ? 'whenArmed' : 'whenDisarmed']});

export function partialSummary(world){
  const summary = readingsOf(world).extraction.partialSummary;
  if (summary === null) throw new Error('Mission ' + world.mission + ' has no partial credit');
  return summary;
}

export function operationApproach(world) {
  const approach = readingsOf(world).operation.approach;
  return approach ? {...approach} : null;
}

export function operationConditions(world) {
  const conditions = readingsOf(world).operation.conditions;
  return conditions ? {...conditions} : null;
}

export const rescueCriteria = (world) => ({...readingsOf(world).operation.criteria});
