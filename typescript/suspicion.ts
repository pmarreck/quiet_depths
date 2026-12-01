// Suspicion wording is computed in Elm and arrives with every worker world.
import {readingsOf} from './worker-readings.ts';

type Point={x:number;y:number};
type Clue=Point & {time:number};
export type SuspicionWatch=Point & {alert:number;heading:number;id:string;kind:string;depth?:number;clue?:Clue;nextInquiry?:number};
export type SuspicionPatrol=Point & {time:number;heading:number;depth:number;patrol:{seed:number};difficulty:{pingDetection:number;detection:number;pursuit:number}};

export const suspicionLabel = (s: object) => readingsOf(s).watch.suspicion;
