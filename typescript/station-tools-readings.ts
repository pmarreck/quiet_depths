import type {PeriscopeTools_Reading,ChartTools_Reading,MobileBoatActions_Reading,GunTools_Reading} from './elm-ports.ts';
import type {World} from './patrol-world.ts';
import {equipmentOutput} from './equipment.ts';
export function periscopeReading(s:World,c:{view:string;zoom:number;tower:boolean;active:boolean;mastKey:string;photoKey:string;alignEnabled:boolean;mastEnabled:boolean;photoEnabled:boolean;zoomInEnabled:boolean;zoomOutEnabled:boolean}):PeriscopeTools_Reading{const {view,zoom,tower,active}=c;return {atScope:view==='scope',alignEnabled:c.alignEnabled,
   mast:{raised:!!s.scope,key:c.mastKey,enabled:c.mastEnabled,photoKey:c.photoKey,photoEnabled:c.photoEnabled},
   zoom:{shown:['scope','tower','gun'].includes(view),readout:(view==='scope'?6*zoom:zoom).toFixed(zoom<2?1:0)+'×',inEnabled:c.zoomInEnabled,outEnabled:c.zoomOutEnabled,binoculars:tower&&active}};}
export function chartToolsReading(s:World,c:{view:string;extract:boolean;clearEnabled:boolean;homeEnabled:boolean;reconEnabled:boolean}):ChartTools_Reading{const {view,extract}=c;return {shown:view==='chart',clearEnabled:c.clearEnabled,
   home:{shown:!s.convoy,label:s.mission==='sneaky-seamen'?'PLOT GATE B':s.mission==='tiebreaker'&&!extract?'AWAIT FLEET CLEARANCE':'PLOT EXTRACTION',enabled:c.homeEnabled},
   recon:!!s.difficulty.satellite,reconEnabled:c.reconEnabled};}
export function subActionsReading(s:World,enabled:Record<'engine'|'silent'|'stop'|'decoy'|'repair'|'diesel',boolean>,dieselModeOptions:{value:string;label:string}[]):MobileBoatActions_Reading{return {engine:s.engine.toUpperCase(),silent:s.silent,diesel:s.engine==='diesel',dieselMode:s.dieselMode,dieselModes:dieselModeOptions,
   enabled:{engine:enabled.engine,silent:enabled.silent,stop:enabled.stop,decoy:enabled.decoy,repair:enabled.repair,diesel:enabled.diesel}};}
export function gunToolsReading(s:World,c:{gun:boolean;active:boolean;fireKey:string;canIssue:boolean;held:boolean;aimEnabled:boolean}):GunTools_Reading{const {gun,active}=c;return {shown:gun,fireKey:c.fireKey,triggerEnabled:c.canIssue&&gun&&active&&s.gun.ammo>0&&equipmentOutput(s,'deckgun')>0,held:c.held,
  aimEnabled:c.canIssue&&c.aimEnabled,sight:!equipmentOutput(s,'deckgun')?'DECK GUN OFFLINE':`${s.gun.ammo} ROUNDS · ELEV ${s.gun.elevation.toFixed(1)}°`};}
