import {transmissionNotice} from './sonar-transmitters.ts';
import {suspicionLabel} from './suspicion.ts';
import {DAY_SECONDS} from './environment.ts';
import {threats, etaText} from './torpedo-watch.ts';
import {bearing, delta, distance} from './mechanics.ts';
import {readingsOf} from './worker-readings.ts';
import type {World} from './patrol-world.ts';

export interface Notice {id: string; text: string; critical?: boolean}

export function patrolNotices(s: World, opticalActive: boolean, soundOn: boolean, view: string, rate = 1, paused = false): Notice[] {
  if (s.status !== 'patrol') return [];
  const notices: Notice[] = [], facts = readingsOf(s).notices;
  const append = (items: readonly Notice[]) => {for (const n of items) notices.push({...n});};
  for (const t of threats(s)) {
    const arrival = t.arrival as number;
    const shipTime = new Date(1000 * (s.environment.startHour * 3600 + (arrival % DAY_SECONDS) * 86400 / DAY_SECONDS)).toISOString().slice(11, 16);
    notices.push({id: 'torpedo-' + t.id, text: 'Torpedo likely targeting us! ETA ' + shipTime + ' ship · ' + etaText(arrival, s.time, rate, paused) + ' · T' + t.id, critical: true});
  }
  append(facts.hazards);
  const sonar = transmissionNotice(s);
  if (sonar) notices.push({id: 'sonar-transmission', text: sonar});
  append(facts.damage);
  if (s.difficulty?.showSuspicion !== false && facts.detectionPercent !== null) notices.push({id: 'detection', text: suspicionLabel(s) + ' · enemy suspicion ' + facts.detectionPercent + '%'});
  if (facts.fleet) append([facts.fleet]);
  const hail = readingsOf(s).lamp.hail;
  if (facts.hail && hail !== null) notices.push({id: 'signal-watch', text: hail});
  if (facts.telegram) append([facts.telegram]);
  if (s.difficulty?.airSupport !== false && facts.air) append([facts.air]);
  // Half the helm's 0.1° input step keeps rounding residue from raising a notice.
  if (view !== 'drone' && s.speed === 0 && Math.abs(delta(s.targetHeading, s.heading)) >= .05) {
    notices.push({id: 'course', text: 'Course correction requires forward or reverse movement.'});
  }
  const strike = s.lightning.at(-1);
  if (opticalActive && strike && s.time - strike.time <= 5) {
    const direction = String(Math.round(bearing(s, strike)) % 360).padStart(3, '0');
    notices.push({id: 'lightning', text: 'Lightning · ' + direction + '° · ' + (distance(s, strike) / 1000).toFixed(1) + ' km' + (soundOn ? ' · Thunder traveling' : ' · Enable sound for thunder')});
  }
  append(facts.reports);
  return notices;
}

export function sonarLayout(width: number, height: number, mini = false) {
  if (mini) return {cx: width / 2, cy: height * .49, radius: Math.min(width * .35, height * .32)};
  const top = height >= 190 ? 55 : height >= 140 ? 32 : 18, room = Math.max(0, height - top - 48);
  return {cx: width / 2, cy: (height + top) / 2, radius: Math.min(Math.max(0, width / 2 - 34), room / 2)};
}
export function hydrophoneStrength(angles: number[], bearing: number): number {
  return Math.min(1, angles.reduce((total, a) => total + Math.exp(-((delta(a, bearing) / 4.5) ** 2)), 0));
}
export const SONAR_RANGES = [1500, 3000, 6000];
// A passive bearing stays on its lettered spoke when the range scale changes.
export const sonarRangeFraction = (range: number | null, scale: number) => range === null ? .78 : range <= scale ? range / scale : null;

// Keep interactive row elements alive while telemetry changes underneath a press.
export function reconcileKeyedChildren<T>(container: HTMLElement, items: T[], keyOf: (item: T) => unknown, create: (item: T) => HTMLElement, update: (node: HTMLElement, item: T) => void): void {
  const old = new Map([...container.children].map(node => [(node as HTMLElement).dataset.rowKey, node as HTMLElement])), keep = new Set<Element>();
  items.forEach((item, index) => {
    const key = String(keyOf(item));
    let node = old.get(key);
    if (!node) { node = create(item); node.dataset.rowKey = key; }
    update(node, item); keep.add(node);
    if (container.children[index] !== node) container.insertBefore(node, container.children[index] || null);
  });
  for (const node of [...container.children]) if (!keep.has(node)) node.remove();
}

