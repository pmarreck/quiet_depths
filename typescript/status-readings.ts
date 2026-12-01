// The status lines around the patrol: the pause button, the power status, the
// phone's boat resources, the service record and the message a station shows
// when its view is offline. elm/StatusLines.elm draws them.
import type {droneDeployReason} from './systems.ts';
import type {propulsion} from './power-plant.ts';
import {readingsOf} from './worker-readings.ts';

type Boat = Parameters<typeof droneDeployReason>[0];
type Powered = Parameters<typeof propulsion>[0] & {engine: string; depth: number; fuel: number};

export interface PauseReading {text: string; title: string; label: string; short: string}
// The pause button, with the key that pauses.
export function pauseReading(paused: boolean, key: string): PauseReading {
  return {text: (paused ? 'RESUME' : 'PAUSE') + ' · ' + key.toUpperCase(), title: 'Pause or resume [' + key + ']', label: paused ? 'Resume patrol' : 'Pause patrol', short: paused ? 'Resume' : 'Pause'};
}

// What drives the boat, and where the diesel's power goes.
export function powerStatus(s: Powered, _plant: ReturnType<typeof propulsion>): string {
  return readingsOf(s).plantDisplay.status;
}

// The phone's line of the boat's stores, power and the speed available.
export function boatResources(s: Powered & {battery: number; oxygen: number; silent: boolean; systems: {fuelTank: number; batteryBank: number}}, power: string): string {
  const ahead = readingsOf(s).plantDisplay.availableSpeed;
  return `FUEL ${Math.round(s.fuel)}/${Math.floor(s.systems.fuelTank)}% · BATTERY ${Math.round(s.battery)}/${Math.floor(s.systems.batteryBank)}% · OXYGEN ${Math.round(s.oxygen)}% · ${power} · ${ahead.toFixed(1)} kn available`;
}

export const serviceRecordText = (r: {ships: number; submarines: number; doubleHunts: number}) =>
  `${r.ships} ships sunk · ${r.submarines} submarines sunk · ${r.doubleHunts} two-submarine patrols`;

export interface ViewMessage {shown: boolean; headline: string; detail: string; keyHint: string; touchHint: string}
// The message an optical station shows when its view is offline: why, and what would bring it
// back. A lowered periscope names the key that raises it, or the button on a touch screen.
export function viewMessage(s: Boat & {depth: number; systems: {periscope: number}; drone: {mode: string; lostReason?: unknown}}, view: string, shown: boolean, mastKey: string): ViewMessage {
  const station = view === 'scope' || view === 'gun' || view === 'tower' ? view : 'drone';
  const message = readingsOf(s).viewMessages[station];
  return {shown, headline: message.headline, detail: message.detail,
    keyHint: message.mastHint ? `Press ${mastKey} to raise it.` : '', touchHint: message.touchHint};
}


export interface PingReading {face: string; key: string; enabled: boolean}
// The sonar's ping button: recharging with the seconds left, or ready with the key that pings.
export function pingReading(cooldown: number, key: string, enabled: boolean): PingReading {
  return cooldown > 0 ? {face: `RECHARGING ${Math.ceil(cooldown)}s`, key: '', enabled} : {face: 'ACTIVE PING ', key, enabled};
}
