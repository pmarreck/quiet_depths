// End-of-patrol rules and wording arrive with the worker snapshot.
// The page adds the captain's own line and isolates the returned records.
import {readingsOf} from './worker-readings.ts';
import type {World} from './patrol-world.ts';

export interface PatrolReport {
  title: string; captain: string; body: string; medal: string | null; stamp: {title: string; angle: number} | null;
  debrief: string[]; stats: {label: string; value: string}[];
}

export function patrolVictory(s: World): string {return readingsOf(s).report.victory;}

export function patrolReport(s: World, captain: string): PatrolReport {
 const value=readingsOf(s).report.details;
 if(value===null)throw new Error('Mission '+s.mission+' has no partial credit');
 return {...value,captain,stamp:value.stamp?{...value.stamp}:null,debrief:[...value.debrief],stats:value.stats.map(stat=>({...stat}))};
}
