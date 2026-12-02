import {serializeSaved} from './serialize-saved.ts';
// Versioned plain JSON. The patrol decoder is shared with the normal Continue path.
import {captainName,captainPreference,outcomePrefix,validOutcome} from './captain.ts';
import {shortcutActions,allowedShortcut} from './shortcuts.ts';
import {difficultyControls} from './difficulty.ts';

export const slotCount=6;
export const transferVersion=1;
export const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
type Json=unknown;
type Patrol={status:string;mission:string;patrol:{seed:number};captain?:string};
// The simulation's restore, which answers asynchronously.
type Decoder=(raw:string)=>Promise<Patrol|null>;
type SessionDecoder=(session:unknown)=>void|Promise<unknown>;
export type TransferValidationStage='patrol'|'state'|'entry'|'setup'|'backup'|'slot';
export type TransferValidator=(stage:TransferValidationStage,value:unknown)=>Promise<string|null>|string|null;
export interface PortablePatrol {patrol:Patrol;station:unknown;image:string;label:string}
export interface SlotFile extends PortablePatrol {id:number}
export interface Setup {mission:string;conditions:{timeOfDay:string;weather:string;changing:boolean};seed:string;captain:string;defaultCaptain:string}
export interface Backup {localStorage:Record<string,Json>;slots:SlotFile[];current:PortablePatrol|null;started:boolean;setup:Setup}
export const saveDocument=(save:PortablePatrol)=>({format:'Quiet Depths patrol',version:transferVersion,...save});
export const stateDocument=(state:Backup)=>({format:'Quiet Depths state',version:transferVersion,...state});
const bad=(what:string):never=>{throw new Error('Invalid '+what+'. No changes made.');};
async function accept(validate:TransferValidator,stage:TransferValidationStage,value:unknown){
  const problem=await validate(stage,value);
  if(problem!==null)throw new Error(problem);
}
async function readPatrol(value:unknown,restore:Decoder,checkStation:SessionDecoder,active:boolean,validate:TransferValidator):Promise<PortablePatrol>{
  await accept(validate,'entry',value);
  const entry=value as PortablePatrol;
  const patrol=await restore(JSON.stringify(entry.patrol));
  if(!patrol||active&&patrol.status!=='patrol')return bad('patrol snapshot');
  if(entry.station!==null)await checkStation(entry.station);
  return {patrol,station:entry.station,image:entry.image,label:entry.label};
}
const safeCount=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const owned=(key:string)=>key.startsWith('quiet-depths-');
export function readStorage(storage:Storage):Record<string,Json>{
  const entries:Record<string,Json>={};
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);if(!key||!owned(key))continue;
    const raw=storage.getItem(key);if(raw!==null)entries[key]=JSON.parse(raw);
  }
  return entries;
}
export function replaceStorage(storage:Storage,entries:Record<string,Json>){
  const keys=Object.keys(entries);
  if(keys.some(key=>!owned(key)))throw new Error('Unrecognized storage key.');
  // Release the old quota before adding a potentially equally large archive.
  const existing:string[]=[];
  for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&owned(k))existing.push(k);}
  for(const k of existing)storage.removeItem(k);
  for(const k of keys)storage.setItem(k,JSON.stringify(entries[k]));
}
async function checkStorage(entries:Record<string,unknown>,restore:Decoder,photo:(p:unknown)=>boolean){
  for(const [k,v] of Object.entries(entries)){
    if(!owned(k))bad('storage key');
    if(k==='quiet-depths-v1'&&(await restore(JSON.stringify(v)))?.status!=='patrol')bad('autosave');
    if(k==='quiet-depths-photos-v1'&&(!Array.isArray(v)||v.length>24||!v.every(photo)))bad('photo archive');
    if(k.startsWith(outcomePrefix)&&(!/^[0-9a-f]{32}$/.test(k.slice(outcomePrefix.length))||!validOutcome(v)))bad('captain record');
    if(k.startsWith('quiet-depths-service-record-v1:')&&(!object(v)||!safeCount(v.ships)||!safeCount(v.submarines)))bad('service record');
    if(k===captainPreference&&(typeof v!=='string'||v!==captainName(v)))bad('captain name');
    if(k==='quiet-depths-invert-rov-pitch'&&typeof v!=='boolean')bad('ROV settings');
    if(k==='quiet-depths-shortcuts-v1'&&(!object(v)||!Object.entries(v).every(([id,key])=>Object.hasOwn(shortcutActions,id)&&allowedShortcut(key))))bad('shortcuts');
    if(k==='quiet-depths-difficulty-v1'&&(!object(v)||!difficultyControls.every(c=>!(c.id in v)||('min' in c?typeof v[c.id]==='number'&&Number(v[c.id])>=c.min&&Number(v[c.id])<=c.max:typeof v[c.id]==='boolean'))))bad('difficulty settings');
    if(k==='quiet-depths-radio-history-v1'&&(!Array.isArray(v)||v.length>2||!v.every(n=>Number.isInteger(n)&&n>=1&&n<=8)))bad('radio history');
  }
}
export async function decodeFile(text:string,kind:'patrol'|'state',restore:Decoder,checkStation:SessionDecoder,photo:(p:unknown)=>boolean,validate:TransferValidator){
  const v:unknown=JSON.parse(text);
  await accept(validate,kind,v);
  if(kind==='patrol')return readPatrol(v,restore,checkStation,true,validate);
  const backup=v as Backup;
  await accept(validate,'setup',backup.setup);
  if(captainName(backup.setup.defaultCaptain)!==backup.setup.defaultCaptain)return bad('mission setup');
  await accept(validate,'backup',backup);
  await checkStorage(backup.localStorage,restore,photo);
  const ids=new Set<number>(),slots=[];
  for(const row of backup.slots){
    await accept(validate,'slot',row);
    if(ids.has(row.id))return bad('save slot');
    ids.add(row.id);slots.push({...await readPatrol(row,restore,checkStation,true,validate),id:row.id});
  }
  const current=backup.current===null?null:await readPatrol(backup.current,restore,checkStation,false,validate);
  if(backup.started&&!current)return bad('live patrol');
  return {started:backup.started,current,slots,setup:backup.setup,localStorage:backup.localStorage} satisfies Backup;
}

export interface Station {
 view:string;previousView:string;zooms:Partial<Record<string,number>>;rate:number;paused:boolean;sound:boolean;selected:string|null;
 chart:{x:number;y:number;zoom:number;follow:boolean;reconArea:{x:number;y:number;size:number}|null};
 orbit:{yaw:number;pitch:number;distance:number}|null;
 instrument:'bearings'|'scribbler'|'painter';sonarRange:number;profiles:{scribbler:'survey'|'detail';painter:'survey'|'detail'};papers:unknown[];
}
export async function checkStation(v:unknown,readPaper:(sheet:unknown)=>unknown,validate:(snapshot:unknown)=>Promise<string|null>|string|null):Promise<Station> {
  const problem=await validate(v);
  if(problem!==null)return bad(problem);
  const station=v as Station;
  const keys=new Set();
  for(const sheet of station.papers){
    if(!object(sheet))return bad('sonar sheets');
    const key=String(sheet.mode)+'-'+String(sheet.profile);
    if(keys.has(key))return bad('sonar sheets');
    readPaper(sheet);keys.add(key);
  }
  return station;
}

export function downloadJson(name:string,payload:unknown){
  // Sonar archives can contain millions of byte samples. Keep a paper strip
  // compact and readable as one JSON array, without indentation per sample.
  const parts:BlobPart[]=[];
  for(const [key,value] of Object.entries(payload as Record<string,unknown>)){
    const indent=key==='slots'||key==='current'||key==='station'?undefined:2;
    parts.push(parts.length?',\n  ':'{\n  ',JSON.stringify(key),': ',serializeSaved(value,indent));
  }
  parts.push('\n}\n');
  const url=URL.createObjectURL(new Blob(parts,{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),60000);
}
