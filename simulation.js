// The page's asynchronous entry to the Elm simulation. The adapter must be
// installed before play.

let elm = null;
// Installs the worker adapter. Passing null disconnects it. For recording,
// make the adapter with the same recorder as its reports.
export function useElmSimulation(simulation) {
  elm = simulation;
}
export const elmSimulationActive = () => elm !== null;

let recorder = null;

// Records every call the page makes, for the replay tests, or stops with
// null (see play-recording.js).
export function recordPlay(r) {
  recorder?.setReporting(false);
  recorder = r;
  recorder?.setReporting(true);
}

const run = (name, s, args, job) => {
  const current = elm;
  if (!current) return Promise.reject(new Error('The Elm simulation has not started'));
  try { return recorder ? recorder.callAsync(name, s, args, () => job(current)) : job(current); }
  catch (error) { return Promise.reject(error); }
};

export const createGame = (mission = 'recon', seed = 19830604, options = {}, mathProvider) =>
  run('createGame', null, [mission, seed, options], e => e.create(mission, seed,
    mathProvider === undefined ? options : {...options, mathProvider}));
export const restore = (raw) => run('restore', null, [raw], e => e.restore(raw));
export const step = (s, dt, input = {}) => {
  // The frame's callbacks stay on the page.
  const {beforeTicks, ...frame} = input, {afterTick: _, ...recorded} = frame;
  return run('step', s, [dt, recorded], e => e.step(s, dt, input));
};
export const ping = (s) => run('ping', s, [], e => e.act(s, {kind: 'ping'}));
export const photograph = (s, look) =>
  run('photograph', s, [look], e => e.act(s, {kind: 'photograph', look}));
export const fire = (s, id) => run('fire', s, [id], e => e.act(s, {kind: 'fire', id}));
export const decoy = (s) => run('decoy', s, [], e => e.act(s, {kind: 'decoy'}));
export const deployDrone = (s) => run('deployDrone', s, [], e => e.act(s, {kind: 'deployDrone'}));
export const recallDrone = (s) => run('recallDrone', s, [], e => e.act(s, {kind: 'recallDrone'}).then(() => undefined));
export const log = (s, text, logKind) =>
  run('log', s, [text, logKind], e => e.act(s, {kind: 'log', text, logKind}).then(() => undefined));
export const fireDeckGun = (s, aim) =>
  run('fireDeckGun', s, [aim], e => e.act(s, {kind: 'fireDeckGun', bearing: aim.bearing, elevation: aim.elevation, ...(aim.target===undefined?{}:{target:aim.target})}));
export const aimGunAt = (s, point) =>
  run('aimGunAt', s, [point], e => e.act(s, {kind: 'aimGunAt', ...point}).then(() => undefined));
export const orderScope = (s, raised) =>
  run('orderScope', s, [raised], e => e.act(s, {kind: 'orderScope', raised}).then(() => undefined));
export const requestRecon = (s, area) =>
  run('requestRecon', s, [area], e => e.act(s, {kind: 'requestRecon', area}));
export const startRescue = (s) => run('startRescue', s, [], e => e.act(s, {kind: 'startRescue'}));
export const dronePhotograph = (s) =>
  run('dronePhotograph', s, [], e => e.act(s, {kind: 'dronePhotograph'}));
export const endPatrolEarly = (s) =>
  run('endPatrolEarly', s, [], e => e.act(s, {kind: 'endPatrolEarly'}));

export const emergency = (s, order) =>
  run('emergency', s, [order], e => e.act(s, {kind: order}));
