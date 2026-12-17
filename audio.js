import {redAlertSound} from './red-alert.js';
import {environmentAt} from './environment.js';
import {engineSound, aircraftSound, perceivedSound} from './acoustics.js';
import {CrewAmbience} from './crew-ambience.js';
import {HoneypotAudio} from './honeypot-audio.js';
import {shapeImpulse} from './impulse-sound.js';
import {interiorStation, stationMix, weatherMix} from './station-audio.js';
import {electricalStatus,propulsion,readingsOf} from './worker-readings.js';
import {renderMath} from './render-math-elm.js';
import {gameMath as Math} from './game-math.js';
import {NavigationAudio} from './navigation-audio.js';
export {weatherMix};

/** @typedef {object} World */
/** @typedef {{distance:number,delay:number,pan:number,gain:number,cutoff:number}} Perceived */
/** @typedef {{id:number|string,type?:string,x:number,y:number,depth?:number,altitude?:number,power?:number,time?:number,perceived?:Perceived}} Heard */
/** @typedef {{paused?:boolean,modal?:boolean,view:string,cameraDepth?:number}} Context */
/** @typedef {{frequency:number,cutoff:number,pan:number,bladeRate:number}} Pitch */
/** @typedef {{osc:OscillatorNode,gain:GainNode,filter:BiquadFilterNode,pan:StereoPannerNode,pulse:OscillatorNode,pulseGain:GainNode}} EngineVoice */
/** @typedef {{source:Heard,filter:BiquadFilterNode,pan:StereoPannerNode,spatialGain:GainNode,stop():void}} EffectVoice */
/** @typedef {{source:AudioBufferSourceNode,filter:BiquadFilterNode,gain:GainNode}} Ambience */
/** @typedef {{id:number|string,type?:string,delay:number,distance:number,gain:number,cutoff:number,currentGain?:number,currentCutoff?:number}} Receipt */
/** @typedef {{context:AudioContextState,engines:number,effects:number,last:Receipt|null}} AudioStatus */

/** @param {string} kind @param {object} fields */
const control=(kind,fields)=>renderMath({operation:'controllerAudio',kind,...fields});

/** @param {Heard} source @param {World} s @param {ReturnType<typeof weatherMix>} mix */
function stationSound(source,s,mix) {
  const p = mix.openAir && source.type === 'thunder' ? perceivedSound(source, {x: s.x, y: s.y, heading: s.heading, depth: 0}) : source.perceived ?? perceivedSound(source, s);
  return stationMix(p, source.type, mix);
}

/** @param {AudioParam} parameter @param {{kind:string,value:number,time:number}[]} events */
function schedule(parameter,events) {
  for (const {kind,value,time} of events) {
    if (kind === 'set') parameter.setValueAtTime(value,time);
    else if (kind === 'linear') parameter.linearRampToValueAtTime(value,time);
    else parameter.exponentialRampToValueAtTime(value,time);
  }
}

export class SoundSystem {
  /** @type {GainNode|undefined} */
  controlsGain;
  lastBlackout = false;
  nextAlarmAt = 0;
  photoBuffer = null;
  navigationAudio = new NavigationAudio();

  /**
   * @param {()=>World} getState
   * @param {()=>Context} getContext
   * @param {(status:AudioStatus)=>void} onStatus
   */
  constructor(getState,getContext,onStatus = () => {}) {
    this.getState = getState; this.getContext = getContext; this.onStatus = onStatus; this.on = false; this.ctx = null; this.voices = new Map(); this.played = new Set();
    this.lastState = null; this.tailUntil = 0; this.effects = 0; this.effectVoices = new Set(); this.lastReceipt = null;
  }

  init() {
    if (this.ctx) return;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    this.ctx = new A();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -15; limiter.knee.value = 12; limiter.ratio.value = 8; limiter.attack.value = .004; limiter.release.value = .3;
    this.master.connect(limiter).connect(c.destination);
    this.controlsGain = c.createGain(); this.controlsGain.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const a = this.noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    /** @param {BiquadFilterType} type @param {number} frequency @returns {Ambience} */
    const ambience = (type, frequency) => {
      const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
      source.buffer = this.noise; source.loop = true; filter.type = type; filter.frequency.value = frequency; gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.master); source.start();
      return {source, filter, gain};
    };
    this.sea = ambience('lowpass', 220); this.rain = ambience('bandpass', 2400); this.rain.filter.Q.value = .4;
    this.own = c.createOscillator(); this.own.frequency.value = control('ownFrequency',{speed:this.getState().speed}); this.ownGain = c.createGain(); this.ownGain.gain.value = 0;
    this.own.connect(this.ownGain).connect(this.master); this.own.start();
    this.crew = new CrewAmbience(c, this.master);
    this.honeypotAudio = new HoneypotAudio(c);
    if (typeof c.decodeAudioData === 'function') {
      fetch(new URL('./film-shutter.mp3', import.meta.url)).then(response => {
        if (!response.ok) throw Error('Film shutter recording unavailable');
        return response.arrayBuffer();
      }).then(bytes => c.decodeAudioData(bytes)).then(buffer => { this.photoBuffer = buffer; }).catch(() => {});
    }
  }

  activate() {
    if (!this.on) return false;
    this.init();
    if (!this.ctx) return false;
    this.ctx.resume();
    this.played = new Set((this.getState().acoustics || []).filter(e => e.heard).map(e => e.id));
    this.update();
    return true;
  }

  toggle() {
    this.on = !this.on;
    if (this.on) this.on = this.activate();
    else this.update();
    return this.on;
  }

  /** @param {{kind?:string}} ship @param {Pitch} pitch @returns {EngineVoice} */
  makeVoice(ship,pitch) {
    const c = this.ctx, osc = c.createOscillator(), gain = c.createGain(), filter = c.createBiquadFilter(), pan = c.createStereoPanner(), pulse = c.createOscillator(), pulseGain = c.createGain();
    osc.type = ship.kind === 'sub' ? 'sine' : 'sawtooth'; osc.frequency.value = pitch.frequency;
    gain.gain.value = 0; filter.type = 'lowpass'; filter.Q.value = .5; filter.frequency.value = pitch.cutoff; pan.pan.value = pitch.pan * .9;
    pulse.frequency.value = pitch.bladeRate; pulseGain.gain.value = 0; pulse.connect(pulseGain).connect(gain.gain);
    osc.connect(filter).connect(gain).connect(pan).connect(this.master); osc.start(); pulse.start();
    return {osc, gain, filter, pan, pulse, pulseGain};
  }

  /** @param {string} type */
  tone(type) {
    if (!this.on || !this.ctx || this.getContext().paused || this.getContext().modal) return;
    const patrol=this.getState();
    if (electricalStatus(patrol).blackout) return;
    const output = this.controlsGain ?? this.master;
    if (type === 'photo' && this.photoBuffer) {
      const shutter = this.ctx.createBufferSource(), level = this.ctx.createGain();
      shutter.buffer = this.photoBuffer;
      level.gain.value = .32;
      shutter.connect(level).connect(output);
      shutter.onended = () => { shutter.disconnect(); level.disconnect(); };
      shutter.start();
      return;
    }
    const c = this.ctx, time = c.currentTime, oscillator = c.createOscillator(), gain = c.createGain();
    const envelope=control('tone',{type:type??'',time,quiet:!!patrol.silent});
    oscillator.connect(gain).connect(output);
    if (envelope.wave !== null) oscillator.type = envelope.wave;
    schedule(oscillator.frequency,envelope.pitch);
    schedule(gain.gain,envelope.gain);
    if (envelope.start === null) oscillator.start();
    else oscillator.start(envelope.start);
    oscillator.stop(envelope.stop);
  }

  /** @param {World} s */
  loss(s = this.getState()) {
    if (s.status==='lost') this.honeypotAudio?.update(s,false);
    if (!this.on || !this.ctx || s.status !== 'lost') return false;
    this.impulse({id: 'loss-' + s.patrol.seed, type: s.cookoff ? 'detonation' : 'implosion', x: s.x, y: s.y, depth: s.depth, power: 1.2, perceived: {gain: 1, cutoff: 1400, pan: 0, distance: 0, delay: 0}});
    return true;
  }

  /** @param {Heard} source */
  impulse(source) {
    const s = this.getState(), {view, cameraDepth} = this.getContext();
    const p = stationSound(source, s, weatherMix(s, view, cameraDepth));
    if (p.gain < .002 || this.effects >= 12) return;
    const c = this.ctx, t = c.currentTime;
    const {duration,loss}=control('impulse',{type:source.type??''});
    const noise = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), pan = c.createStereoPanner(), spatialGain = c.createGain();
    noise.buffer = this.noise; noise.loop = true; filter.type = 'lowpass'; filter.frequency.value = p.cutoff; filter.Q.value = .6; pan.pan.value = p.pan * .9; spatialGain.gain.value = p.gain;
    noise.connect(filter).connect(gain).connect(pan);
    // The hull-collapse sweep has its own envelope. Keep station filtering
    // separate so stepping out on deck also muffles a collapse already in progress.
    const stationFilter = loss ? c.createBiquadFilter() : filter;
    if (loss) { stationFilter.type = 'lowpass'; stationFilter.frequency.value = p.cutoff; pan.connect(stationFilter).connect(spatialGain); }
    else pan.connect(spatialGain);
    spatialGain.connect(this.master);
    if (loss) {
      filter.frequency.setValueAtTime(1800, t); filter.frequency.exponentialRampToValueAtTime(110, t + 1.2);
      filter.frequency.exponentialRampToValueAtTime(650, t + 3); filter.frequency.exponentialRampToValueAtTime(90, t + duration);
    }
    const rumble = c.createOscillator(), bass = c.createGain();
    shapeImpulse(source.type, t, duration, gain.gain, rumble, bass.gain);
    rumble.connect(bass).connect(pan);
    /** @type {EffectVoice} */
    const voice = {source, filter: stationFilter, pan, spatialGain, stop: () => { noise.stop(); rumble.stop(); }};
    this.effectVoices.add(voice); this.effects++;
    noise.onended = () => {
      this.effects--; this.effectVoices.delete(voice); noise.disconnect(); filter.disconnect(); if (loss) stationFilter.disconnect();
      gain.disconnect(); rumble.disconnect(); bass.disconnect(); pan.disconnect(); spatialGain.disconnect();
    };
    noise.start(t); noise.stop(t + duration); rumble.start(t); rumble.stop(t + duration);
    this.tailUntil = Math.max(this.tailUntil, t + duration);
    this.lastReceipt = {id: source.id, type: source.type, delay: p.delay, distance: p.distance, gain: p.gain, cutoff: p.cutoff};
    if (interiorStation(view) && !electricalStatus(s).blackout) this.crew.distantSound(s, source);
  }

  /** @param {{time:number,point:{x:number,y:number}}} event */
  replayTailActive(event) {
    if (!this.on || this.ctx?.state !== 'running') return false;
    const matches = source => ['blast', 'detonation', 'collapse'].includes(source.type) && Math.abs(source.time - event.time) < 1 &&
      Math.hypot(source.x - event.point.x, source.y - event.point.y) < 3;
    for (const voice of this.effectVoices) if (['implosion', 'blast', 'detonation', 'collapse'].includes(voice.source.type)) return true;
    const state = this.getState();
    return state.status === 'patrol' && state.acoustics.some(source => !source.heard && matches(source) && perceivedSound(source, state).gain >= .002);
  }

  /** @param {World} s @param {Context} context */
  update(s = this.getState(), context = this.getContext()) {
    if (!this.ctx) return;
    const electrical = electricalStatus(s), blackout = electrical.blackout;
    if (this.lastState !== s) {
      this.lastBlackout = blackout;
      this.lastState = s; this.played = new Set(s.acoustics.filter(e => e.heard).map(e => e.id));
      for (const v of this.voices.values()) { v.osc.stop(); v.pulse.stop(); }
      for (const v of this.effectVoices) v.stop();
      this.effectVoices.clear(); this.voices.clear(); this.lastReceipt = null; this.tailUntil = 0; this.nextAlarmAt = 0;
    }
    const c = this.ctx, t = c.currentTime, e = environmentAt(s);
    for (const event of s.acoustics) {
      if (!event.heard || event.missed || this.played.has(event.id)) continue;
      this.played.add(event.id);
      if (this.on && !context.paused && !context.modal) this.impulse(event);
    }
    const mix = weatherMix(s, context.view, context.cameraDepth);
    for (const voice of this.effectVoices) {
      const p = stationSound(voice.source, s, mix);
      voice.spatialGain.gain.setTargetAtTime(p.gain, t, .1); voice.filter.frequency.setTargetAtTime(p.cutoff, t, .12); voice.pan.pan.setTargetAtTime(p.pan * .9, t, .1);
      if (this.lastReceipt?.id === voice.source.id) { this.lastReceipt.currentGain = p.gain; this.lastReceipt.currentCutoff = p.cutoff; }
    }
    // A received impulse may extend the tail while this frame is being mixed.
    const {running,inside,master}=control('activity',{on:this.on,paused:!!context.paused,modal:!!context.modal,
      underWay:s.status==='patrol',time:t,tailUntil:this.tailUntil,interior:interiorStation(context.view),blackout});
    this.navigationAudio.update(s,e,running,c,this.master);
    this.master.gain.setTargetAtTime(master, t, .12);
    this.honeypotAudio.update(s,this.on&&!context.paused&&(!context.modal||s.status!=='patrol'));
    this.crew.update(s, e, inside && !(this.honeypotAudio.playing && !this.honeypotAudio.done));
    if (inside && this.lastBlackout) this.crew.speak('power-restored', .25);
    this.lastBlackout = blackout;
    if (this.controlsGain) this.controlsGain.gain.value = blackout ? 0 : 1;
    const {alert,watch}=readingsOf(s);
    const alarm = control('alarm',{blackout,critical:electrical.critical,pressure:s.pressureAlarm,
      repairs:alert.seriousRepairs,threats:watch.threats.length});
    if (!running || !alarm) this.nextAlarmAt = 0;
    else if (t >= this.nextAlarmAt) {
      redAlertSound(c, this.controlsGain ?? this.master, s.silent);
      this.nextAlarmAt = t + 6;
    }
    const {drive,generator} = propulsion(s);
    const ambient=control('ambient',{
      weather:{wind:e.wind,waves:e.waveScale,rain:e.rain,seaCutoff:mix.seaCutoff,sea:mix.sea,rainMix:mix.rain},
      power:{running,blackout,engine:s.engine,speed:s.speed,drive,generator},
    });
    this.sea.filter.frequency.setTargetAtTime(ambient.seaCutoff, t, .5); this.sea.gain.gain.setTargetAtTime(ambient.sea, t, .3);
    this.rain.filter.frequency.setTargetAtTime(mix.cutoff, t, .3); this.rain.gain.gain.setTargetAtTime(ambient.rain, t, .3);
    this.own.frequency.setTargetAtTime(ambient.motorFrequency, t, .4); this.ownGain.gain.setTargetAtTime(ambient.motor, t, .25);
    let audible = 0;
    const liveVoices = new Set();
    for (const ship of [...s.ships, ...s.aircraft]) {
      if (ship.kind === 'sailboat') continue;
      liveVoices.add(ship.id);
      const p = 'altitude' in ship && ship.altitude !== undefined ? aircraftSound(ship, s) : engineSound(ship, s);
      let voice = this.voices.get(ship.id);
      if (!voice) { voice = this.makeVoice(ship, p); this.voices.set(ship.id, voice); }
      const target = running ? p.gain : 0;
      if (target > .001) audible++;
      voice.gain.gain.setTargetAtTime(target, t, .2); voice.pulseGain.gain.setTargetAtTime(target * .18, t, .2); voice.osc.frequency.setTargetAtTime(p.frequency, t, .3);
      voice.pulse.frequency.setTargetAtTime(p.bladeRate, t, .3); voice.filter.frequency.setTargetAtTime(p.cutoff, t, .25); voice.pan.pan.setTargetAtTime(p.pan * .9, t, .15);
    }
    for (const [id, voice] of this.voices) if (!liveVoices.has(id)) { voice.osc.stop(); voice.pulse.stop(); voice.gain.disconnect(); voice.pan.disconnect(); this.voices.delete(id); }
    this.onStatus({context: c.state, engines: audible, effects: this.effects, last: this.lastReceipt});
  }
}
