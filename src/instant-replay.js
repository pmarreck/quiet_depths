import {carryEnvironment} from './environment-readings.js';
import {interpolateEnvironment} from './replay-environment.js';
import {scopeExtension} from './periscope.js';
import {activeVolleys} from './fleet-action.js';
import {
  replayAdvance, replayCamera, replayCapture, replayMark, replayMetadata, replayMove,
  replayPasses, replayPicturePlan, replayReady, replayStart, replayZoom,
} from './replay-camera.js';
import {listenForReplayEvents} from './replay-events.js';

export {replayCamera};
export const replayLabels = replayMetadata.labels;

/** @typedef {import('./replay-events.js').ReplayEvent} ReplayEvent */
/** @typedef {ReplayEvent & {time: number}} TimedEvent */
/** @typedef {{x: number, y: number}} Point */
/** @typedef {Point & {depth: number}} Position */
/** @typedef {ReturnType<typeof picture>} ReplayPicture */
/** @typedef {{event: TimedEvent, frames: ReplayPicture[], wall: number}} Clip */
/** @typedef {Pick<import('./patrol-world.js').World,
 * 'time'|'wavePhase'|'wake'|'flood'|'imploded'|'x'|'y'|'depth'|'heading'|'speed'|'pitch'|'verticalSpeed'|'planes'|'rudder'|'propRpm'|'propAngle'
 * |'scopeAngle'|'towerAngle'|'towerPitch'|'scope'|'scopeTravel'|'cavitation'
 * |'mission'|'environment'|'patrol'|'difficulty'|'systems'|'drone'|'gun'|'site'|'operation'|'airSupport'|'ships'|'aircraft'|'projectiles'
 * |'traffic'|'battle'|'convoy'|'impacts'|'lightning'|'blasts'|'shells'|'gunRounds'>} World */

/** @template {object} T @param {T[]} items */
const copies = items => items.map(item => ({...item}));

// Keep the pixels' source data independent of the next worker reply.
/** @param {World} s */
function picture(s) {
  const frame = {
    time:s.time,wavePhase:s.wavePhase,wake:s.wake?.slice()??[],flood:s.flood,imploded:s.imploded,x:s.x,y:s.y,
    depth:s.depth,heading:s.heading,speed:s.speed,pitch:s.pitch,verticalSpeed:s.verticalSpeed,planes:s.planes,
    rudder:s.rudder,propRpm:s.propRpm,propAngle:s.propAngle,scopeAngle:s.scopeAngle,towerAngle:s.towerAngle,
    towerPitch:s.towerPitch,scope:s.scope,scopeTravel:scopeExtension(s),cavitation:s.cavitation,
    mission:s.mission,environment:s.environment,patrol:s.patrol,difficulty:s.difficulty,systems:{...s.systems},
    drone:{...s.drone},gun:{...s.gun},site:s.site?{...s.site}:null,operation:s.operation?{...s.operation}:null,
    airSupport:{...s.airSupport},ships:s.ships.map(ship=>ship.sailing?{...ship,sailing:{...ship.sailing}}:{...ship}),aircraft:copies(s.aircraft),
    projectiles:s.projectiles.map(p=>({...p,path:p.path.slice(-replayMetadata.trailSamples)})),
    battle:{volleys:copies(activeVolleys(s))},impacts:copies(s.impacts),
    lightning:copies(/** @type {Array<World['lightning'][number]>} */ (s.lightning)),
    blasts:copies(s.blasts),shells:copies(s.shells),gunRounds:copies(s.gunRounds),
  };
  if (s.honeypot) frame.honeypot=structuredClone(s.honeypot);
  carryEnvironment(s, frame);
  return frame;
}

export class ReplayRecorder {
  /** @type {ReplayPicture[]} */
  history = [];
  /** @type {Clip[]} */
  pending = [];
  /** @type {Map<number, {gap: number, point: Position}>} */
  passes = new Map();

  /** @param {World} world @param {() => number} clock */
  constructor(world, clock = () => performance.now() / 1000) {
    this.clock = clock;
    if (world.difficulty.instantReplay) {
      listenForReplayEvents(world, this);
      this.capture(world);
    }
  }

  /** @param {number} time @param {ReplayEvent} event */
  mark(time, event) {
    const difficulty = this.history.at(-1)?.difficulty;
    const latest = difficulty ? {instantReplay:!!difficulty.instantReplay,enemyReplay:!!difficulty.enemyReplay} : null;
    const pending = this.pending.map(clip => ({time:clip.event.time,event:clip.event}));
    const plan = replayMark(latest, this.history.map(frame => frame.time), pending, {time,event});
    if (plan.clearPass !== null) this.passes.delete(plan.clearPass);
    if (plan.pendingOrder !== null) this.pending = plan.pendingOrder.map(index => this.pending[index]);
    if (plan.evict !== null) this.pending.splice(plan.evict, 1);
    if (plan.frames !== null)
      this.pending.push({event:{...event,time},wall:this.clock(),frames:plan.frames.map(index => this.history[index])});
  }

  /** @param {World} world */
  capture(world) {
    this.nearMisses(world);
    const pending = this.pending.map(clip => ({time:clip.event.time,last:clip.frames.at(-1)?.time??-1}));
    const plan = replayCapture(world.time, this.history.map(frame => frame.time), pending);
    if (!plan) return;
    const frame = picture(world);
    this.history.push(frame);
    this.history.splice(0, plan.dropHistory);
    for (const index of plan.append) this.pending[index].frames.push(frame);
  }

  /** @param {World} world */
  nearMisses(world) {
    if (!world.projectiles.length && !this.passes.size) return;
    for (const edit of replayPasses(world, this.passes)) {
      if (edit.kind === 'keep') {
        this.passes.set(edit.id, {gap:edit.gap,point:edit.point});
        continue;
      }
      if (edit.kind === 'confirm') this.mark(world.time, {kind:'near-miss',shot:edit.id,point:edit.point});
      this.passes.delete(edit.id);
    }
  }

  /** @param {number} time @param {boolean} ended @param {(event: TimedEvent) => boolean} tail */
  take(time, ended, tail) {
    const clip = this.pending[0];
    if (!clip || !replayReady(this.clock()-clip.wall,time,ended,clip.event.time,clip.event.kind) || tail(clip.event)) return null;
    this.pending.shift();
    return clip;
  }
}

/** @param {Clip} clip @param {number} time */
export function replayPicture(clip, time) {
  const plan = replayPicturePlan(clip.frames, time);
  if (plan.left) interpolateEnvironment(plan.left, plan.right, plan.picture, plan.fraction);
  return plan.picture ?? clip.frames[0];
}

export class ReplayPlayback {
  rotation = {yaw:0,pitch:0,zoom:1};
  /** @type {Map<number, Point>} */
  points = new Map();

  /** @param {Clip} clip */
  constructor(clip) {
    this.clip = clip;
    this.cursor = replayStart(clip.frames[0].time, clip.event.time);
    const frame = replayPicture(clip, this.cursor);
    this.world = {...frame};
    carryEnvironment(frame, this.world);
  }

  /** @param {number} seconds */
  advance(seconds) {
    const advanced = replayAdvance(this.cursor, seconds, this.clip.event.time);
    this.cursor = advanced.cursor;
    const frame = replayPicture(this.clip, this.cursor);
    Object.assign(this.world, frame, {time:this.cursor});
    carryEnvironment(frame, this.world);
    return advanced.running;
  }

  camera() { return replayCamera(this.world, this.clip.event, this.rotation); }
  resetPointers() { this.points.clear(); }
  /** @param {number} id @param {number} x @param {number} y */
  press(id, x, y) { this.points.set(id, {x,y}); }
  /** @param {number} id */
  release(id) { this.points.delete(id); }
  /** @param {number} factor */
  zoomBy(factor) { this.rotation.zoom = replayZoom(this.rotation.zoom, factor); }

  /** @param {number} id @param {number} x @param {number} y */
  move(id, x, y) {
    const prior = this.points.get(id);
    if (!prior) return;
    const anchor = Array.from(this.points).find(([key]) => key !== id)?.[1];
    const point = {x,y};
    Object.assign(this.rotation, replayMove(this.rotation, prior, point, anchor ?? null));
    this.points.set(id, point);
  }
}
