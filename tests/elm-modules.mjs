// The Elm simulation's module functions with the signatures, defaults and
// in-place behavior of the TypeScript functions they replaced, grouped by the
// TypeScript module's name, for the behavior tests ported in the cutover
// (docs/plan_context/simulation-to-elm.md). Each runs on the Elm harness
// through tests/elm-sim.mjs. A function that changed its arguments in the
// TypeScript changes them here too, from the parts the harness returns.
import {call, elmFunction, inPlace, overlay} from './elm-sim.mjs';
import {refreshChanged} from '../src/world-mirror.js';
import {missions as MISSIONS} from '../typescript/mission-catalog.ts';
import {isDeepStrictEqual} from 'node:util';

// Lays a reply's world fields over `s`, passing over the outboxes, which the
// functions here never fill.
const laid = (s, {replay: _r, invalid: _i, ...fields}) => { overlay(s, fields); };
// A function returning [result, world fields]: lays the fields over `s`, returns the result.
const resultAndWorld = fn => (s, ...args) => {
  const [result, world] = call(fn, s, ...args);
  laid(s, world);
  return result;
};

export const mechanics = {
  clamp: (v, a, b) => call('mechanics.clamp', v, a, b),
  rad: d => call('mechanics.rad', d),
  bearing: (a, b) => call('mechanics.bearing', a, b),
  delta: (a, b) => call('mechanics.delta', a, b),
  distance: (a, b) => call('mechanics.distance', a, b),
  separation: (a, b) => call('mechanics.separation', a, b),
  capsuleContact: (point, body, halfLength = 27.5, radius = 5, pointRadius = .7) => call('mechanics.capsuleContact', point, body, halfLength, radius, pointRadius),
  propellerState: (speed, depth, health = 100) => call('mechanics.propellerState', speed, depth, health),
};

export const pressure = {
  depthLimit: s => call('pressure.depthLimit', s),
  pressureLevel: s => call('pressure.pressureLevel', s),
  updatePressure: inPlace('pressure.updatePressure'),
};

export const hullContacts = {
  // Neither side reads a body's speed here; Elm's body record requires one.
  hullContact: (a, b) => call('hullContacts.hullContact', {speed: 0, ...a}, {speed: 0, ...b}),
  keelLimit: (body, seed) => call('hullContacts.keelLimit', {speed: 0, ...body}, seed),
};

export const systems = {
  damageDrone: inPlace('systems.damageDrone'),
  damageSystem: inPlace('systems.damageSystem'),
  hurt: (s, amount, text, subsystem = null, point = null) => inPlace('systems.hurt')(s, amount, text, subsystem, point),
  deployDrone: s => {
    const [world, ok] = call('systems.deployDrone', s);
    laid(s, world);
    return ok;
  },
};

// A source as a sound the TypeScript's emitSound would have made of it; the
// harness's sound record requires the fields a source leaves out, which the
// timing and perception read none of.
const asSound = source => ({id: 0, time: 0, power: 1, heard: false, ...source});
const soundSpeeds = call('acoustics.constants');
export const acoustics = {
  AIR_SOUND_SPEED: soundSpeeds.AIR_SOUND_SPEED,
  WATER_SOUND_SPEED: soundSpeeds.WATER_SOUND_SPEED,
  airWaterPath: (horizontal, airHeight, waterDepth) => call('acoustics.airWaterPath', horizontal, airHeight, waterDepth),
  propagationTime: (source, listener) => call('acoustics.propagationTime', asSound(source), listener),
  // Adds a sound to any record holding the patrol's sound fields, reporting
  // an invalid power, and returns the sound it added, as the TypeScript did.
  emitSound: (s, data) => {
    inPlace('acoustics.emit')(s, data);
    return s.acoustics.at(-1);
  },
  // Advances the sounds toward the boat. The harness returns the sounds and
  // what arrived, which go to the callbacks with the patrol's own sound objects.
  updateAcoustics: (s, onBlast, onReceipt) => {
    const {sounds, events} = call('acoustics.update', s.time, s, s.acoustics);
    refreshChanged(s, {acoustics: sounds}, []);
    for (const [kind, id, distance] of events) {
      const source = s.acoustics.find(a => a.id === id);
      if (kind === 'blast') onBlast?.(source, distance); else onReceipt?.(source);
    }
  },
};

export const combat = {
  updateCombat: inPlace('combat.updateCombat'),
  launchTorpedo: resultAndWorld('combat.launchTorpedo'),
  launchHostileTorpedo: (s, ship, track) => {
    const [fired, world] = call('combat.launchHostileTorpedo', s, ship, track);
    overlay(ship, fired);
    laid(s, world);
  },
};

export const carrier = {
  get fatalHits() { return missionOf('big-kahuna').objective.fatalHits; },
  registerCarrierHit: (ship, fatal = carrier.fatalHits) => overlay(ship, call('carrier.registerCarrierHit', ship, fatal)),
  advanceCarrierFlood: (ship, dt, fatal = carrier.fatalHits) => overlay(ship, call('carrier.advanceCarrierFlood', ship, dt, fatal)),
  incidentalHull: (ship, damage, fatal = carrier.fatalHits) => call('carrier.incidentalHull', ship, damage, fatal),
  carrierDoomed: (ship, fatal = carrier.fatalHits) => call('carrier.carrierDoomed', ship, fatal),
  carrierDescentFactor: (ship, fatal = carrier.fatalHits) => call('carrier.carrierDescentFactor', ship, fatal),
};

export const coldWatch = {
  canAttackPlayer: (s, v) => call('coldWatch.canAttackPlayer', s, v),
  encounterGroups: (seed, window) => call('coldWatch.encounterGroups', seed, window),
  encounterTime: (seed, window) => call('coldWatch.encounterTime', seed, window),
  resumeTraffic: (time, seed) => call('coldWatch.resumeTraffic', time, seed),
};

export const earlyEnd = {
  earlyEndOffered: s => call('earlyEnd.earlyEndOffered', s),
};

export const environment = {
  makeEnvironment: elmFunction('environment.makeEnvironment'),
  environmentAt: elmFunction('environment.environmentAt'),
  scopeWashed: elmFunction('environment.scopeWashed'),
  soundings: (waterDepth, referenceDepth, keelOffset = 5) => call('environment.soundings', waterDepth, referenceDepth, keelOffset),
};

export const fleetAction = {
  classifyEcho: (battle, ship, observation, roll) => call('fleetAction.classifyEcho', battle, ship, observation, roll),
  friendlyLead: ships => call('fleetAction.friendlyLead', ships),
};

export const foundering = {
  submergedDepth: kind => call('foundering.submergedDepth', kind),
};

export const hostileTracks = {
  // The TypeScript changed the hunter and returned its track, or null.
  updateHostileTrack: (s, ship, env, dt) => {
    // The harness also needs the patrol's ship ids, which a track may name.
    const [after, track] = call('hostileTracks.updateHostileTrack', {...s, shipIds: s.ships.map(v => v.id)}, ship, env, dt);
    overlay(ship, after);
    return track;
  },
};

// The TypeScript's missions module re-exported the operation's functions.
const operation = {
  operationApproach: elmFunction('operation.operationApproach'),
  operationConditions: elmFunction('operation.operationConditions'),
  casualtyDeadline: s => call('operation.casualtyDeadline', s),
  dronePhotograph: resultAndWorld('operation.dronePhotograph'),
  startRescue: resultAndWorld('operation.startRescue'),
  updateOperation: resultAndWorld('operation.updateOperation'),
};
export const missions = {...operation};

export const patrolReports = {
  disciplinaryFinding: elmFunction('patrolReports.disciplinaryFinding'),
};

export const patrolCalendar = {
  patrolCalendar: (startDay, startHour, time) => call('patrolCalendar.patrolCalendar', startDay, startHour, time),
  sailingDay: seed => call('patrolCalendar.sailingDay', seed),
};

export const powerPlant = {
  generatorOutput: elmFunction('powerPlant.generatorOutput'),
  batteryOutput: elmFunction('powerPlant.batteryOutput'),
  propulsion: elmFunction('powerPlant.propulsion'),
  dieselRoutingStatus: elmFunction('powerPlant.dieselRoutingStatus'),
  energyDraw: (speed, chargeRate, assistDrain) => call('powerPlant.energyDraw', speed, chargeRate, assistDrain),
};

export const recon = {
  reconStatus: elmFunction('recon.reconStatus'),
  freshRecon: () => call('recon.freshRecon'),
  reconLink: s => call('recon.reconLink', s ?? null),
  validateReconState: input => call('recon.validateReconState', input),
  // The TypeScript advanced the patrol's recon and returned the packet it delivered, or null.
  updateRecon: (s, dt) => {
    if (!s) return null;
    const [packet, after] = call('recon.updateRecon', s, dt);
    refreshChanged(s, {recon: after}, []);
    return packet;
  },
};

export const seabedRest = {
  restingStealth: (bottomed, effortKnots) => call('seabedRest.restingStealth', bottomed, effortKnots),
  seabedWear: (effortKnots, dt) => call('seabedRest.seabedWear', effortKnots, dt),
  sweepClutter: (bottomed, effortKnots) => call('seabedRest.sweepClutter', bottomed, effortKnots),
  touchdownChance: impact => call('seabedRest.touchdownChance', impact),
  touchdownDamage: impact => call('seabedRest.touchdownDamage', impact),
  touchdownImpact: (descent, speedKnots) => call('seabedRest.touchdownImpact', descent, speedKnots),
};

export const convoyWatch = {convoyLosses: elmFunction('convoyWatch.convoyLosses')};
export const signalLamp = {
  lampLit: elmFunction('signalLamp.lampLit'),
  copyPercent: elmFunction('signalLamp.copyPercent'),
  lampRange: elmFunction('signalLamp.lampRange'),
  reportRadius: elmFunction('signalLamp.reportRadius'),
  matchingBearing: (...args) => call('signalLamp.matchingBearing', ...args) ?? undefined,
  dotSeconds: call('signalLamp.constants').dotSeconds,
  makeTransmission: (sender, hunter, seed, number, time) => call('signalLamp.makeTransmission', sender, hunter, seed, number, time),
  morseScript: text => {
    const script = call('signalLamp.morseScript', text);
    if (script === null) throw new Error('unsendable message: ' + text);
    return script;
  },
};

export const suspicion = {
  searchSeconds: pursuit => call('suspicion.searchSeconds', pursuit),
};

export const torpedoWatch = {
  gameEcho: (boat, shot, time, speed) => call('torpedoWatch.gameEcho', boat, shot, time, speed),
};

export const trackEstimates = {
  designation: index => call('trackEstimates.designation', index),
};

export const wreckSurvey = {
  get surveyCriteria() { return missionOf('survey').objective; },
  addScan: (scan, rate, dt, c) => call('wreckSurvey.addScan', scan, rate, dt, c),
  scanRate: (pass, c) => call('wreckSurvey.scanRate', pass, c),
  surveyComplete: (op, c) => call('wreckSurvey.surveyComplete', op, c),
};

export const watchWarnings = {
  batteryWarning: (charge, previous = 0) => call('watchWarnings.batteryWarning', charge, previous),
};

// A mission's record in the catalog the Nix build generates from elm/PatrolMission.elm.
import {missions as catalog} from '../typescript/mission-catalog.ts';
const missionOf = id => {
  const mission = catalog.find(m => m.id === id);
  if (!mission) throw new Error('Unknown patrol mission: ' + id);
  return mission;
};
Object.assign(earlyEnd, {
  earlyEndRule: mission => missionOf(mission).earlyEnd,
});

Object.assign(trackEstimates, {
  // The TypeScript set the contact's fix when it accepted the observation.
  fixContact: (contact, observation) => {
    if (!contact || !observation) return false;
    const {accepted, fix} = call('trackEstimates.fixContact', contact, observation);
    if (accepted) contact.fix = fix;
    return accepted;
  },
  // The TypeScript added the packet's tracks to the patrol's contacts when it applied it.
  applyReconPacket: (s, packet) => {
    if (!s || !packet) return false;
    const reply = call('trackEstimates.applyReconPacket', s, packet);
    if (reply.applied) refreshChanged(s, {contacts: reply.contacts, nextId: reply.nextId}, []);
    return reply.applied;
  },
});

Object.assign(combat, {
  // The TypeScript filled the saved torpedo's missing fields in place and
  // numbered it from the patrol's weapon sequence, even when it then refused it.
  restoreTorpedo: (s, input) => {
    const [restored, weaponSequence] = call('combat.restoreTorpedo', s, input);
    s.weaponSequence = weaponSequence;
    if (restored) overlay(input, restored);
    return restored !== null;
  },
});

Object.assign(torpedoWatch, {
  // The TypeScript updated the patrol's torpedo tracks in place.
  observeTorpedo: (s, echo, active) => {
    refreshChanged(s, {torpedoTracks: call('torpedoWatch.observe', s, echo, active)}, []);
  },
});

Object.assign(signalLamp, {
  // The TypeScript advanced the message in place and returned whether it was delivered now.
  copyLamp: (m, seconds, inView) => {
    const {delivered, message} = call('signalLamp.copyLamp', m, seconds, inView);
    overlay(m, message);
    return delivered;
  },
});

Object.assign(coldWatch, {
  // The harness logs the signals the TypeScript sent its callback; they are
  // replayed to the test's callback with the patrol's own ship objects.
  advanceTraffic: (s, holiday, signal) => {
    const {log, weaponSequence: _, ...watch} = call('coldWatch.advanceTraffic', s, holiday);
    overlay(s, watch);
    for (const {action, ship, shot} of log) signal(action, s.ships.find(v => v.id === ship.id) ?? ship, shot);
  },
  // The TypeScript changed the ship's stand; a missing source is the boat itself, null the ship's report.
  playerSignal: (s, v, serious, ...source) => {
    if (!v) return;
    overlay(v, call('coldWatch.playerSignal', s, v, serious, ...(source.length && source[0] !== undefined ? [source[0]] : [])));
  },
});

Object.assign(acoustics, {
  launchNoise: (s, launcher, own = false) => {
    acoustics.emitSound(s, {type: 'launch', x: launcher.x, y: launcher.y, depth: launcher.depth ?? 0, power: .75, own});
  },
});

export const vehicleStatus = {
  droneStatus: elmFunction('vehicleStatus.droneStatus'),
  droneReturnSpeed: d => call('vehicleStatus.droneReturnSpeed', d),
  SURFACE_DEPTH: call('vehicleStatus.constants').SURFACE_DEPTH,
};

Object.assign(earlyEnd, {
  pickupRadius: call('earlyEnd.constants').pickupRadius,
});

Object.assign(missions, {
  // The criteria default to the survey mission's own, as the TypeScript's did.
  updateSurvey: (s, dt, criteria) => resultAndWorld('operation.updateSurvey')(s, dt, ...(criteria === undefined ? [] : [criteria])),
});

// The harness returns a watcher's alert, heading, clue and next inquiry; a
// clue or inquiry it leaves out has been cleared.
const watched = (v, w) => {
  for (const k of ['clue', 'nextInquiry']) if (!(k in w)) delete v[k];
  overlay(v, w);
};
Object.assign(suspicion, {
  imagerClue: (s, v, mode, profile, beat) => { watched(v, call('suspicion.imagerClue', s, v, mode, profile, beat)); },
  leaveClue: (s, v, amount, observed = s) => { watched(v, call('suspicion.leaveClue', s, v, amount, observed)); },
  // A missing clue is the watcher's active one, which may first expire it, as the TypeScript's default did.
  searchClue: (s, v, dt, ...given) => {
    let clue = given[0];
    if (clue === undefined) {
      const active = call('suspicion.activeClue', s, v);
      watched(v, active.watcher);
      clue = active.clue;
    }
    const {due, watcher} = call('suspicion.searchClue', s, v, dt, clue);
    watched(v, watcher);
    return due;
  },
});

export const patrolSearch = {approachProgress: s => call('patrolSearch.approachProgress', s)};

Object.assign(earlyEnd, {
  partialCredit: elmFunction('earlyEnd.partialCredit'),
  extractionPrompt: elmFunction('earlyEnd.extractionPrompt'),
  partialSummary: s => {
    const text = call('earlyEnd.partialSummary', s);
    if (text === null) throw new Error('Mission ' + s.mission + ' has no partial credit');
    return text;
  },
});


const objective = id => MISSIONS.find(m => m.id === id).objective;
export const reconPhotos = {
  photoCriteria: objective('recon'),
  photoGoal: elmFunction('reconPhotos.photoGoal'),
  framed: elmFunction('reconPhotos.framed'),
};
export const convoyTracking = {
  trackingCriteria: objective('shadow'),
  trackingGoal: elmFunction('convoyTracking.trackingGoal'),
  trackingConvoy: elmFunction('convoyTracking.trackingConvoy'),
};
const rescueDefinitions = MISSIONS.filter(m => m.objective.kind === 'rescue').map(m => m.objective);
export const rescueOperation = {
  underseaRescue: objective('undersea-rescue'), surfaceRescue: objective('surface-rescue'),
  rescueCriteriaFor: (kind = null) => {
    const result = call('rescueOperation.rescueCriteriaFor', kind);
    const definition = rescueDefinitions.find(({kind: _, ...fields}) => isDeepStrictEqual(fields, result));
    if (!definition) throw new Error('The selected rescue criteria are absent from the mission catalog');
    return definition;
  },
  stationKeeping: elmFunction('rescueOperation.stationKeeping'),
  initialSurvivors: elmFunction('rescueOperation.initialSurvivors'),
  nextLossDelay: elmFunction('rescueOperation.nextLossDelay'),
  casualtyDepth: elmFunction('rescueOperation.casualtyDepth'),
};

export const messWatch = {crewPeriod:h=>call('messWatch.crewPeriod',h),crewOnAlert:(s,stations=true)=>call('messWatch.crewOnAlert',s,stations)};

export const repairAlert = {seriousRepairs: s => call('sim.readings', s).alert.seriousRepairs};

export const controls = {
  feedActive: (s,view) => ['orbit','scope','tower','gun','drone'].includes(view) ? call('sim.feeds',s)[view] : false,
};
