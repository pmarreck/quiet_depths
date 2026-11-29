// The status lines around the patrol: the pause button, the power status, the
// phone's boat resources, the service record and the message a station shows
// when its view is offline. elm/StatusLines.elm draws them.
import {operatingFraction} from './equipment.ts';
import {droneDeployReason} from './systems.ts';
import {batteryOutput, dieselRoutingStatus, propulsion} from './power-plant.ts';

type Boat = Parameters<typeof droneDeployReason>[0];
type Powered = Parameters<typeof propulsion>[0] & {engine: string; depth: number; fuel: number};

export interface PauseReading {text: string; title: string; label: string; short: string}
// The pause button, with the key that pauses.
export function pauseReading(paused: boolean, key: string): PauseReading {
  return {text: (paused ? 'RESUME' : 'PAUSE') + ' · ' + key.toUpperCase(), title: 'Pause or resume [' + key + ']', label: paused ? 'Resume patrol' : 'Pause patrol', short: paused ? 'Resume' : 'Pause'};
}

// What drives the boat, and where the diesel's power goes.
export function powerStatus(s: Powered, plant: ReturnType<typeof propulsion>): string {
  const source = s.engine === 'diesel' ? (s.depth > 14 ? 'INTAKE SUBMERGED' : !s.fuel ? 'NO FUEL' : !plant.generator ? 'GENERATOR / FUEL OFFLINE' : s.depth <= 1 ? 'SURFACE DIESEL' : 'SNORKEL DIESEL')
    : batteryOutput(s) ? 'BATTERY POWER' : 'BATTERY UNAVAILABLE';
  return [source, dieselRoutingStatus(s, plant)].filter(Boolean).join(' · ');
}

// The phone's line of the boat's stores, power and the speed available.
export function boatResources(s: Powered & {battery: number; oxygen: number; silent: boolean; systems: {fuelTank: number; batteryBank: number}}, power: string): string {
  const ahead = propulsion(s).ahead;
  return `FUEL ${Math.round(s.fuel)}/${Math.floor(s.systems.fuelTank)}% · BATTERY ${Math.round(s.battery)}/${Math.floor(s.systems.batteryBank)}% · OXYGEN ${Math.round(s.oxygen)}% · ${power} · ${(s.silent ? Math.min(3, ahead) : ahead).toFixed(1)} kn available`;
}

export const serviceRecordText = (r: {ships: number; submarines: number; doubleHunts: number}) =>
  `${r.ships} ships sunk · ${r.submarines} submarines sunk · ${r.doubleHunts} two-submarine patrols`;

export interface ViewMessage {shown: boolean; headline: string; detail: string; keyHint: string; touchHint: string}
// The message an optical station shows when its view is offline: why, and what would bring it
// back. A lowered periscope names the key that raises it, or the button on a touch screen.
export function viewMessage(s: Boat & {depth: number; systems: {periscope: number}; drone: {mode: string; lostReason?: unknown}}, view: string, shown: boolean, mastKey: string): ViewMessage {
  const say = (headline: string, detail: string, keyHint = '', touchHint = '') => ({shown, headline, detail, keyHint, touchHint});
  if (view === 'gun') return say('DECK GUN OFFLINE', 'Surface fully to aim and fire the deck gun.');
  if (view === 'tower') return say('CONNING TOWER OFFLINE', 'Surface to view from the top of the conning tower.');
  if (view === 'scope') {
    if (!operatingFraction(s.systems.periscope)) return say('PERISCOPE OFFLINE', 'Flooded optics. The scope needs 20% condition to operate.');
    if (s.depth > 15) return say('PERISCOPE OFFLINE', 'Rise to 15 meters or less to look.');
    return say('PERISCOPE OFFLINE', 'The mast is lowered. ', `Press ${mastKey} to raise it.`, 'Choose Raise Scope to raise it.');
  }
  if (s.drone.mode === 'lost') return say('DRONE LOST', String(s.drone.lostReason ?? ''));
  if (['remote', 'return'].includes(s.drone.mode)) return say('ROV CAMERA OFFLINE', 'Remote helm and recall remain available.');
  return say('DRONE STOWED', droneDeployReason(s) || 'Deploy at ≤3 knots, down to 280 meters. Keep within 100 m.');
}

export interface PingReading {face: string; key: string; enabled: boolean}
// The sonar's ping button: recharging with the seconds left, or ready with the key that pings.
export function pingReading(cooldown: number, key: string, enabled: boolean): PingReading {
  return cooldown > 0 ? {face: `RECHARGING ${Math.ceil(cooldown)}s`, key: '', enabled} : {face: 'ACTIVE PING ', key, enabled};
}
