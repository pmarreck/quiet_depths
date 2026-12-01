import type {PagePatrol} from './page-patrol.ts';
// The page's asynchronous entry to the Elm simulation. The adapter must be
// installed before play; a missing worker is an error, never a second engine.
import type {ElmSimulation, FrameInput} from './elm-simulation.ts';
import type {PlayRecorder} from './play-recording.ts';
import type {World} from './patrol-world.ts';

export type {FrameInput};

let elm: ElmSimulation | null = null;
// Installs the worker adapter; null disconnects it. To record play under Elm, the adapter must have been
// made with the recorder as its `reports` (see elm-simulation.ts).
export function useElmSimulation(simulation: ElmSimulation | null): void {
  elm = simulation;
}
export const elmSimulationActive = (): boolean => elm !== null;

let recorder: PlayRecorder | null = null;

// Records every call the page makes, for the replay tests, or stops with
// null (see play-recording.ts).
export function recordPlay(r: PlayRecorder | null): void {
  recorder?.setReporting(false);
  recorder = r;
  recorder?.setReporting(true);
}

const run = <T>(name: string, s: World | null, args: unknown[], job: (e: ElmSimulation) => Promise<T>): Promise<T> => {
  const current = elm;
  if (!current) return Promise.reject(new Error('The Elm simulation has not started'));
  try { return recorder ? recorder.callAsync(name, s, args, () => job(current)) : job(current); }
  catch (error) { return Promise.reject(error); }
};

type Options = {timeOfDay?: string; weather?: string; changing?: boolean; difficulty?: unknown};
type Point = {x: number; y: number; vx?: number; vy?: number; altitude?: number};

export const createGame = (mission = 'recon', seed = 19830604, options: Options = {}): Promise<PagePatrol> =>
  run('createGame', null, [mission, seed, options], e => e.create(mission, seed, options as Record<string, unknown>));
export const restore = (raw: string | null): Promise<PagePatrol | null> => run('restore', null, [raw], e => e.restore(raw));
export const step = (s: World, dt: number, input: FrameInput = {}): Promise<void> => {
  // The recorder keeps the frame's values, not the page's hooks.
  const {beforeTicks, ...frame} = input, {afterTick: _, ...recorded} = frame;
  return run('step', s, [dt, recorded], e => e.step(s, dt, input));
};
export const ping = (s: World): Promise<boolean> => run('ping', s, [], e => e.act(s, {kind: 'ping'}) as Promise<boolean>);
export const photograph = (s: World, look: number): Promise<boolean> =>
  run('photograph', s, [look], e => e.act(s, {kind: 'photograph', look}) as Promise<boolean>);
export const fire = (s: World, id: string): Promise<boolean> => run('fire', s, [id], e => e.act(s, {kind: 'fire', id}) as Promise<boolean>);
export const decoy = (s: World): Promise<boolean> => run('decoy', s, [], e => e.act(s, {kind: 'decoy'}) as Promise<boolean>);
export const deployDrone = (s: World): Promise<boolean> => run('deployDrone', s, [], e => e.act(s, {kind: 'deployDrone'}) as Promise<boolean>);
export const recallDrone = (s: World): Promise<void> => run('recallDrone', s, [], e => e.act(s, {kind: 'recallDrone'}).then(() => undefined));
export const log = (s: World, text: string, logKind?: string): Promise<void> =>
  run('log', s, [text, logKind], e => e.act(s, {kind: 'log', text, logKind}).then(() => undefined));
export const fireDeckGun = (s: World, aim: {bearing: number; elevation: number}): Promise<boolean> =>
  run('fireDeckGun', s, [aim], e => e.act(s, {kind: 'fireDeckGun', bearing: aim.bearing, elevation: aim.elevation}) as Promise<boolean>);
export const aimGunAt = (s: World, point: Point): Promise<void> =>
  run('aimGunAt', s, [point], e => e.act(s, {kind: 'aimGunAt', ...point}).then(() => undefined));
export const orderScope = (s: World, raised: boolean): Promise<void> =>
  run('orderScope', s, [raised], e => e.act(s, {kind: 'orderScope', raised}).then(() => undefined));
export const requestRecon = (s: World, area: {x: number; y: number; size: number}): Promise<boolean> =>
  run('requestRecon', s, [area], e => e.act(s, {kind: 'requestRecon', area}) as Promise<boolean>);
export const startRescue = (s: World): Promise<boolean> => run('startRescue', s, [], e => e.act(s, {kind: 'startRescue'}) as Promise<boolean>);
export const dronePhotograph = (s: World): Promise<{ok: boolean; text: string}> =>
  run('dronePhotograph', s, [], e => e.act(s, {kind: 'dronePhotograph'}) as Promise<{ok: boolean; text: string}>);
export const endPatrolEarly = (s: World): Promise<'partial' | 'withdrawn' | null> =>
  run('endPatrolEarly', s, [], e => e.act(s, {kind: 'endPatrolEarly'}) as Promise<'partial' | 'withdrawn' | null>);

export type EmergencyOrder = 'blowBallast' | 'startEmergencyDiesel' | 'repairElectrical';
export const emergency = (s: World, order: EmergencyOrder): Promise<boolean> =>
  run('emergency', s, [order], e => e.act(s, {kind: order}) as Promise<boolean>);
