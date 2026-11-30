// The readings the page sends its Elm panels each frame. Each interface mirrors
// the Reading record that its Elm view decodes. The figures are formatted here,
// exactly as the page wrote them before those panels moved to Elm; the views
// decide what the measurements mean.
import {clamp, separation, distance, bearing} from './mechanics.ts';
import {wrapHeading} from './controls.ts';
import {isSurfaced} from './vehicle-status.ts';
import {conditionLabel, SYSTEM_NAMES, DRONE_PARTS} from './equipment.ts';
import {droneDeployReason} from './systems.ts';
import {suspicionLabel} from './suspicion.ts';
import {torpedoTubes} from './torpedo-tubes.ts';
import {armingTime, firingBearing} from './combat.ts';
import {operatingFraction} from './equipment.ts';
import {throttlePercent, SURFACE_KNOTS} from './power-plant.ts';
import type {World} from './patrol-world.ts';
import type {AudioStatus} from './audio.ts';

/** A heading as three whole degrees, 000 to 359. */
export const deg = (n: number) => String(Math.round(wrapHeading(n)) % 360).padStart(3, '0');

export interface Preset {label: string; value: number}
export interface AxisReading {
  value: string; sublabel: string; sublabelColor: string; min: number; max: number; step: number;
  requested: number; actual: number; actualPercent: number; valueText: string; ariaLabel: string;
  act: string; req: string; enabled: boolean; presets: Preset[];
}
/** The boat's helm, or the drone's while it is being piloted. */
export interface Helm {heading: number; targetHeading: number; depth: number; targetDepth: number; speed: number; targetSpeed: number}

export const depthPresets: Preset[] = [{label: 'SURFACE', value: 0}, {label: 'SCOPE', value: 12}, {label: 'DIVE', value: 90}];

export function headingReading(v: Helm, enabled: boolean): AxisReading {
  return {value: deg(v.heading), sublabel: '', sublabelColor: '', min: 0, max: 359.9, step: .1, requested: v.targetHeading, actual: v.heading,
    actualPercent: clamp(v.heading / 359.9 * 100, 0, 100), valueText: `Actual ${v.heading.toFixed(1)}; requested ${v.targetHeading.toFixed(1)}`,
    ariaLabel: 'Requested heading', act: `ACT ${deg(v.heading)}°`, req: `REQ ${deg(v.targetHeading)}°`, enabled, presets: []};
}

export function depthReading(v: Helm, drone: boolean, enabled: boolean): AxisReading {
  return {value: String(Math.round(v.depth)), sublabelColor: '',
    sublabel: isSurfaced(v) ? 'SURFACED' : drone ? 'ROV' : v.depth <= 15 ? 'SCOPE' : v.depth > 220 ? 'STRAIN' : 'SUBMERGED',
    min: 0, max: 280, step: 1, requested: v.targetDepth, actual: v.depth, actualPercent: clamp(v.depth / 280 * 100, 0, 100),
    valueText: `Actual ${v.depth.toFixed(1)}; requested ${v.targetDepth.toFixed(1)}`, ariaLabel: 'Requested depth',
    act: `ACT ${v.depth.toFixed(0)} m`, req: `REQ ${v.targetDepth.toFixed(0)} m`, enabled, presets: depthPresets};
}

/** The boat's speed axis is a throttle; the drone's is a requested speed. */
export function speedReading(v: Helm, drone: boolean, noise: number, enabled: boolean): AxisReading {
  const lo = drone ? -3 : -4, hi = drone ? 10 : 17, throttle = Math.round(throttlePercent(v.targetSpeed));
  // The boat's tick reaches the top of the rail at full surface speed.
  const tick = !drone && v.speed > 0 ? v.speed * 17 / SURFACE_KNOTS : v.speed;
  return {value: v.speed.toFixed(1), sublabel: drone ? (v.speed < 0 ? 'ASTERN' : 'ROV') : noise < 28 ? 'QUIET' : noise < 55 ? 'AUDIBLE' : 'LOUD',
    sublabelColor: !drone && noise > 55 ? 'var(--red)' : 'var(--green)', min: lo, max: hi, step: .1, requested: v.targetSpeed, actual: v.speed,
    actualPercent: clamp((tick - lo) / (hi - lo) * 100, 0, 100),
    valueText: drone ? `Actual ${v.speed.toFixed(1)}; requested ${v.targetSpeed.toFixed(1)}` : throttle + '% throttle, actual ' + v.speed.toFixed(1) + ' knots',
    ariaLabel: drone ? 'Requested ROV speed' : 'Submarine throttle', act: `ACT ${v.speed.toFixed(1)} kn`,
    req: drone ? 'REQ ' + v.targetSpeed.toFixed(1) + ' kn' : 'THR ' + throttle + '%', enabled, presets: []};
}

export interface SoundingsReading {drone: boolean; belowKeel: number; belowKeelText: string; waterDepthText: string; windText: string}

export function soundingsReading(seabed: {belowKeel: number; waterDepth: number}, drone: boolean, wind: number): SoundingsReading {
  return {drone, belowKeel: seabed.belowKeel, belowKeelText: seabed.belowKeel.toFixed(0) + ' m',
    waterDepthText: seabed.waterDepth > 0 ? seabed.waterDepth.toFixed(0) + ' m' : 'LAND', windText: Math.round(wind) + ' km/h WIND'};
}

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
  const systems = s.systems as Record<string, number>, limits = s.repairLimits as Record<string, number>;
  return {hull: Number(s.hull), hullText: String(Math.round(s.hull)),
    hullLimits: 'Outer hull ' + Math.floor(s.outerHull) + '% · Pressure hull ' + conditionLabel(s.hull, limits.hull, false) + ' · Depth limit ' + limit + ' m',
    outerHull: Number(s.outerHull), flood: Number(s.flood), floodText: s.flood > 0 ? s.flood.toFixed(1) : '', waterText: s.flood > 0 ? s.water.toFixed(1) : '',
    fuelFire: !!s.fuelFire, fuelLeak: !!s.fuelLeak, repair: Number(s.repair), systemConditions: Object.values(systems).map(Number),
    subsystems: Object.entries(SYSTEM_NAMES).map(([key, name]) => ({name, condition: Number(systems[key]), label: String(conditionLabel(systems[key], limits[key], key !== 'crew'))})),
    ballast: Number(s.ballast), ballastText: Math.abs(s.ballast * 100).toFixed(0), verticalText: s.verticalSpeed.toFixed(2), rpmText: Number(s.propRpm).toFixed(0),
    cavitation: Number(s.cavitation), repairEnabled};
}

export interface DroneBayReading {mode: string; charge: string; parts: {name: string; label: string}[]; lostReason: string; deployReason: string; link: string; buoyancy: string}

/** The deploy reason is worked out only for a stowed drone and the link only for
 * one outside, as before. A missing lost reason reads as blank, as textContent did. */
export function droneBayReading(s: World): DroneBayReading {
  const d = s.drone, outside = d.mode !== 'lost' && d.mode !== 'stowed';
  const limits = d.repairLimits as Record<string, number>;
  return {mode: String(d.mode), charge: String(Math.round(d.battery)),
    parts: DRONE_PARTS.map(key => ({name: key.toUpperCase(), label: String(conditionLabel(d[key], limits[key], key !== 'hull'))})),
    lostReason: d.mode === 'lost' ? String(d.lostReason ?? '') : '', deployReason: d.mode === 'stowed' ? droneDeployReason(s) : '',
    link: outside ? String(Math.round(separation(s, d))) : '', buoyancy: outside ? String(Math.round(d.buoyancy)) : ''};
}

export interface StationReading {bottomed: boolean; surfaced: boolean; depth: number; silent: boolean; weather: string; time: string}

/** `clock` is the simulated time of day as HHMM. */
export function stationReading(s: {bottomed?: unknown; depth: number; silent?: unknown}, env: {phase: string; weather: string; seaState: number; date: string}, clock: string): StationReading {
  return {bottomed: !!s.bottomed, surfaced: isSurfaced(s), depth: Number(s.depth), silent: !!s.silent,
    weather: env.phase + ' · ' + env.weather + ' · SEA ' + env.seaState, time: env.date + ' · ' + clock + 'Z'};
}

export interface LogEntryReading {key: string; kind: string; time: string; text: string}
export interface LogReading {count: string; entries: LogEntryReading[]}

/** Patrol time as minutes and seconds, each at least two digits. */
export const logTime = (t: number) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');

/** `keyOf` gives each event object a lasting key, so its row survives new entries.
 * A missing kind or text reads as the class and textContent showed it. */
export function logReading(events: {t: number; kind?: unknown; text?: unknown}[], keyOf: (event: object) => number): LogReading {
  return {count: String(events.length).padStart(2, '0'),
    entries: events.map(e => ({key: String(keyOf(e)), kind: String(e.kind), time: logTime(e.t), text: String(e.text ?? '')}))};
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

export interface FooterReading {show: boolean; alert: number; alertText: string; noiseText: string; clearanceText: string}

export function footerReading(s: {difficulty: {showSuspicion?: unknown}; alert: number; ships: readonly {tracking?: string | null}[]; noise: number}, belowKeel: number): FooterReading {
  return {show: !!s.difficulty.showSuspicion, alert: Number(s.alert), alertText: suspicionLabel(s.alert, s.ships).toUpperCase() + ' ' + Math.round(s.alert) + '%',
    noiseText: 'SELF NOISE ' + Math.round(s.noise) + ' dB', clearanceText: 'KEEL CLEARANCE ' + Math.round(belowKeel) + ' m'};
}

export interface ResourceReading {gauges: {key: 'battery' | 'oxygen' | 'fuel'; level: number; text: string}[]}

/** A damaged battery bank or fuel tank shows its remaining capacity after the level. */
export function resourceReading(s: {battery: number; oxygen: number; fuel: number; systems: {batteryBank: number; fuelTank: number}}): ResourceReading {
  const capacity = (condition: number) => condition < 100 ? ' / ' + Math.floor(condition) : '';
  return {gauges: [
    {key: 'battery', level: Number(s.battery), text: Math.round(s.battery) + capacity(s.systems.batteryBank) + '%'},
    {key: 'oxygen', level: Number(s.oxygen), text: Math.round(s.oxygen) + '%'},
    {key: 'fuel', level: Number(s.fuel), text: Math.round(s.fuel) + capacity(s.systems.fuelTank) + '%'},
  ]};
}

type TorpedoTarget = Parameters<typeof firingBearing>[1] & {side?: unknown; probableSide?: unknown; identified?: unknown; military?: unknown};
export interface TorpedoReading {
  torps: string; tubes: {key: 'port' | 'starboard'; name: string; offline: boolean; remaining: number | null}[]; runSetting: number; runText: string;
  target: {side: string; probableSide: string; identified: boolean; military: boolean; bearing: string} | null; running: string;
}

export function torpedoReading(s: Parameters<typeof torpedoTubes>[0] & {systems: {tubes: number}; runSetting: number; time: number; x: number; y: number;
  projectiles: {owner?: string; age: number; lock?: unknown; heading: number}[]}, target: TorpedoTarget | undefined): TorpedoReading {
  const tubes = torpedoTubes(s), offline = !operatingFraction(s.systems.tubes);
  return {torps: s.torps + ' ABOARD', tubes: (['port', 'starboard'] as const).map(key => ({key, name: key === 'port' ? 'Port' : 'Starboard', offline, remaining: tubes[key]})),
    runSetting: Number(s.runSetting), runText: (s.runSetting / 1000).toFixed(2) + ' km',
    target: target ? {side: String(target.side ?? ''), probableSide: String(target.probableSide ?? ''), identified: !!target.identified, military: !!target.military, bearing: deg(firingBearing(s, target))} : null,
    running: s.projectiles.filter(p => p.owner === 'player').map((p, i) => `TORP ${i + 1} · ${p.age < armingTime(s) ? 'ARMING' : p.lock ? 'SONAR TRACK' : 'SEARCHING'} · ${deg(p.heading)}°`).join(' / ')};
}

// The line under the view at each station, worded for that station: a
// station left out of STATION_HINTS fails to type-check. `active` is
// whether the station's feed works; `archived`, how many photographs the
// archive holds. The orbit camera hides the line.
export type Station = 'scope' | 'sonar' | 'chart' | 'drone' | 'tower' | 'gun' | 'photos';
const STATION_HINTS: Record<Station, (active: boolean, archived: number) => string> = {
  scope: active => active ? 'DRAG TO ROTATE SCOPE · WHEEL TO ZOOM' : 'NO OPTICAL SIGNAL',
  sonar: () => 'BOW AT TOP · CONTACT BEARINGS RELATIVE TO HULL',
  chart: () => 'DRAG TO PAN · WHEEL TO ZOOM · CLICK TO PLOT',
  drone: active => active ? 'CAMERA FIXED TO ROV NOSE' : 'NO DRONE SIGNAL',
  tower: () => 'DRAG TO LOOK AROUND / DOWN · WHEEL FOR BINOCULARS',
  gun: () => 'DRAG TO AIM · HOLD FIRE / J · WATERLINE HITS CAUSE FLOODING',
  photos: (_, archived) => archived ? 'SELECT A PHOTOGRAPH TO ENLARGE · NEWEST FIRST' : 'NO PHOTOGRAPHS ARCHIVED',
};
export function stationHint(view: string, active: boolean, archived: number): string {
  return Object.hasOwn(STATION_HINTS, view) ? STATION_HINTS[view as Station](active, archived) : '';
}

export type OrderAxis = 'heading' | 'depth' | 'speed';
export interface OrderSheetReading {
  open: boolean; axis: string; title: string; min: number; max: number; step: number; requested: number; actual: string; presets: boolean;
}
// The exact helm order sheet for `axis`, or a closed one: its title, the limits of its
// field and slider, the requested value in the sheet's units (the sub's speed as throttle
// percent, the ROV's in knots), the actual figure, and whether it holds the speed presets.
export function orderSheetReading(axis: OrderAxis | null, v: Helm, drone: boolean, noise: number): OrderSheetReading {
  if (!axis) return {open: false, axis: '', title: 'HELM ORDER', min: 0, max: 0, step: 1, requested: 0, actual: '', presets: false};
  const throttle = axis === 'speed' && !drone;
  const limits = axis === 'heading' ? headingReading(v, true) : axis === 'depth' ? depthReading(v, drone, true) : speedReading(v, drone, noise, true);
  const requested = throttle ? Math.round(throttlePercent(v.targetSpeed)) : {heading: v.targetHeading, depth: v.targetDepth, speed: v.targetSpeed}[axis];
  return {open: true, axis, title: throttle ? 'SUB THROTTLE (%)' : (drone ? 'ROV ' : 'SUB ') + axis.toUpperCase() + ' ORDER',
    min: throttle ? -100 : limits.min, max: throttle ? 100 : limits.max, step: throttle ? 1 : limits.step, requested,
    actual: 'ACTUAL ' + v[axis].toFixed(1) + (throttle ? ' kn · THROTTLE ' + requested + '%' : ' · REQUESTED ' + requested.toFixed(1)), presets: axis === 'speed'};
}

export interface SoundToggleReading { on: boolean; audio: {name: string; value: string}[] }
// The sound toggle: on or off, and the audio status it carries as data attributes for
// inspection (the audio context's state, the engines and effects playing, and the last
// sound received, when there is one). A receipt without a type leaves that attribute off.
export function soundToggleReading(on: boolean, status: AudioStatus | null): SoundToggleReading {
  if (!status) return {on, audio: []};
  const audio: [string, string | undefined][] = [['audio-context', status.context], ['engine-sources', String(status.engines)], ['effects', String(status.effects)]];
  const last = status.last;
  if (last) audio.push(['last-acoustic', last.type], ['last-delay', last.delay.toFixed(3)], ['last-gain', (last.currentGain ?? last.gain).toFixed(4)], ['last-cutoff', (last.currentCutoff ?? last.cutoff).toFixed(0)]);
  return {on, audio: audio.flatMap(([name, value]) => value === undefined ? [] : [{name, value}])};
}
