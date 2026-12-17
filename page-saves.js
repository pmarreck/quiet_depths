import {listSlots,writeSlot,readSlotEntry,allSlotEntries,unpackSlot,installBackup,importedSession} from './patrol-slots.js';
import {readStorage,saveDocument,stateDocument,decodeFile,downloadJson} from './patrol-transfer.js';
import {captainName,patrolCaptain,transferFilename} from './captain.js';
import {renderMath} from './render-math-elm.js';

/** @typedef {object & {captain?:string,photoArchive?:unknown[]}} SavesPatrol */
/** @typedef {Awaited<ReturnType<typeof readSlotEntry>>['patrol']} Loaded */
/** @typedef {import('./patrol-transfer.js').PortablePatrol} PortablePatrol */
/** @typedef {import('./patrol-transfer.js').Backup} Backup */
/** @typedef {import('./patrol-transfer.js').Setup} Setup */
/** @typedef {import('./patrol-transfer.js').TransferValidator} TransferValidator */
/** @typedef {Loaded | PortablePatrol['patrol']} Restored */
/** @typedef {{id:number,revision:string,image:string,label:string}} SlotRow */
/** @typedef {{id:number,revision:string}} SlotCommand */
/** @typedef {{action:string,id:number,revision:string,setup:Pick<Setup,'mission'|'conditions'>}} TransferCommand */
/** @typedef {{kind:'import',format:'patrol'|'state',accept:string}|{kind:'export',format:'slot'|'state'|'current'}} Action */
/** @typedef {{notice:string,question:string,asking:boolean}} Reading */
/**
 * @typedef {{
 *  showSlots:{send:(reading:{entries:SlotRow[],message:string,canSave:boolean})=>void},
 *  saveSlot:{subscribe:(handler:(command:SlotCommand)=>void)=>void},
 *  readSlot:{subscribe:(handler:(command:SlotCommand)=>void)=>void},
 *  transferFile:{subscribe:(handler:(command:TransferCommand)=>void)=>void},
 *  transferReading:{send:(reading:Reading)=>void},
 *  transferOrder:{subscribe:(handler:(order:string)=>void)=>void}
 * }} SavesPorts
 */
/**
 * @template {SavesPatrol} P
 * @template {Restored} R
 * @typedef {Object} SavesPage
 * @property {SavesPorts} ports
 * @property {()=>P|null} briefingPatrol
 * @property {()=>P} live
 * @property {()=>boolean} started
 * @property {()=>unknown[]} library
 * @property {()=>Promise<void>} settlePhotos
 * @property {()=>unknown} station
 * @property {(data:unknown)=>Promise<unknown>} validateStation
 * @property {TransferValidator} validateTransfer
 * @property {(facts:object)=>Promise<object|null>} labelTransfer
 * @property {(patrol:P)=>string} portrait
 * @property {(raw:string)=>Promise<R|null>} restore
 * @property {()=>boolean} briefingOpen
 * @property {()=>number} briefingVisit
 * @property {(patrol:R|Loaded,station:unknown)=>Promise<void>} start
 * @property {()=>void} openBriefing
 * @property {(text:string)=>void} toast
 * @property {()=>{seed:string,captain:string,defaultCaptain:string}} typedSetup
 * @property {(setup:Setup)=>void} restoreSetup
 * @property {(patrol:R)=>void} keepSaved
 * @property {()=>HTMLInputElement} transferInput
 */

/** @param {string} mode @param {object} facts */
const present=(mode,facts)=>renderMath({operation:'transferPresentation',mode,...facts});

/** @type {{key:string,prefix:string}} */
const tokenCatalog=present('importToken',{});
const transferTokenKey=tokenCatalog.key;

/** @param {PortablePatrol|Backup} data @returns {data is Backup} */
const isBackup=data=>'slots' in data;
/** @param {string} event @param {number} id @param {string} text @returns {string} */
const message=(event,id=0,text='')=>present('message',{event,id,text});

/**
 * @template {SavesPatrol} P
 * @template {Restored} R
 * @param {SavesPage<P,R>} page
 */
export function pageSaves(page) {
  const {ports}=page;
  let slotsRequest=0,installingBackup=false;
  /** @param {PortablePatrol['patrol']} patrol @param {number|null} time */
  async function patrolLabels(patrol,time=null) {
    const labels=await page.labelTransfer({mission:patrol.mission,captain:patrolCaptain(patrol),seed:patrol.patrol.seed,time});
    if(!labels)throw new Error('No mission '+patrol.mission);
    return labels;
  }
  async function refreshSlots(text='') {
    const request=++slotsRequest;
    /** @type {SlotRow[]} */
    let entries=[];
    try { entries=present('slots',{stored:await listSlots()}); }
    catch { text=message('unavailable',0,text); }
    if(request===slotsRequest)ports.showSlots.send({entries,message:text,canSave:canSave(page.briefingPatrol())});
  }
  /** @param {{status:string}|null} patrol */
  const canSave=patrol=>present('active',{status:patrol?.status??null});
  /** @param {number} expected @param {number} actual */
  const currentView=(expected,actual)=>present('sameVisit',{open:page.briefingOpen(),expected,actual});
  /** @param {number} visit */
  const currentVisit=visit=>currentView(visit,page.briefingVisit());
  /** @param {number} request */
  const currentRequest=request=>currentView(request,transferRequest);
  /** @param {unknown} error */
  const errorText=error=>error instanceof Error ? error.message : String(error);
  ports.saveSlot.subscribe(async ({id,revision})=>{
    const visit=page.briefingVisit();
    await page.settlePhotos();
    if(!currentVisit(visit))return;
    const current=page.briefingPatrol();
    if(!current||!canSave(current))return refreshSlots(message('startToSave'));
    let image='';
    try { image=page.portrait(current); } catch { /* A camera failure leaves the save usable. */ }
    try {
      const patrol=patrolSnapshot(current),station=current===page.live()?page.station():null;
      const {slot}=await patrolLabels(patrol,patrol.time);
      if(!currentVisit(visit))return;
      if(slot===null)throw new Error(message('unlabeledSlot'));
      await writeSlot(id,revision,patrol,image,slot,station);
      await refreshSlots(message('saved',id));
    } catch(error) {
      if(currentVisit(visit))await refreshSlots(error instanceof Error && error.message || message('writeFailed'));
    }
  });
  ports.readSlot.subscribe(async ({id,revision})=>{
    const visit=page.briefingVisit();
    try {
      const loaded=await readSlotEntry(id,revision);
      if(currentVisit(visit)){await page.start(loaded.patrol,loaded.station);page.toast(message('loaded',id));}
    } catch(error) { await refreshSlots(error instanceof Error && error.message || message('readFailed')); }
  });
  /** @param {SavesPatrol} patrol */
  function patrolSnapshot(patrol) {
    const photoArchive=present('archive',{count:patrol.photoArchive?.length??0}) ? patrol.photoArchive : page.library();
    // The final step can land while we await a label or read other slots.
    // The worker mirror updates arrays such as the wake in place. Copy
    // them with their clock before yielding, just as we do for the station.
    return structuredClone({...patrol,captain:patrolCaptain(patrol),photoArchive});
  }
  async function portableCurrent() {
    const current=page.briefingPatrol();
    if(!current)return null;
    const patrol=patrolSnapshot(current),station=page.started()?page.station():null;
    const {mission:label}=await patrolLabels(patrol);
    return {patrol,station,image:'',label};
  }

  /** @type {Reading} */
  let panel=present('initial',{});
  /** @param {string} event @param {string} text */
  function sendPanel(event,text='') {
    panel=present('panel',{event,text,before:panel});
    ports.transferReading.send(panel);
  }
  /** @param {string} text */
  function showTransferNotice(text) { sendPanel('notice',text); }
  /** @type {{command:TransferCommand,data:PortablePatrol|Backup,format:'patrol'|'state'} | null} */
  let pendingTransfer=null;
  let transferRequest=0;
  ports.transferOrder.subscribe(kind=>{
    if(kind==='cancel'){cancelTransfer();showTransferNotice(message('canceled'));}
    else if(kind==='apply')applyTransfer();
  });
  function cancelTransfer() { pendingTransfer=null;sendPanel('dismiss'); }

  /** @param {File} file @param {TransferCommand} command @param {'patrol'|'state'} format @param {number} request */
  async function importSelection(file,command,format,request) {
    const data=await decodeFile(await file.text(),format,page.restore,page.validateStation,page.validateTransfer);
    if(!currentRequest(request))return;
    const backup=isBackup(data);
    const description=backup?'':(await patrolLabels(data.patrol)).patrol;
    if(!currentRequest(request))return;
    const first=present('firstImport',{action:command.action,revision:command.revision??'',backup});
    if(first&&!backup){
      await writeSlot(command.id,'',data.patrol,data.image,data.label,data.station);
      await refreshSlots();
      if(currentRequest(request))showTransferNotice(message('importedPatrol',command.id,description));
      return;
    }
    pendingTransfer={command,data,format};
    const question=present('question',{action:command.action,id:command.id??0,text:description});
    sendPanel('ask',question);
    // Cancel takes focus once the view has drawn the question, at the next frame.
    requestAnimationFrame(() => document.getElementById('cancel-transfer')?.focus());
  }
  async function applyTransfer() {
    if (!pendingTransfer) return;
    const {command,data,format}=pendingTransfer;
    cancelTransfer();
    try {
      if(format==='state'){
        await page.settlePhotos();
        installingBackup=true;
        const token=tokenCatalog.prefix+crypto.randomUUID();
        sessionStorage.setItem(transferTokenKey,token);
        await installBackup(localStorage,/** @type {Backup} */ (data),token);
        location.reload();return;
      }
      const slot=/** @type {PortablePatrol} */ (data);
      await writeSlot(command.id,command.revision,slot.patrol,slot.image,slot.label,slot.station);
      await refreshSlots();
      showTransferNotice(message('importedSlot',command.id));
    } catch(error) {
      if(installingBackup)try { sessionStorage.removeItem(transferTokenKey); } catch { /* Storage may be unavailable. */ }
      installingBackup=false;showTransferNotice(errorText(error));
    }
  }
  ports.transferFile.subscribe(async command=>{
    const request=++transferRequest;
    cancelTransfer();showTransferNotice('');
    try {
      /** @type {Action} */
      const choice=present('action',{action:command.action});
      if(choice.kind==='import'){
        const input=page.transferInput();
        input.value='';input.accept=choice.accept;
        input.onchange=async()=>{
          const file=input.files?.[0];
          if(!file)return;
          try { await importSelection(file,command,choice.format,request); }
          catch(error){if(currentRequest(request))showTransferNotice(errorText(error));}
        };
        input.click();return;
      }
      const visit=page.briefingVisit();
      const currentTransfer=()=>request===transferRequest&&currentVisit(visit);
      await page.settlePhotos();
      if(!currentTransfer())return;
      if(choice.format==='state'){
        const current=await portableCurrent(),setup={...command.setup, ...page.typedSetup()};
        const name=current?patrolCaptain(current.patrol):captainName(setup.captain)||setup.defaultCaptain;
        const slots=await Promise.all((await allSlotEntries()).map(unpackSlot)),storage=readStorage(localStorage);
        if(!currentTransfer())return;
        downloadJson(transferFilename(name),stateDocument({slots,localStorage:storage,current,started:page.started(),setup}));
      } else {
        const entry=choice.format==='slot'?await readSlotEntry(command.id,command.revision):await portableCurrent();
        if(!entry||!canSave(entry.patrol))throw new Error(message('exportRejected'));
        const {patrol,image,label,station}=entry;
        const mission=choice.format==='slot'?(await patrolLabels(patrol)).mission:label;
        if(!currentTransfer())return;
        downloadJson(transferFilename(patrolCaptain(patrol),mission),saveDocument({patrol,image,label,station}));
      }
      showTransferNotice(message('exported'));
    } catch(error) {
      if(currentRequest(request))showTransferNotice(errorText(error));
    }
  });
  async function resumeImportedBackup() {
    /** @type {string|null} */
    let token;
    try { token=present('readToken',{value:sessionStorage.getItem(transferTokenKey)??null}); } catch { return; }
    if(token===null)return;
    try {
      const backup=await importedSession(token);
      if(!backup){sessionStorage.removeItem(transferTokenKey);return;}
      const {setup,current,started}=backup;
      if(current){
        // Restore the cloned patrol again so the worker adopts this object.
        const patrol=await page.restore(JSON.stringify(current.patrol));
        if(!patrol)throw new Error(message('restoreRejected'));
        if(started)await page.start(patrol,current.station);
        else page.keepSaved(patrol);
        page.openBriefing();
      }
      page.restoreSetup(setup);
      showTransferNotice(message('restored'));
      await importedSession(token,true);sessionStorage.removeItem(transferTokenKey);
    } catch(error) { showTransferNotice(message('restoreFailed',0,errorText(error))); }
  }
  return {
    refreshSlots,resumeImportedBackup,showTransferNotice,
    installing:()=>installingBackup,
    briefingClosed(){transferRequest++;cancelTransfer();showTransferNotice('');},
  };
}
