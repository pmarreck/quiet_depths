import {serializeSaved as save} from './serialize-saved.js';
import {photoArchive} from './photos.js';
import {saveServiceRecord} from './service-record.js';
import {recordOutcome} from './captain.js';
import {patrolStorage,storageKeys} from './patrol-storage.js';

/** @typedef {import('./patrol-world.ts').World} World */

/** @template {{status:string}} P @param {P | null | undefined} saved @param {P | null | undefined} current @returns {P | null} */
export function resumablePatrol(saved, current) {
  const source = patrolStorage('resume', {saved:saved?.status??null,current:current?.status??null});
  switch(source){
    case 'saved':return saved ?? null;
    case 'current':return current ?? null;
    default:return null;
  }
}

// Browser storage can refuse a write at any time; report what was kept.
/** @param {Storage} storage @param {World} state @param {boolean} started */
export function persistPatrol(storage, state, started) {
  const plan = patrolStorage('save', {status:state.status,started});
  if(plan==='keep')return false;
  if(plan==='write')storage.setItem(storageKeys.autosave,save({...state,photoArchive:[]}));
  else storage.removeItem(storageKeys.autosave);
  let photosSaved=true,recordSaved=true;
  try { storage.setItem(storageKeys.photos,save(photoArchive(state))); } catch { photosSaved=false; }
  try { if(plan==='retire')saveServiceRecord(storage,state); } catch { recordSaved=false; }
  try { recordOutcome(storage,state); } catch { recordSaved=false; }
  return {photosSaved,recordSaved};
}
