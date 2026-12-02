import {hash01} from './environment.js';
import {crewOnAlert, crewPeriod, crewHushed, crewRestClear} from './worker-readings.js';
import {messClips} from './page-catalog.js';
import {EveningRadio} from './evening-radio.js';
import {fillCrewSnore,renderMath} from './render-math-elm.js';
export {crewPeriod};

const clips = [...messClips, 'happy-new-year', 'merry-christmas', 'hit', 'hit-alt', 'leak', 'leak-alt', 'hit-quiet', 'leak-quiet', 'power-restored'];

/** @typedef {object} World */
/** @typedef {AudioScheduledSourceNode} Voice */
/** @typedef {boolean|'holiday'} Routine */

/** @param {string} kind @param {object} fields */
const program=(kind,fields)=>renderMath({operation:'crewSound',kind,...fields});

/**
 * @param {ReturnType<typeof crewPeriod>} period
 * @param {number} choice
 * @param {string} [last]
 */
export function messLine(period,choice,last) {
  return program('mess',{period,choice,last})??undefined;
}

/** @param {World} patrol @param {boolean} alert */
export function quietForSleep(patrol,alert=crewOnAlert(patrol)) {
  return program('rest',{alert,clear:!alert&&crewRestClear(patrol)});
}

export class CrewAmbience {
  /** @param {BaseAudioContext} context @param {AudioNode} master */
  constructor(context,master) {
    this.context = context; this.bus = context.createGain(); this.bus.gain.value = 0; this.bus.connect(master);
    this.radio = new EveningRadio(context, this.bus); this.reports = new Set(); this.routineSources = new Set(); this.holidaySources = new Set(); this.clips = new Map();
    this.state = null; this.slot = -1; this.nextHit = 0; this.nextLeak = 0; this.lastHull = 100; this.lastFlood = 0;
    this.clipsReady = typeof context.decodeAudioData !== 'function';
    if (!this.clipsReady) {
      const loads = clips.map(async name => {
        const response = await fetch(new URL(`crew/${name}.mp3`, import.meta.url));
        if (!response.ok) throw Error('Crew clip unavailable');
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        this.clips.set(name, buffer);
      });
      void Promise.allSettled(loads).then(() => { this.clipsReady = true; });
    }
  }

  /** @param {Voice} source @param {GainNode} gain @param {Set<Voice>} group */
  track(source,gain,group) {
    group.add(source);
    source.onended = () => { group.delete(source); source.disconnect(); gain.disconnect(); };
  }

  /** @param {Set<Voice>} group */
  stopGroup(group) {
    for (const source of group) source.stop();
    group.clear();
  }

  /** @param {string} name @param {number} volume @param {Routine} routine */
  speak(name,volume,routine=false) {
    const buffer = this.clips.get(name);
    if (!buffer) return;
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    source.buffer = buffer; gain.gain.value = volume;
    this.track(source, gain, routine === 'holiday' ? this.holidaySources : routine ? this.routineSources : this.reports);
    source.connect(gain).connect(this.bus); source.start();
    return true;
  }

  /**
   * @param {number} frequency @param {number} when @param {number} length
   * @param {number} volume @param {OscillatorType} type
   */
  note(frequency,when,length,volume,type='sine') {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency; gain.gain.setValueAtTime(.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + .025); gain.gain.exponentialRampToValueAtTime(.0001, when + length);
    this.track(oscillator, gain, this.routineSources); oscillator.connect(gain).connect(this.bus); oscillator.start(when); oscillator.stop(when + length + .04);
  }

  stopSnore() {
    if (!this.snore) return;
    const {gain, source} = this.snore, t = this.context.currentTime;
    gain.gain.setTargetAtTime(0, t, .025); source.stop(t + .12); this.snore = null;
  }

  /** @param {number} seed */
  playSnore(seed) {
    if (this.snore) return;
    const c = this.context, rate = c.sampleRate;
    const setup=program('snoreSetup',{rate,seed});
    if (!this.snoreBuffer) {
      const buf=c.createBuffer(1,setup.length,rate),pcm=buf.getChannelData(0);
      fillCrewSnore(pcm,rate);
      this.snoreBuffer = buf;
    }
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = this.snoreBuffer;
    if (source.playbackRate) source.playbackRate.value = setup.playbackRate;
    gain.gain.value = .45; source.connect(gain).connect(this.bus);
    this.snore = {gain, source};
    source.onended = () => { if (this.snore?.source === source) this.snore = null; source.disconnect(); gain.disconnect(); };
    source.start();
  }

  /** @param {number} seed */
  playMusic(seed) {
    return this.radio.play(hash01(seed, 144), hash01(seed, 145));
  }

  /** @param {World} s @param {{type?:string,id:number|string,perceived?:{distance:number}}} event */
  distantSound(s,event) {
    if (this.state !== s || this.reaction || crewHushed(s) || this.context.currentTime < this.nextChatter) return;
    if (typeof event.id !== 'number') return;
    this.reaction=program('distant',{sound:event.type??'',distance:event.perceived?.distance,
      id:event.id,seed:s.patrol.seed,time:this.context.currentTime});
  }

  /** @param {World} s @param {import('./environment.js').Environment} e @param {boolean} active */
  update(s,e,active) {
    if (this.state !== s) {
      this.radio.stop(); this.stopGroup(this.holidaySources); this.stopGroup(this.routineSources); this.stopGroup(this.reports); this.stopSnore();
      this.state = s; this.lastHull = s.hull; this.lastFlood = s.flood; this.slot = -1;
      this.nextHit = this.nextLeak = this.nextSnore = this.nextChatter = 0; this.reaction = null; this.goodnightDay = -1; this.lastLine = '';
    }
    const now = this.context.currentTime, quiet = crewHushed(s);
    const alert = crewOnAlert(s), period = crewPeriod(s);
    const routine=program('routine',{
      crew:{quiet,alert,offDutyAlert:crewOnAlert(s,false),restClear:crewRestClear(s)},
      shift:{period:period??null,holiday:e.holiday||null,startHour:s.environment.startHour,patrolTime:s.time},active,
    });
    const {sleeping,holidayQuiet,day,slot}=routine;
    if (!holidayQuiet) this.stopGroup(this.holidaySources);
    if (routine.stopRoutines) this.stopGroup(this.routineSources);
    if (!active) this.stopGroup(this.reports);
    if (routine.stopRadio) this.radio.stop();
    if (routine.skipGoodnight) this.goodnightDay = day;
    if (routine.clearReaction) this.reaction = null;
    if (!sleeping) this.stopSnore();
    this.bus.gain.setTargetAtTime(routine.bus, now, .09);
    if (active) {
      if (e.holiday === 'new-year' && e.hour < .08 && holidayQuiet && s.newYearWatch !== e.day && this.speak('happy-new-year', .17, 'holiday')) s.newYearWatch = e.day;
      if (!alert && period === 'lights-out' && this.goodnightDay !== day && this.speak('goodnight', .12, true)) this.goodnightDay = day;
      if (this.reaction && now >= this.reaction.at) { this.speak(this.reaction.line, .16); this.reaction = null; this.nextChatter = now + 30; }
      const damage=program('damage',{time:s.time,seed:s.patrol.seed,quiet,
        hull:{before:this.lastHull,after:s.hull,allowedAt:this.nextHit},
        flood:{before:this.lastFlood,after:s.flood,allowedAt:this.nextLeak},
      });
      if (damage.hit) { this.speak(damage.hit.line,damage.hit.volume); this.nextHit=damage.hit.next; }
      if (damage.leak) { this.speak(damage.leak.line,damage.leak.volume); this.nextLeak=damage.leak.next; }
      if (this.clipsReady && this.slot !== slot) {
        this.slot = slot;
        const next=program('scheduled',{seed:s.patrol.seed,slot,last:this.lastLine,
          watch:{period:period??null,holiday:e.holiday||null,hour:e.hour,alert,sleeping,holidayQuiet}});
        if (next.holiday && now >= this.nextChatter && this.speak(next.holiday,.16,'holiday')) {
          this.nextChatter = now + 20;
        }
        const line=next.meal;
        if (line && now >= this.nextChatter && this.speak(line, .12, true)) {
          this.lastLine = line; this.nextChatter = now + 12; this.note(1840, now + .12, .19, .023); this.note(2700, now + .29, .15, .013);
        }
        if (next.breathing !== null && now >= this.nextSnore) {
          this.playSnore(next.breathing);
          this.nextSnore = now + 45; // Keep the cabin quiet even under time compression.
        }
        if (next.radio) this.playMusic(s.patrol.seed + slot);
      }
    }
    this.lastHull = s.hull; this.lastFlood = s.flood;
  }
}
