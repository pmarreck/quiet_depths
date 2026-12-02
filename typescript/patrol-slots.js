import {serializeSaved as save} from './serialize-saved.ts';
import {restore} from './simulation.ts';
import {slotCount,transferVersion,transfer,readStorage,replaceStorage} from './patrol-transfer.js';

/** @typedef {NonNullable<Awaited<ReturnType<typeof restore>>>} Restored */
/** @typedef {import('./patrol-transfer.js').Backup} Backup */
/** @typedef {{id:number,version:number,revision:string,image:string,label:string,snapshot:string,station:unknown}} SlotEntry */
/** @typedef {{id:string,setup:Backup['setup'],started:boolean,current:Backup['current']}} ImportedSession */

const storeName='patrols';
export const SLOT_COUNT=slotCount;

/**
 * @template T
 * @param {IDBTransactionMode} mode
 * @param {(store:IDBObjectStore,done:(value:T)=>void,fail:(error:unknown)=>void)=>void} run
 * @returns {Promise<T>}
 */
async function transaction(mode,run) {
  /** @type {IDBDatabase} */
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('quiet-depths-slots',1);
    request.onupgradeneeded=()=>request.result.createObjectStore(storeName,{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(storeName,mode);
      /** @type {T} */
      let result;
      /** @type {unknown} */
      let problem;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(problem||tx.error||new Error('Save storage unavailable.'));
      /** @param {unknown} error */
      const fail=error=>{problem=error;tx.abort();};
      try { run(tx.objectStore(storeName),value=>{result=value;},fail); } catch(error) { fail(error); }
    });
  } finally { db.close(); }
}

/** @returns {Promise<SlotEntry[]>} */
export function allSlotEntries() {
  return transaction('readonly',(store,done)=>{
    const read=store.getAll(IDBKeyRange.bound(1,SLOT_COUNT));
    read.onsuccess=()=>done(read.result);
  });
}
export async function listSlots() {
  return (await allSlotEntries()).map(({id,revision,image,label})=>({id,revision,image,label}));
}

/** @param {number} id @param {{status:string}} patrol @param {string} image @param {string} label @param {unknown} station @returns {SlotEntry} */
function slotEntry(id,patrol,image,label,station) {
  const problem=transfer('slotWrite',{id,status:patrol.status});
  if(problem!==null)throw new Error(problem);
  return {id,version:transferVersion,revision:crypto.randomUUID(),image,label,snapshot:save(patrol),station};
}

/** @param {number} id @param {string} expected @param {{status:string}} state @param {string} image @param {string} label @param {unknown} station @returns {Promise<void>} */
export function writeSlot(id,expected,state,image,label,station=null) {
  const entry=slotEntry(id,state,image,label,station);
  return transaction('readwrite',(store,done,fail)=>{
    const read=store.get(id);
    read.onsuccess=()=>{
      const problem=transfer('slotRevision',{write:true,expected,actual:read.result?.revision??null});
      if(problem!==null){fail(new Error(problem));return;}
      store.put(entry);
    };
  });
}

/** @param {SlotEntry} entry */
export async function unpackSlot(entry) {
  const patrol=transfer('slotVersion',{version:entry.version}) ? await restore(entry.snapshot) : null;
  const problem=transfer('slotReadable',{status:patrol?.status??null});
  if(problem!==null)throw new Error(problem);
  return {id:entry.id,patrol:/** @type {Restored} */ (patrol),image:entry.image,label:entry.label,station:entry.station??null};
}

/** @param {number} id @param {string} expected */
export async function readSlotEntry(id,expected) {
  /** @type {SlotEntry | undefined} */
  const entry=await transaction('readonly',(store,done)=>{
    const read=store.get(id);
    read.onsuccess=()=>done(read.result);
  });
  const problem=transfer('slotRevision',{write:false,expected,actual:entry?.revision??null});
  if(problem!==null)throw new Error(problem);
  return unpackSlot(/** @type {SlotEntry} */ (entry));
}

/** @param {number} id @param {string} expected */
export const loadSlot = async (id,expected) => (await readSlotEntry(id,expected)).patrol;

/** @param {Storage} storage @param {Backup} backup @param {string} token */
export async function installBackup(storage,backup,token) {
  /** @type {ReturnType<typeof readStorage> | null} */
  let previous=null;
  try {
    await transaction('readwrite',(store,done,fail)=>{
      // Hold the slot transaction while replacing the local keyspace.
      const ready=store.getAllKeys();
      ready.onsuccess=()=>{
        try {
          for(const key of transfer('slotKeys',{keys:ready.result}))store.delete(key);
          for(const entry of backup.slots)store.put(slotEntry(entry.id,entry.patrol,entry.image,entry.label,entry.station));
          store.put({id:token,setup:backup.setup,started:backup.started,current:backup.current});
          previous=readStorage(storage);
          replaceStorage(storage,backup.localStorage);
        } catch(error) { fail(error); }
      };
    });
  } catch(error) {
    if(previous!==null)replaceStorage(storage,previous);
    throw error;
  }
}

// The session reviewed by the transfer workflow before reloading the page.
/** @param {string} token @param {boolean} remove @returns {Promise<ImportedSession | undefined>} */
export function importedSession(token,remove=false) {
  return transaction(remove?'readwrite':'readonly',(store,done)=>{
    const read=remove ? store.delete(token) : store.get(token);
    read.onsuccess=()=>done(read.result);
  });
}
