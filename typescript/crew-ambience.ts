import {hash01, type Environment} from './environment.ts';
import {crewOnAlert, crewPeriod, crewHushed, crewRestClear} from './worker-readings.ts';
import {messClips, messPools} from './page-catalog.js';
import {EveningRadio} from './evening-radio.js';
import type {World} from './patrol-world.ts';
export {crewPeriod};

const clips = [...messClips, 'happy-new-year', 'merry-christmas', 'hit', 'hit-alt', 'leak', 'leak-alt', 'hit-quiet', 'leak-quiet', 'power-restored'];

export function messLine(period: ReturnType<typeof crewPeriod>, choice: number, last?: string) {
  if (!period || !Object.hasOwn(messPools, period)) return;
  const pools: Record<string, string[]> = messPools[period as keyof typeof messPools];
  const pool = last && Object.hasOwn(pools, last) ? pools[last] : pools[''];
  return pool[Math.floor(choice * pool.length)];
}
type Voice = AudioScheduledSourceNode;
type Routine = boolean | 'holiday';

export function quietForSleep(s: World, alert = crewOnAlert(s)): boolean {
  return !alert && crewRestClear(s);
}

export class CrewAmbience {
  context: BaseAudioContext; bus: GainNode; radio: EveningRadio;
  reports: Set<Voice>; routineSources: Set<Voice>; holidaySources: Set<Voice>; clips: Map<string, AudioBuffer>;
  state: World | null; slot: number; nextHit: number; nextLeak: number; lastHull: number; lastFlood: number;
  // Set when a patrol is first heard, or when a sound first plays.
  declare nextSnore: number; declare nextChatter: number; declare goodnightDay: number; declare lastLine: string;
  declare reaction: {at: number; line: string} | null;
  declare snore: {gain: GainNode; source: AudioBufferSourceNode} | null | undefined;
  declare snoreBuffer: AudioBuffer | undefined;

  constructor(context: BaseAudioContext, master: AudioNode) {
    this.context = context; this.bus = context.createGain(); this.bus.gain.value = 0; this.bus.connect(master);
    this.radio = new EveningRadio(context, this.bus); this.reports = new Set(); this.routineSources = new Set(); this.holidaySources = new Set(); this.clips = new Map();
    this.state = null; this.slot = -1; this.nextHit = 0; this.nextLeak = 0; this.lastHull = 100; this.lastFlood = 0;
    if (typeof context.decodeAudioData === 'function') for (const name of clips) {
      fetch(new URL(`crew/${name}.mp3`, import.meta.url)).then(response => {
        if (!response.ok) throw Error('Crew clip unavailable');
        return response.arrayBuffer();
      }).then(data => context.decodeAudioData(data)).then(buffer => this.clips.set(name, buffer)).catch(() => {});
    }
  }

  track(source: Voice, gain: GainNode, group: Set<Voice>): void {
    group.add(source);
    source.onended = () => { group.delete(source); source.disconnect(); gain.disconnect(); };
  }

  stopGroup(group: Set<Voice>): void {
    for (const source of group) source.stop();
    group.clear();
  }

  speak(name: string, volume: number, routine: Routine = false): true | undefined {
    const buffer = this.clips.get(name);
    if (!buffer) return;
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    source.buffer = buffer; gain.gain.value = volume;
    this.track(source, gain, routine === 'holiday' ? this.holidaySources : routine ? this.routineSources : this.reports);
    source.connect(gain).connect(this.bus); source.start();
    return true;
  }

  note(frequency: number, when: number, length: number, volume: number, type: OscillatorType = 'sine'): void {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency; gain.gain.setValueAtTime(.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + .025); gain.gain.exponentialRampToValueAtTime(.0001, when + length);
    this.track(oscillator, gain, this.routineSources); oscillator.connect(gain).connect(this.bus); oscillator.start(when); oscillator.stop(when + length + .04);
  }

  stopSnore(): void {
    if (!this.snore) return;
    const {gain, source} = this.snore, t = this.context.currentTime;
    gain.gain.setTargetAtTime(0, t, .025); source.stop(t + .12); this.snore = null;
  }

  playSnore(seed: number): void {
    if (this.snore) return;
    const c = this.context;
    if (!this.snoreBuffer) {
      const rate = c.sampleRate, buf = c.createBuffer(1, Math.ceil(rate * 2.6), rate), pcm = buf.getChannelData(0);
      let phase = 0, breath = 0, noise = 41;
      for (let i = 0; i < pcm.length; i++) {
        const t = i / rate, inhale = t < 1.4, u = inhale ? t / 1.4 : (t - 1.4) / 1.2, envelope = Math.sin(Math.PI * u) ** 2;
        noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
        breath = .88 * breath + .12 * (noise / 2147483648 - 1);
        phase += 2 * Math.PI * (inhale ? 42 + 13 * envelope : 34) / rate;
        pcm[i] = envelope * (inhale ? .6 : .2) * (breath * 1.3 + .18 * Math.sin(phase * 3) + .12 * Math.sin(phase * 6)) * (.65 + .35 * Math.sin(phase));
      }
      this.snoreBuffer = buf;
    }
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = this.snoreBuffer;
    if (source.playbackRate) source.playbackRate.value = .9 + .18 * seed;
    gain.gain.value = .45; source.connect(gain).connect(this.bus);
    this.snore = {gain, source};
    source.onended = () => { if (this.snore?.source === source) this.snore = null; source.disconnect(); gain.disconnect(); };
    source.start();
  }

  playMusic(seed: number) {
    return this.radio.play(hash01(seed, 144), hash01(seed, 145));
  }

  distantSound(s: World, event: {type?: string; id: number; perceived?: {distance: number}}): void {
    if (this.state !== s || this.reaction || crewHushed(s) || this.context.currentTime < this.nextChatter) return;
    if (!['blast', 'detonation', 'thunder', 'collapse', 'implosion'].includes(event.type as string) || !((event.perceived?.distance as number) >= 500)) return;
    const roll = hash01(s.patrol.seed, event.id + 8520);
    if (roll < .22) this.reaction = {at: this.context.currentTime + 1.2, line: roll < .11 ? 'what-noise' : 'hear-that'};
  }

  update(s: World, e: Environment, active: boolean): void {
    if (this.state !== s) {
      this.radio.stop(); this.stopGroup(this.holidaySources); this.stopGroup(this.routineSources); this.stopGroup(this.reports); this.stopSnore();
      this.state = s; this.lastHull = s.hull; this.lastFlood = s.flood; this.slot = -1;
      this.nextHit = this.nextLeak = this.nextSnore = this.nextChatter = 0; this.reaction = null; this.goodnightDay = -1; this.lastLine = '';
    }
    const now = this.context.currentTime, quiet = crewHushed(s);
    const alert = crewOnAlert(s), period = crewPeriod(s), sleeping = active && period === 'sleep' && quietForSleep(s, alert);
    const holidayQuiet = e.holiday && active && !crewOnAlert(s, false);
    if (!holidayQuiet) this.stopGroup(this.holidaySources);
    if (!active || alert) this.stopGroup(this.routineSources);
    if (!active) this.stopGroup(this.reports);
    if (!active || alert || period !== 'music') this.radio.stop();
    const day = Math.floor((s.environment.startHour + s.time / 120) / 24);
    if (period === 'lights-out' && alert) this.goodnightDay = day;
    if (!active || quiet) this.reaction = null;
    if (!sleeping) this.stopSnore();
    this.bus.gain.setTargetAtTime(active ? (quiet ? .08 : .7) : 0, now, .09);
    if (active) {
      if (e.holiday === 'new-year' && e.hour < .08 && holidayQuiet && s.newYearWatch !== e.day && this.speak('happy-new-year', .17, 'holiday')) s.newYearWatch = e.day;
      if (!alert && period === 'lights-out' && this.goodnightDay !== day && this.speak('goodnight', .12, true)) this.goodnightDay = day;
      if (this.reaction && now >= this.reaction.at) { this.speak(this.reaction.line, .16); this.reaction = null; this.nextChatter = now + 30; }
      const alternative = hash01(s.patrol.seed, Math.floor(s.time * 4) + 1800) < .5;
      if (s.hull < this.lastHull - 1 && s.time >= this.nextHit) { this.speak(quiet ? 'hit-quiet' : alternative ? 'hit-alt' : 'hit', quiet ? .34 : .29); this.nextHit = s.time + 16; }
      if (s.flood > this.lastFlood + .15 && s.time >= this.nextLeak) { this.speak(quiet ? 'leak-quiet' : alternative ? 'leak-alt' : 'leak', quiet ? .32 : .26); this.nextLeak = s.time + 20; }
      const slot = Math.floor(s.time / 19);
      if (this.slot !== slot) {
        this.slot = slot;
        const choice = hash01(s.patrol.seed, slot + 1100);
        const holidayWatch = e.holiday === 'christmas' ? e.hour >= 18 && e.hour < 23 : e.holiday === 'new-year' && e.hour >= 7 && e.hour < 23;
        if (holidayWatch && holidayQuiet && now >= this.nextChatter && hash01(s.patrol.seed, slot + 19372) < .065) {
          if (this.speak(e.holiday === 'christmas' ? 'merry-christmas' : 'happy-new-year', .16, 'holiday')) this.nextChatter = now + 20;
        }
        const line = messLine(period, hash01(s.patrol.seed, slot + 1150), this.lastLine);
        if (!alert && line && choice < .72 && now >= this.nextChatter) {
          this.speak(line, .12, true); this.lastLine = line; this.nextChatter = now + 12; this.note(1840, now + .12, .19, .023); this.note(2700, now + .29, .15, .013);
        }
        if (sleeping && choice < .12 && now >= this.nextSnore) {
          this.playSnore(choice / .12);
          this.nextSnore = now + 45; // Keep the cabin quiet even under time compression.
        }
        if (!alert && period === 'music' && choice < .37) this.playMusic(s.patrol.seed + slot);
      }
    }
    this.lastHull = s.hull; this.lastFlood = s.flood;
  }
}
