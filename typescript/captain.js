import {renderMath} from './render-math-elm.js';

/** @typedef {{captain?:string,patrol:{seed:number}}} NamedPatrol */
/** @typedef {import('./elm-ports.ts').CaptainService_Outcome} Outcome */

/** @param {string} mode @param {object} facts */
const captain = (mode, facts) => renderMath({operation:'captainStorage',mode,...facts});

/** @type {{captain:string,outcomes:string}} */
const keys = captain('keys',{});
export const captainPreference=keys.captain;
export const outcomePrefix=keys.outcomes;

/** @param {unknown} value @returns {string} */
export function captainName(value) {
  const tokens=typeof value==='string' ? Array.from(value.normalize('NFC')) : [];
  return captain('name',{tokens});
}

/** @param {unknown} value @returns {boolean} */
export function validSavedCaptain(value) {
  return captain('validName',{given:value!==undefined,original:value,name:captainName(value)});
}

/** @param {number} seed @returns {string} */
export const humorousName = seed => captain('suggest',{seed});

/** @param {NamedPatrol} patrol @returns {string} */
export const patrolCaptain = patrol => captain('captain',{name:captainName(patrol.captain),seed:patrol.patrol.seed});

// Patrols predating the per-run ID have only their mission and seed for identity.
/** @param {{mission:string,patrol:{seed:number}}} patrol @returns {string} */
export function legacyPatrolId(patrol) {
  const mission=Array.from(patrol.mission,character=>character.charCodeAt(0));
  return captain('id',{mission,seed:patrol.patrol.seed});
}

/** @param {string} value */
const safeFilenamePart = value => value.normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu,'_').replace(/^_+|_+$/g,'');

/** @param {string} name @param {string} mission @returns {string} */
export function transferFilename(name, mission=undefined) {
  return captain('filename',{name:safeFilenamePart(name),mission:mission ? safeFilenamePart(mission) : null});
}

/** @param {unknown} row @returns {Outcome | null} */
function decodedOutcome(row) {
  if(!row || typeof row!=='object')return null;
  const {captain:name,won,partial}=/** @type {{captain?:unknown,won?:unknown,partial?:unknown}} */ (row);
  const fields=partial===undefined ? {captain:name,won} : {captain:name,won,partial};
  return captain('readOutcome',{canonical:captainName(name),row:fields});
}

/** @param {unknown} row @returns {boolean} */
export const validOutcome = row => decodedOutcome(row)!==null;

/** @param {Storage} storage @param {NamedPatrol & {patrolId?:string,status:string}} patrol */
export function recordOutcome(storage, patrol) {
  const key=captain('outcomeKey',{id:patrol.patrolId??null,status:patrol.status});
  if(key===null)return;
  const name=patrolCaptain(patrol);
  if(storage.getItem(key)===null)storage.setItem(key,JSON.stringify(captain('outcome',{name,status:patrol.status})));
}

/** @param {Storage} storage @returns {Outcome[]} */
export function readCaptainOutcomes(storage) {
  const outcomes=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(!key?.startsWith(outcomePrefix))continue;
    let row;
    try { row=JSON.parse(storage.getItem(key)??'null'); } catch { continue; }
    const outcome=decodedOutcome(row);
    if(outcome!==null)outcomes.push(outcome);
  }
  return outcomes;
}
