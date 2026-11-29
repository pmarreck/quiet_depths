// The simulation the page drives. The TypeScript simulation runs it unless
// the page hands over the Elm worker's adapter with `useElmSimulation`;
// then each function here routes there instead, with the same signature and
// result, so the page's code reads the same either way.
//
// Every function is asynchronous in both modes: it resolves with its result
// once the simulation has applied it to the patrol object, and the page acts
// on the result then. The TypeScript applies each call at once, so its
// patrol changes before the call returns; the worker's changes arrive with
// its reply, in the page's own order (see elm-simulation.ts).
import * as typed from './sim.ts';
import {fireDeckGun as typedFireDeckGun, aimGunAt as typedAimGunAt} from './combat.ts';
import {orderScope as typedOrderScope} from './periscope.ts';
import {requestRecon as typedRequestRecon} from './recon.ts';
import {startRescue as typedStartRescue, dronePhotograph as typedDronePhotograph} from './operation.ts';
import {endPatrolEarly as typedEndPatrolEarly} from './early-end.ts';
import type {ElmSimulation, FrameInput} from './elm-simulation.ts';
import type {PlayRecorder} from './play-recording.ts';
import type {World} from './patrol-world.ts';

export type {FrameInput};

let elm: ElmSimulation | null = null;
// Routes the page's simulation to the Elm worker's adapter, or back to the
// TypeScript with null. To record play under Elm, the adapter must have been
// made with the recorder as its `reports` (see elm-simulation.ts).
export function useElmSimulation(simulation: ElmSimulation | null): void {
  elm = simulation;
}
export const elmSimulationActive = (): boolean => elm !== null;

let recorder: PlayRecorder | null = null;

// Records every call the page makes, for the replay tests, or stops with
// null (see play-recording.ts).
export function recordPlay(r: PlayRecorder | null): void {
  recorder = r;
}

// Runs a TypeScript call at once, delivering its result or failure as the
// worker's would be delivered; `name`, `s` and `args` are for the recorder.
const typedCall = <T>(name: string, s: World | null, args: unknown[], job: () => T): Promise<T> => {
  try { return Promise.resolve(recorder ? recorder.call(name, s, args, job) : job()); } catch (e) { return Promise.reject(e); }
};
// Runs one call on whichever simulation runs the patrol, recorded when play
// is: the TypeScript's at once, the Elm worker's through its adapter, which
// reports the orders it sends and the world it gets back. A recording keeps
// the call by `name` and `args`, as a replay makes it, in either mode.
const run = <T>(name: string, s: World | null, args: unknown[], typedJob: () => T, elmJob: (e: ElmSimulation) => Promise<T>): Promise<T> => {
  if (!elm) return typedCall(name, s, args, typedJob);
  const e = elm;
  return recorder ? recorder.callAsync(name, s, args, () => elmJob(e)) : elmJob(e);
};

type Options = Parameters<typeof typed.createGame>[2];
type Point = {x: number; y: number; vx?: number; vy?: number; altitude?: number};

export const createGame = (mission = 'recon', seed = 19830604, options: Options = {}): Promise<World> =>
  run('createGame', null, [mission, seed, options], () => typed.createGame(mission, seed, options), e => e.create(mission, seed, options as Record<string, unknown>));
export const restore = (raw: string): Promise<World | null> => run('restore', null, [raw], () => typed.restore(raw), e => e.restore(raw));
export const step = (s: World, dt: number, input: FrameInput = {}): Promise<void> => {
  // The recorder keeps the frame's values, not the page's hooks.
  const {beforeTicks, ...frame} = input, {afterTick: _, ...recorded} = frame;
  return run('step', s, [dt, recorded], () => {
    beforeTicks?.(s);
    typed.step(s, dt, frame);
  }, e => e.step(s, dt, input));
};
export const ping = (s: World): Promise<boolean> => run('ping', s, [], () => typed.ping(s), e => e.act(s, {kind: 'ping'}) as Promise<boolean>);
export const photograph = (s: World, look: number): Promise<boolean> =>
  run('photograph', s, [look], () => typed.photograph(s, look), e => e.act(s, {kind: 'photograph', look}) as Promise<boolean>);
export const fire = (s: World, id: string): Promise<boolean> => run('fire', s, [id], () => typed.fire(s, id), e => e.act(s, {kind: 'fire', id}) as Promise<boolean>);
export const decoy = (s: World): Promise<boolean> => run('decoy', s, [], () => typed.decoy(s), e => e.act(s, {kind: 'decoy'}) as Promise<boolean>);
export const deployDrone = (s: World): Promise<boolean> => run('deployDrone', s, [], () => typed.deployDrone(s), e => e.act(s, {kind: 'deployDrone'}) as Promise<boolean>);
export const recallDrone = (s: World): Promise<void> => run('recallDrone', s, [], () => typed.recallDrone(s), e => e.act(s, {kind: 'recallDrone'}).then(() => undefined));
export const log = (s: World, text: string, logKind?: string): Promise<void> =>
  run('log', s, [text, logKind], () => typed.log(s, text, logKind), e => e.act(s, {kind: 'log', text, logKind}).then(() => undefined));
export const fireDeckGun = (s: World, aim: {bearing: number; elevation: number}): Promise<boolean> =>
  run('fireDeckGun', s, [aim], () => typedFireDeckGun(s, aim), e => e.act(s, {kind: 'fireDeckGun', bearing: aim.bearing, elevation: aim.elevation}) as Promise<boolean>);
export const aimGunAt = (s: World, point: Point): Promise<void> =>
  run('aimGunAt', s, [point], () => typedAimGunAt(s, point), e => e.act(s, {kind: 'aimGunAt', ...point}).then(() => undefined));
export const orderScope = (s: World, raised: boolean): Promise<void> =>
  run('orderScope', s, [raised], () => typedOrderScope(s, raised), e => e.act(s, {kind: 'orderScope', raised}).then(() => undefined));
export const requestRecon = (s: World, area: {x: number; y: number; size: number}): Promise<boolean> =>
  run('requestRecon', s, [area], () => typedRequestRecon(s, area), e => e.act(s, {kind: 'requestRecon', area}) as Promise<boolean>);
export const startRescue = (s: World): Promise<boolean> => run('startRescue', s, [], () => typedStartRescue(s), e => e.act(s, {kind: 'startRescue'}) as Promise<boolean>);
export const dronePhotograph = (s: World): Promise<{ok: boolean; text: string}> =>
  run('dronePhotograph', s, [], () => typedDronePhotograph(s), e => e.act(s, {kind: 'dronePhotograph'}) as Promise<{ok: boolean; text: string}>);
export const endPatrolEarly = (s: World): Promise<'partial' | 'withdrawn' | null> =>
  run('endPatrolEarly', s, [], () => typedEndPatrolEarly(s), e => e.act(s, {kind: 'endPatrolEarly'}) as Promise<'partial' | 'withdrawn' | null>);
