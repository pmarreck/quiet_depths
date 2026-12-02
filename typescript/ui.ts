import {transmissionNotice} from './sonar-transmitters.ts';
import {delta} from './mechanics.ts';
import {readingsOf} from './worker-readings.ts';
import type {StatusTicker_Notice,StatusTicker_Reading} from './elm-ports.ts';
import type {World} from './patrol-world.ts';

function tickerNotice(n: {id:string; text:string; critical?:boolean}): StatusTicker_Notice {
  return {id:n.id,text:n.text,critical:n.critical??null};
}

export function noticeInput(s: World, opticalActive: boolean, soundOn: boolean, view = '', rate = 1, paused = false, blackout = false): StatusTicker_Reading {
  const {notices,watch,lamp} = readingsOf(s);
  const strike = s.lightning.at(-1);
  return {
    context: {status:s.status,blackout,opticalActive,soundOn,showSuspicion:s.difficulty?.showSuspicion!==false,
      airSupport:s.difficulty?.airSupport!==false,view,rate,paused,time:s.time,startHour:s.environment.startHour,
      heading:Number(s.heading),targetHeading:Number(s.targetHeading),speed:Number(s.speed),x:Number(s.x),y:Number(s.y),strike:strike??null},
    facts: {threats:watch.threats.map(({id,arrival})=>({id,arrival})),hazards:notices.hazards.map(tickerNotice),transmission:transmissionNotice(s),
      damage:notices.damage.map(tickerNotice),suspicion:notices.detectionPercent,suspicionLabel:watch.suspicion,
      fleet:notices.fleet?tickerNotice(notices.fleet):null,hailRequested:notices.hail,hail:lamp.hail,
      telegram:notices.telegram?tickerNotice(notices.telegram):null,air:notices.air?tickerNotice(notices.air):null,
      reports:notices.reports.map(tickerNotice)},
  };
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

