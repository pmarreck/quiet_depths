import {readingsOf} from './worker-readings.js';
import {patrolStorage,storageKeys} from './patrol-storage.js';

/** @typedef {{military?:boolean,side?:string,playerDamaged?:boolean,hull:number,kind:string}} Ship */
/** @typedef {{ships:number,submarines:number}} Counts */

/** @param {{ships: Ship[]}} state @returns {Counts} */
export function patrolKills(state) {
  return {...readingsOf(state).report.kills};
}

/** @param {Pick<Storage,'getItem'|'setItem'>} storage @param {{patrolId?:string,ships:Ship[]}} state */
export function saveServiceRecord(storage, state) {
  const report=state.patrolId ? readingsOf(state).report : null;
  const counts=report && {...report.kills,civiliansRescued:report.civiliansRescued};
  if (counts && report.aircraftDowned !== undefined) counts.aircraftDowned=report.aircraftDowned;
  const key=patrolStorage('serviceKey',{id:state.patrolId??null,counts});
  if(key===null)return;

  /** @type {string | null} */
  let previous=null;
  try { previous=storage.getItem(key)??null; } catch { /* The replacement can still succeed. */ }
  const next=patrolStorage('serviceUpdate',{previous,current:counts});
  if(next!==null)storage.setItem(key,JSON.stringify(next));
}

/** @param {Pick<Storage,'key'|'length'|'getItem'>} storage @returns {string[]} */
export function serviceEntries(storage) {
  const entries=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(!key?.startsWith(storageKeys.service))continue;
    try {
      const raw=storage.getItem(key);
      if(raw!==null)entries.push(raw);
    } catch {}
  }
  return entries;
}
