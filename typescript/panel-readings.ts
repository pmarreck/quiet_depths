// The readings the page sends its Elm panels each frame. Each interface mirrors
// the Reading record that its Elm view decodes. The figures are formatted here,
// exactly as the page wrote them before those panels moved to Elm; the views
// decide what the measurements mean.
import {separation, distance, bearing} from './mechanics.ts';
import {wrapHeading} from './controls.ts';
import {equipmentOutput, SYSTEM_NAMES, SYSTEM_KEYS, DRONE_PARTS} from './equipment.ts';
import {droneDeployReason} from './systems.ts';
import {torpedoTubes} from './torpedo-tubes.ts';
import {armingTime, firingBearing} from './combat.ts';
import {readingsOf} from './worker-readings.ts';
import type {World} from './patrol-world.ts';

/** A heading as three whole degrees, 000 to 359. */
export const deg = (n: number) => String(Math.round(wrapHeading(n)) % 360).padStart(3, '0');

export interface Subsystem {name: string; condition: number; label: string}
export interface BoatReading {
  hull: number; hullText: string; hullLimits: string; outerHull: number; flood: number; floodText: string; waterText: string;
  fuelFire: boolean; fuelLeak: boolean; repair: number; systemConditions: number[]; subsystems: Subsystem[];
  ballast: number; ballastText: string; verticalText: string; rpmText: string; cavitation: number; repairEnabled: boolean;
}
type Boat = Pick<World, 'hull' | 'outerHull' | 'flood' | 'water' | 'fuelFire' | 'fuelLeak' | 'repair' | 'systems' | 'repairLimits' | 'ballast' | 'verticalSpeed' | 'propRpm' | 'cavitation'>;

/** Number() keeps each comparison the Elm view makes exactly as JavaScript made
 * it, even for a missing field; the flooding figures are formatted only while
 * the boat is flooding, as before. */
export function boatReading(s: Boat, limit: number, repairEnabled: boolean): BoatReading {
  const systems = s.systems as Record<string, number>, equipment = readingsOf(s).equipment;
  return {hull: Number(s.hull), hullText: String(Math.round(s.hull)),
    hullLimits: 'Outer hull ' + Math.floor(s.outerHull) + '% · Pressure hull ' + equipment.hullLabel + ' · Depth limit ' + limit + ' m',
    outerHull: Number(s.outerHull), flood: Number(s.flood), floodText: s.flood > 0 ? s.flood.toFixed(1) : '', waterText: s.flood > 0 ? s.water.toFixed(1) : '',
    fuelFire: !!s.fuelFire, fuelLeak: !!s.fuelLeak, repair: Number(s.repair), systemConditions: Object.values(systems).map(Number),
    subsystems: SYSTEM_KEYS.map(key => ({name: SYSTEM_NAMES[key], condition: Number(systems[key]), label: equipment.systemLabels[key]})),
    ballast: Number(s.ballast), ballastText: Math.abs(s.ballast * 100).toFixed(0), verticalText: s.verticalSpeed.toFixed(2), rpmText: Number(s.propRpm).toFixed(0),
    cavitation: Number(s.cavitation), repairEnabled};
}

export interface DroneBayReading {mode: string; charge: string; parts: {name: string; label: string}[]; lostReason: string; deployReason: string; link: string; buoyancy: string}

/** The deploy reason is worked out only for a stowed drone and the link only for
 * one outside, as before. A missing lost reason reads as blank, as textContent did. */
export function droneBayReading(s: World): DroneBayReading {
  const d = s.drone, outside = d.mode !== 'lost' && d.mode !== 'stowed';
  const equipment = readingsOf(s).equipment;
  return {mode: String(d.mode), charge: String(Math.round(d.battery)),
    parts: DRONE_PARTS.map(key => ({name: key.toUpperCase(), label: equipment.droneLabels[key]})),
    lostReason: d.mode === 'lost' ? String(d.lostReason ?? '') : '', deployReason: d.mode === 'stowed' ? droneDeployReason(s) : '',
    link: outside ? String(Math.round(separation(s, d))) : '', buoyancy: outside ? String(Math.round(d.buoyancy)) : ''};
}

export interface MissionReading {
  missionType: string; missionName: string; short: string; pickup: boolean; returning: boolean; convoy: boolean;
  objectiveLabel: string; objectiveText: string; objectiveProgress: string; homeDistance: string;
}

/** Missions whose extraction phase does not bring the boat home. */
const STAYS_OUT = ['tiebreaker', 'seek-and-destroy-sub', 'seek-and-destroy', 'intercept', 'big-kahuna'];

export function missionReading(s: {mission: string; convoy?: unknown; x: number; y: number; home: {x: number; y: number}}, m: {type: string; name: string; short: string},
  objective: {label: string; text: string; progress: string}, extract: boolean, pickup: boolean): MissionReading {
  return {missionType: String(m.type), missionName: String(m.name), short: String(m.short), pickup, returning: extract && !STAYS_OUT.includes(s.mission), convoy: !!s.convoy,
    objectiveLabel: String(objective.label), objectiveText: String(objective.text), objectiveProgress: String(objective.progress),
    homeDistance: s.mission === 'tiebreaker' && !extract ? 'Awaiting fleet clearance' : (distance(s, s.home) / 1000).toFixed(1) + ' km · ' + deg(bearing(s, s.home)) + '°'};
}

export interface OperationReading {operation: boolean; survey: boolean; completed: boolean; underway: boolean; range: string; advice: string}

/** The range reads unconfirmed until a searched-for site is located, and adds
 * the casualty's hull once the site is known. */
export function operationReading(s: {mission: string; x: number; y: number; operation?: {active?: unknown; completed?: unknown} | null;
  site?: {x: number; y: number; hull: number} | null; search?: {located: boolean} | null}, advice: string): OperationReading {
  const range = s.site ? (s.search && !s.search.located ? 'POSITION UNCONFIRMED' : Math.round(distance(s, s.site)) + ' M') : '';
  return {operation: !!s.operation, survey: s.mission === 'survey', completed: !!s.operation?.completed, underway: !!s.operation?.active,
    range: range + (s.site && (!s.search || s.search.located) ? ' · Hull ' + Math.ceil(s.site.hull) + '%' : ''), advice: String(advice)};
}

type TorpedoTarget = Parameters<typeof firingBearing>[1] & {side?: unknown; probableSide?: unknown; identified?: unknown; military?: unknown};
export interface TorpedoReading {
  torps: string; tubes: {key: 'port' | 'starboard'; name: string; offline: boolean; remaining: number | null}[]; runSetting: number; runText: string;
  target: {side: string; probableSide: string; identified: boolean; military: boolean; bearing: string} | null; running: string;
}

export function torpedoReading(s: Parameters<typeof torpedoTubes>[0] & {systems: {tubes: number}; runSetting: number; time: number; x: number; y: number;
  projectiles: {owner?: string; age: number; lock?: unknown; heading: number}[]}, target: TorpedoTarget | undefined): TorpedoReading {
  const tubes = torpedoTubes(s), offline = !equipmentOutput(s,'tubes');
  return {torps: s.torps + ' ABOARD', tubes: (['port', 'starboard'] as const).map(key => ({key, name: key === 'port' ? 'Port' : 'Starboard', offline, remaining: tubes[key]})),
    runSetting: Number(s.runSetting), runText: (s.runSetting / 1000).toFixed(2) + ' km',
    target: target ? {side: String(target.side ?? ''), probableSide: String(target.probableSide ?? ''), identified: !!target.identified, military: !!target.military, bearing: deg(firingBearing(s, target))} : null,
    running: s.projectiles.filter(p => p.owner === 'player').map((p, i) => `TORP ${i + 1} · ${p.age < armingTime(s) ? 'ARMING' : p.lock ? 'SONAR TRACK' : 'SEARCHING'} · ${deg(p.heading)}°`).join(' / ')};
}
