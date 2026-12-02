// Traffic contracts retained after watch decisions moved to Elm.
import type {Volley} from './fleet-action.js';

type Point={x:number;y:number};
type Side='friendly'|'hostile';
type Order='watch'|'approach'|'stop'|'warn'|'fight'|'retreat';
interface Stand {against:string;level:number;range:number;next:number;order:Order;cruise:number;origin?:(Point & {time:number})}
interface Vessel extends Point {id:string;name:string;kind:string;military:boolean;side?:Side;depth?:number;heading:number;speed:number;hull:number;alert:number;attack:number;
  incidental?:boolean;parley?:Stand;disabled?:boolean;flood?:number;lastAttackAt?:number;tracking?:string;report?:Point & {time:number};}
interface Traffic {window:number;next:number;turn:number;volleys:Volley[]}
interface Patrol extends Point {time:number;mission:string;depth:number;heading:number;environment:{chartSeed?:number};patrol:{seed:number};ships:Vessel[];traffic:Traffic;weaponSequence:number}
export type {Patrol as TrafficPatrol, Vessel as TrafficVessel};
