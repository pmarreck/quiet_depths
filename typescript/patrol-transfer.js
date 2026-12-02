// The transfer file and storage effects use the same validation as Continue.
import {serializeSaved} from './serialize-saved.js';
import {captainName} from './captain.js';
import {renderMath} from './render-math-elm.js';

/** @typedef {{status:string,mission:string,patrol:{seed:number},captain?:string}} Patrol */
/** @typedef {(raw:string)=>Promise<Patrol|null>} Decoder */
/** @typedef {(session:unknown)=>void|Promise<unknown>} SessionDecoder */
/** @typedef {'patrol'|'state'|'entry'|'setup'|'backup'|'slot'|'storage'} TransferValidationStage */
/** @typedef {(stage:TransferValidationStage,value:unknown)=>Promise<string|null>|string|null} TransferValidator */
/** @typedef {{patrol:Patrol,station:unknown,image:string,label:string}} PortablePatrol */
/** @typedef {PortablePatrol & {id:number}} SlotFile */
/** @typedef {{mission:string,conditions:{timeOfDay:string,weather:string,changing:boolean},seed:string,captain:string,defaultCaptain:string}} Setup */
/** @typedef {{localStorage:Record<string,unknown>,slots:SlotFile[],current:PortablePatrol|null,started:boolean,setup:Setup}} Backup */
/**
 * @typedef {Object} Station
 * @property {string} view
 * @property {string} previousView
 * @property {Partial<Record<string,number>>} zooms
 * @property {number} rate
 * @property {boolean} paused
 * @property {boolean} sound
 * @property {string|null} selected
 * @property {{x:number,y:number,zoom:number,follow:boolean,reconArea:{x:number,y:number,size:number}|null}} chart
 * @property {{yaw:number,pitch:number,distance:number}|null} orbit
 * @property {'bearings'|'scribbler'|'painter'} instrument
 * @property {number} sonarRange
 * @property {{scribbler:'survey'|'detail',painter:'survey'|'detail'}} profiles
 * @property {unknown[]} papers
 */

/** @param {string} mode @param {object} facts */
export const transfer = (mode, facts) => renderMath({operation:'transferWorkflow',mode,...facts});

/** @type {{slotCount:number,version:number}} */
const catalog = transfer('catalog',{});
export const slotCount=catalog.slotCount;
export const transferVersion=catalog.version;

/** @param {unknown} value @returns {value is Record<string,unknown>} */
export const object = value => transfer('object',{value});

/** @param {PortablePatrol} save @returns {PortablePatrol & {format:string,version:number}} */
export const saveDocument = save => ({...transfer('header',{format:'patrol'}),...save});

/** @param {Backup} state @returns {Backup & {format:string,version:number}} */
export const stateDocument = state => ({...transfer('header',{format:'state'}),...state});

/** @param {string|null} problem */
function acceptResult(problem) {
  if(problem!==null)throw new Error(problem);
}

/** @param {TransferValidator} validate @param {TransferValidationStage} stage @param {unknown} value */
async function accept(validate,stage,value) {
  acceptResult(await validate(stage,value));
}

/** @param {unknown} value @param {Decoder} restore @param {SessionDecoder} checkStation @param {boolean} active @param {TransferValidator} validate @returns {Promise<PortablePatrol>} */
async function readPatrol(value,restore,checkStation,active,validate) {
  await accept(validate,'entry',value);
  const entry=/** @type {PortablePatrol} */ (value);
  const patrol=await restore(JSON.stringify(entry.patrol));
  acceptResult(transfer('restored',{active,present:!!patrol,status:patrol?.status??null}));
  if(transfer('station',{value:entry.station}))await checkStation(entry.station);
  return {patrol:/** @type {Patrol} */ (patrol),station:entry.station,image:entry.image,label:entry.label};
}

/** @param {string} key */
const owned = key => transfer('owned',{key});

/** @param {Storage} storage @returns {Record<string,unknown>} */
export function readStorage(storage) {
  /** @type {Record<string,unknown>} */
  const entries={};
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);if(!key||!owned(key))continue;
    const raw=storage.getItem(key);if(raw!==null)entries[key]=JSON.parse(raw);
  }
  return entries;
}

/** @param {Storage} storage @param {Record<string,unknown>} entries */
export function replaceStorage(storage, entries) {
  const keys=Object.keys(entries);
  if(keys.some(key=>!owned(key)))throw new Error('Unrecognized storage key.');
  // Release the old quota before adding a potentially equally large archive.
  const existing=[];
  for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&owned(key))existing.push(key);}
  for(const key of existing)storage.removeItem(key);
  for(const key of keys)storage.setItem(key,JSON.stringify(entries[key]));
}

/** @param {Record<string,unknown>} entries @param {Decoder} restore @param {TransferValidator} validate */
async function checkStorage(entries,restore,validate) {
  for(const [key,value] of Object.entries(entries)){
    const kind=transfer('storageKind',{key});
    if(kind==='autosave'){
      const patrol=await restore(JSON.stringify(value));
      acceptResult(transfer('autosave',{status:patrol?.status??null}));
      continue;
    }
    const canonical=kind==='captain' ? captainName(value) : kind==='outcome' && object(value) ? captainName(value.captain) : '';
    await accept(validate,'storage',{key,value,canonical});
  }
}

/** @param {string} text @param {'patrol'|'state'} kind @param {Decoder} restore @param {SessionDecoder} checkStation @param {TransferValidator} validate @returns {Promise<PortablePatrol|Backup>} */
export async function decodeFile(text,kind,restore,checkStation,validate) {
  /** @type {unknown} */
  const value=JSON.parse(text);
  await accept(validate,kind,value);
  if(kind==='patrol')return readPatrol(value,restore,checkStation,true,validate);
  const backup=/** @type {Backup} */ (value);
  await accept(validate,'setup',backup.setup);
  const name=backup.setup.defaultCaptain;
  acceptResult(transfer('setup',{name,canonical:captainName(name)}));
  await accept(validate,'backup',backup);
  await checkStorage(backup.localStorage,restore,validate);
  /** @type {number[]} */
  const ids=[];
  const slots=[];
  for(const row of backup.slots){
    await accept(validate,'slot',row);
    acceptResult(transfer('slot',{id:row.id,visited:ids}));
    ids.push(row.id);
    slots.push({...await readPatrol(row,restore,checkStation,true,validate),id:row.id});
  }
  const current=backup.current===null ? null : await readPatrol(backup.current,restore,checkStation,false,validate);
  acceptResult(transfer('current',{started:backup.started,present:current!==null}));
  return {started:backup.started,current,slots,setup:backup.setup,localStorage:backup.localStorage};
}

/** @param {unknown} value @param {(sheet:unknown)=>unknown} readPaper @param {(snapshot:unknown)=>Promise<string|null>|string|null} validate @returns {Promise<Station>} */
export async function checkStation(value,readPaper,validate) {
  const problem=await validate(value);
  if(problem!==null)acceptResult(transfer('bad',{part:problem}));
  const station=/** @type {Station} */ (value);
  /** @type {string[]} */
  const keys=[];
  for(const sheet of station.papers){
    const identifier=object(sheet) ? String(sheet.mode)+'-'+String(sheet.profile) : '';
    acceptResult(transfer('sheet',{sheet,visited:keys,identifier}));
    readPaper(sheet);
    keys.push(identifier);
  }
  return station;
}

/** @param {string} name @param {unknown} payload */
export function downloadJson(name,payload) {
  // Keep the sonar sheets compact even when a patrol has millions of samples.
  /** @type {BlobPart[]} */
  const parts=[];
  for(const [key,value] of Object.entries(/** @type {Record<string,unknown>} */ (payload))){
    const indent=transfer('indentation',{field:key}) ?? undefined;
    parts.push(parts.length?',\n  ':'{\n  ',JSON.stringify(key),': ',serializeSaved(value,indent));
  }
  parts.push('\n}\n');
  const url=URL.createObjectURL(new Blob(parts,{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),60000);
}
