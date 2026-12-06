import {call,createGame,restore} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {seeded} from './sim-harness.mjs';
import {rememberReadings} from '../src/worker-readings.js';
import {serviceEntries,saveServiceRecord} from '../src/service-record.js';
import * as persistence from '../src/persistence.js';
import {refreshReport} from './report-reading-fixture.mjs';

const storage=(failWrite=()=>false)=>{
 const values=new Map([['quiet-depths-v1','existing patrol'],['quiet-depths-photos-v1','existing library']]);
 return{
  values,
  getItem:key=>values.get(key)??null,
  setItem(key,value){
   if(failWrite(key))throw new DOMException('Storage quota exceeded','QuotaExceededError');
   values.set(key,value);
  },
  removeItem:key=>values.delete(key)
 };
};
test('opening, hiding or closing the briefing cannot replace an existing saved patrol or library',()=>{
 assert.equal(typeof persistence.persistPatrol,'function');const store=storage(),before=[...store.values];
 for(const status of ['patrol','lost','won']){const s=createGame();s.status=status;assert.equal(persistence.persistPatrol(store,s,false),false);assert.deepEqual([...store.values],before);}
});
test('only an active saved or current patrol can be resumed',()=>{
 const saved=createGame('recon',17),current=createGame('survey',42);
 assert.equal(persistence.resumablePatrol(saved,current),saved);
 assert.equal(persistence.resumablePatrol(null,current),current);
 for(const status of ['lost','won','compromised','expired']){
  assert.equal(persistence.resumablePatrol({...saved,status},current),current);
  assert.equal(persistence.resumablePatrol({...saved,status},{...current,status}),null);
 }
 assert.equal(persistence.resumablePatrol(null,null),null);
});
test('an explicitly started patrol persists once, stores images separately and keeps evidence after its end',()=>{
 assert.equal(typeof persistence.persistPatrol,'function');const store=storage(),s=createGame();s.time=37;s.photoArchive=[{id:1,source:'scope',takenAt:12,image:'data:image/jpeg;base64,QUJD',caption:'Evidence'}];
 assert.deepEqual(persistence.persistPatrol(store,s,true),{photosSaved:true,recordSaved:true});const game=restore(store.values.get('quiet-depths-v1'));assert.ok(game);assert.equal(game.time,37);assert.deepEqual(game.photoArchive,[]);assert.deepEqual(JSON.parse(store.values.get('quiet-depths-photos-v1')),s.photoArchive);
 s.status='lost';assert.deepEqual(persistence.persistPatrol(store,s,true),{photosSaved:true,recordSaved:true});assert.equal(store.values.has('quiet-depths-v1'),false);assert.equal(JSON.parse(store.values.get('quiet-depths-photos-v1')).length,1);
});

test('photo or service-record quota errors do not block saving or retiring the patrol',()=>{
 const game=createGame();game.time=92;game.patrolId='a'.repeat(32);
 Object.assign(game.ships[0],{military:true,playerDamaged:true,hull:0});
 for(const failedKey of ['quiet-depths-photos-v1','quiet-depths-service-record-v1:'+game.patrolId]){
  const store=storage(key=>key===failedKey);
  const expected={photosSaved:failedKey!=='quiet-depths-photos-v1',recordSaved:!failedKey.includes('service-record')};
  assert.deepEqual(persistence.persistPatrol(store,game,true),{...expected,recordSaved:true});
  assert.equal(restore(store.getItem('quiet-depths-v1')).time,92);
  assert.equal(store.getItem('quiet-depths-photos-v1'),expected.photosSaved?'[]':'existing library');
  assert.equal(store.getItem('quiet-depths-service-record-v1:'+game.patrolId),null);
  assert.deepEqual(persistence.persistPatrol(store,refreshReport({...game,status:'lost'}),true),expected);
  assert.equal(store.getItem('quiet-depths-service-record-v1:'+game.patrolId),expected.recordSaved?'{"ships":1,"submarines":0}':null);
  assert.equal(store.getItem('quiet-depths-v1'),null);
 }
});

test('a failed patrol save leaves the previous patrol and archive recoverable',()=>{
 const store=storage(key=>key==='quiet-depths-v1'),before=[...store.values];
 assert.throws(()=>persistence.persistPatrol(store,createGame(),true),{name:'QuotaExceededError'});
 assert.deepEqual([...store.values],before);
});

// Continuing a patrol is the current patrol view's order (tests/current-patrol.test.mjs).
test('only explicit briefing commands begin a patrol',async()=>{
 const {bindBriefingNavigation}=await import('../src/briefing-navigation.js');
 const dialog=new EventTarget(),buttons=new Map(['#start','#close-briefing'].map(id=>[id,new EventTarget()]));
 const actions=[];
 dialog.querySelector=id=>buttons.get(id);
 dialog.close=()=>actions.push('closed');
 bindBriefingNavigation(dialog,()=>actions.push('begin'),()=>actions.push('return'));

 buttons.get('#close-briefing').dispatchEvent(new Event('click'));
 assert.deepEqual(actions.splice(0),['closed','return']);
 const escape=new Event('cancel',{cancelable:true});
 dialog.dispatchEvent(escape);
 assert.ok(escape.defaultPrevented);
 assert.deepEqual(actions.splice(0),['closed','return']);

 buttons.get('#start').dispatchEvent(new Event('click'));
 assert.deepEqual(actions,['begin']);
});

test('each ended patrol counts once for its captain, including losses with no sinkings',async()=>{
 const {readCaptainOutcomes,recordOutcome,humorousName,captainName,transferFilename}=await import('../src/captain.js');
 const values=new Map(),store={get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const patrol={patrol:{seed:42},captain:'Rita Bilge',status:'patrol'};
 for(let i=0;i<11;i++){
  const s={...patrol,patrolId:i.toString(16).padStart(32,'0')};recordOutcome(store,s);
  const won=i<5;s.captain=i===10?'Nell Haddock':i===4?'RITA BILGE':s.captain;
  s.status=won?'won':['lost','expired','compromised','convoy-lost'][i%4];recordOutcome(store,s);
  recordOutcome(store,s);recordOutcome(store,{...s,status:won?'lost':'won'});
 }
 const outcomes=readCaptainOutcomes(store),{fleet,captains}=call('captainService.records',outcomes);assert.deepEqual(fleet,{completed:11,succeeded:5,partial:0,failed:6});
 assert.deepEqual(new Map(captains).get('rita bilge'),{completed:10,succeeded:5,partial:0,failed:5});
 assert.deepEqual(call('captainService.describe','Rita Bilge',outcomes).roster,['Rita Bilge','Nell Haddock']);
 const labels=[0,4,5,9,10].map(n=>call('captainService.caption','Rita',Array(n).fill({captain:'RITA',won:true,partial:false})));
 assert.deepEqual(labels,['Captain Rita','Captain Rita','Captain Rita · ★ 1 service star','Captain Rita · ★ 1 service star','Captain Rita · ★ 2 service stars']);
 assert.equal(captainName('  Captain   Captain Rita   Bilge  '),'Rita Bilge');
 assert.equal(transferFilename('Nell / Hāddock','What the sea remembers'),'Captain_Nell_Hāddock-What_the_sea_remembers.qdsave.json');
 assert.equal(transferFilename('Nell Haddock'),'Captain_Nell_Haddock.qdstate.json');
 assert.ok(new Set(Array.from({length:64},(_,i)=>humorousName(i))).size>=32);
});

test('plain JSON transfers preserve the seeded simulation and reject invalid backups before applying anything',async()=>{
 const {saveDocument,stateDocument,decodeFile}=await import('../src/patrol-transfer.js');
 const {step,save}=await import('./elm-sim.mjs');
 const s=createGame('survey',1729);s.captain='Rita Bilge';s.patrolId='a'.repeat(32);step(s,7.25);
 const entry={patrol:s,label:'Survey',image:'',station:null},decode=(file,type)=>decodeFile(JSON.stringify(file),type,async raw=>restore(raw),
  ()=>assert.fail('unexpected station'),(stage,value)=>call('transferSave.problem',stage,value));
 const imported=(await decode(saveDocument(entry),'patrol')).patrol;
 // Compared parsed: a restored patrol lists its fields in the Elm encoder's
 // order, a created one with the page's fields last, and JSON already keeps
 // no distinction a parse would lose.
 step(s,11);step(imported,11);assert.deepStrictEqual(JSON.parse(save(imported)),JSON.parse(save(s)));
 const slot={...entry,id:2},setup={mission:'survey',seed:'0',captain:'Rita Bilge',defaultCaptain:'Nell Haddock',conditions:{weather:'rain',timeOfDay:'dusk',changing:true}};
 const file=stateDocument({current:entry,started:true,slots:[slot],setup,localStorage:{'quiet-depths-v1':{...s}}});
 assert.deepEqual((await decode(file,'state')).setup,setup);
 const oldPhoto={source:'drone',takenAt:3,image:'data:image/webp;base64,A+/='};
 const storageWithPhotos=photos=>({...file,localStorage:{...file.localStorage,'quiet-depths-photos-v1':photos}});
 assert.deepEqual((await decode(storageWithPhotos([oldPhoto]),'state')).localStorage['quiet-depths-photos-v1'],[oldPhoto]);
 for(const photos of [null,Array(25).fill(oldPhoto),[{...oldPhoto,image:'data:image/png;base64,'}],[{...oldPhoto,source:'unknown'}]]){
  await assert.rejects(()=>decode(storageWithPhotos(photos),'state'),/Invalid photo archive/);
 }
 const storageWithShortcuts=shortcuts=>({...file,localStorage:{...file.localStorage,'quiet-depths-shortcuts-v1':shortcuts}});
 const shortcutSetup={KeyF:'ArrowUp',rovFaster:'KeyI'};
 assert.deepEqual((await decode(storageWithShortcuts(shortcutSetup),'state')).localStorage['quiet-depths-shortcuts-v1'],shortcutSetup);
 for(const shortcuts of [[],{unknown:'KeyO'},{KeyF:'F5'},{KeyF:'Numpad٠'}]){
  await assert.rejects(()=>decode(storageWithShortcuts(shortcuts),'state'),/Invalid shortcuts/);
 }
 const outcomeKey='quiet-depths-patrol-outcome-v1:'+'a'.repeat(32);
 const settings={
  [outcomeKey]:{captain:'Nell Haddock',won:false,partial:true},
  'quiet-depths-service-record-v1:legacy':{ships:Number.MAX_SAFE_INTEGER,submarines:2},
  'quiet-depths-captain-v1':'',
  'quiet-depths-invert-rov-pitch':false,
  'quiet-depths-difficulty-v1':{detection:1.8,showSuspicion:false,toString:'a future setting'},
  'quiet-depths-radio-history-v1':[1,8],
  'quiet-depths-future-data':{keep:true},
 };
 assert.deepEqual((await decode({...file,localStorage:settings},'state')).localStorage,settings);
 for(const [key,value,message] of [
  [outcomeKey,{captain:'Nell Haddock',won:true,partial:true},'captain record'],
  [outcomeKey,{captain:'Nell Haddock',won:false,partial:null},'captain record'],
  [outcomeKey.toUpperCase(),{captain:'Nell Haddock',won:false},'storage key'],
  ['quiet-depths-patrol-outcome-v1:'+'A'.repeat(32),{captain:'Nell Haddock',won:false},'captain record'],
  ['quiet-depths-service-record-v1:legacy',{ships:Number.MAX_SAFE_INTEGER+1,submarines:2},'service record'],
  ['quiet-depths-captain-v1',' Captain Nell Haddock ','captain name'],
  ['quiet-depths-invert-rov-pitch','false','ROV settings'],
  ['quiet-depths-difficulty-v1',{detection:1.80001},'difficulty settings'],
  ['quiet-depths-radio-history-v1',[1,4,8],'radio history'],
 ]){
  await assert.rejects(()=>decode({...file,localStorage:{[key]:value}},'state'),new RegExp('Invalid '+message));
 }
 for(const patch of [{timeOfDay:['dusk']},{weather:['rain']}]){
  await assert.rejects(()=>decode({...file,setup:{...setup,conditions:{...setup.conditions,...patch}}},'state'),/Invalid mission setup/);
 }
 for(const patch of [{version:2},{format:'Quiet Depths patrol'},{slots:[slot,slot]},{slots:[{...slot,id:7}]},{started:true,current:null},{localStorage:{unrelated:true}},{localStorage:{'quiet-depths-v1':{version:1}}},{slots:[{...slot,image:'https://example.invalid/image'}]}]){
  await assert.rejects(()=>decode({...file,...patch},'state'));
 }
});

test('sonar paper transfer preserves historical rows, the browsed position and a partially written row',async()=>{
 const {ImagerPaper}=await import('../src/sonar-imager.js');
 const plates={},s=createGame('recon',31);s.speed=-3;s.ships=[];
 for(const mode of ['scribbler','painter']){
  const paper=new ImagerPaper(mode,'survey',plates);
  for(let t=0;t<201;t++){s.time=t*.23;paper.advance(s,.23,1);}
  paper.scrollRows(17.5);
  const copy=ImagerPaper.fromSnapshot(JSON.parse(JSON.stringify(paper.snapshot())),plates);
  assert.deepEqual(copy.snapshot(),paper.snapshot());
  s.time+=.14;paper.advance(s,.14,1);copy.advance(s,.14,1);assert.deepEqual(copy.snapshot(),paper.snapshot());
  assert.throws(()=>ImagerPaper.fromSnapshot({...paper.snapshot(),x:-1},plates));
 }
});

const auto='quiet-depths-v1',photos='quiet-depths-photos-v1',service='quiet-depths-service-record-v1:';
const allStatuses=['patrol','won','lost','withdrew','partial','expired','compromised','convoy-lost','withdrawn'];
const records=[null,'malformed','{}','null','{"ships":1,"submarines":0,"extra":true}','{"ships":-1,"submarines":2}','{"ships":-0,"submarines":0}','{"ships":9007199254740991,"submarines":2}','{"ships":9007199254740992,"submarines":2}','{"ships":5.5,"submarines":1}','{"ships":"1","submarines":0}'];
function storageWith(start,failure,readFailure){
 const entries=new Map(start),ops=[];
 const storage={
  get length(){return entries.size;},
  key:i=>[...entries.keys()][i]??null,
  getItem:key=>{ops.push(['read',key]);if(key===readFailure)throw new Error('read denied');return entries.get(key)??null;},
  setItem:(key,value)=>{ops.push(['write',key,value]);if(key===failure)throw new Error('quota reached');entries.set(key,value);},
  removeItem:key=>{ops.push(['remove',key]);if(key===failure)throw new Error('storage disabled');entries.delete(key);},
 };
 return {ops,entries,storage};
}

test('retiring a surface rescue records only civilians aboard and counts a patrol once',()=>{
 const old=service+'a'.repeat(32),id='b'.repeat(32),key=service+id;
 const {storage,entries}=storageWith([[old,'{"ships":1,"submarines":0}']]);
 const patrol=createGame('surface-rescue',1972);
 Object.assign(patrol,{patrolId:id,ships:[]});
 Object.assign(patrol.operation,{rescued:2,boarding:10,launchPassengers:1});
 persistence.persistPatrol(storage,refreshReport(patrol),true);
 assert.equal(entries.has(key),false,'active patrols do not write service achievements');
 patrol.status='partial';
 persistence.persistPatrol(storage,refreshReport(patrol),true);
 assert.deepEqual(JSON.parse(entries.get(key)),{ships:0,submarines:0,civiliansRescued:2});
 patrol.operation.rescued=3;
 for(let i=0;i<2;i++)persistence.persistPatrol(storage,refreshReport(patrol),true);
 patrol.operation.rescued=2;
 persistence.persistPatrol(storage,refreshReport(patrol),true);
 const divers=createGame('undersea-rescue',1972);
 Object.assign(divers,{patrolId:'c'.repeat(32),status:'won',ships:[]});
 divers.operation.rescued=7;
 persistence.persistPatrol(storage,refreshReport(divers),true);
 assert.deepEqual(call('serviceRecords.totals',serviceEntries(storage)),{ships:1,submarines:0,doubleHunts:0,civiliansRescued:3});
});

function storageTrace(api,readings){
 const random=seeded(527);
 const choose=values=>values[Math.floor(random()*values.length)];
 return Array.from({length:2400},(_,i)=>{
  const first=choose([null,undefined,...allStatuses.map(status=>({status}))]),second=choose([null,undefined,...allStatuses.map(status=>({status}))]);
  const chosen=api.resumablePatrol(first,second);
  const source=chosen===null?'none':chosen===first?'saved':chosen===second?'current':'unknown';
  const id=i.toString(16).padStart(32,'0');
  const patrolId=choose([undefined,'',id,id,id,id]);
  const state={patrolId,status:choose(allStatuses),patrol:{seed:i},ships:[],photoArchive:choose([[],null,[{id:i,image:'data:image/jpeg;base64,QUJD'}]]),captain:choose(['Rita Bilge',' Captain Nell','Émerick',''])};
  const kills={ships:choose([0,0,1,2,13]),submarines:choose([0,0,1,4])};
  api.rememberReadings(state,{...readings,report:{...readings.report,kills}});
  const outcomes='quiet-depths-patrol-outcome-v1:'+id;
  const fail=choose([null,null,auto,photos,service+id,outcomes]);
  const readFail=choose([null,null,service+id,outcomes]);
  const initial=[[auto,'old'],[photos,'[]'],['other','untouched'],[service+'other','{"ships":1,"submarines":0}']];
  const record=choose(records);
  if(record!==null)initial.push([service+id,record]);
  if(i%3===0)initial.push([outcomes,'{"captain":"Nell","won":false}']);
  const {storage,entries,ops}=storageWith(initial,fail,readFail);
  const started=i%7!==0;
  let result,error=null;
  try{
    result=api.persistPatrol(storage,state,started);
    if(i%5===0)api.saveServiceRecord(storage,state);
  }catch(problem){error=problem.message;}
  return {source,result,error,ops,entries:[...entries],notes:api.serviceEntries(storage)};
 });
}

test('autosave and service record writes preserve choice, failure and recovery behavior',()=>{
 const trace=storageTrace({...persistence,rememberReadings,serviceEntries,saveServiceRecord},call('sim.readings', createGame()));
 assert.equal(trace.length,2400);
 assert.equal(createHash('sha256').update(JSON.stringify(trace)).digest('hex'),'882d6848a8c77909d4c48251c8da43cbf1dcfbca9f6dc3f8559797d4d20e6fd2');
});

const statuses=['patrol','won','partial','lost','withdrawn','expired','compromised','convoy-lost'];
const special=[0,-0,1.5,-1.5,4294967295,4294967296,-4294967295,1e15,Number.MAX_SAFE_INTEGER,NaN,Infinity,-Infinity];
function captainTrace(api, random) {
 const choose=values=>values[Math.floor(random()*values.length)];
 const words=['A','Nell','Hāddock','Marré','कैप्टन','Петров','英','𝄞','🐋','🌧️','a\u0301','\uD800','\uDC01','\u200b','Captain','a_B','a.B','7','Captain6','Captainé','CAPTAİN','captAIN',''];
 const separators=[' ','\n','\u0000\u007f','\u00A0\uFEFF','\u202f\u2003','\t\v','-','.','\u2028','\u0085','/','!',''];
 const prefixes=['Captain','Captain. Captain\t','captain..CAPTAIN.','CAPTAINÉ','Captain_','Captain__','CAPTain🦀','', 'Captain'];
 const suffix=['','   ','\r\n','...','\u0000','\u0085','\uFEFF','🐚'];
 return Array.from({length:4800},(_,i)=>{
  const count=1+i%26;
  const parts=Array.from({length:count},()=>choose(words)+choose(separators));
  const asName=choose(prefixes)+parts.join('')+choose(suffix);
  const mixed=choose([null,undefined,34,{},false,asName,asName,asName,asName]);
  const seed=i%5===0?choose(special):Math.floor((random()-.5)*5e10)+random();
  const mission=i%2?'recon':choose(words)+i.toString(21)+choose(words);
  const state={captain:mixed,patrol:{seed},mission,status:choose(statuses),patrolId:i%7===0?undefined:i.toString(16).padStart(32,'0')};
  const outcome={captain:choose([mixed,'Nell','Barnaby','CAPTAIN Nell','Émerick','']),won:choose([true,false,null,undefined,1,'yes']),partial:choose([true,false,null,undefined,'yes',0])};
  const entries=new Map([[api.outcomePrefix+'seed',JSON.stringify(outcome)],[api.captainPreference,'saved']]);
  const log=[];
  const storage={
   get length(){return entries.size;},
   key:index=>[...entries.keys()][index]??null,
   getItem:key=>{log.push(['read',key]);return entries.get(key)??null;},
   setItem:(key,value)=>{log.push(['write',key,value]);entries.set(key,value);},
  };
  api.recordOutcome(storage,state);
  api.recordOutcome(storage,{...state,status:'won',captain:'late'});
  return {
   keys:[api.captainPreference,api.outcomePrefix],name:api.captainName(mixed),valid:api.validSavedCaptain(mixed),
   suggested:api.humorousName(seed),captain:api.patrolCaptain(state),id:api.legacyPatrolId(state),
   transfer:api.transferFilename(asName,i%3===0?undefined:mission),validOutcome:api.validOutcome(outcome),
   records:api.readCaptainOutcomes(storage),log,
  };
 });
}

test('captain storage preserves name cleanup, legacy IDs, export names and outcomes',async()=>{
 const api=await import('../src/captain.js');
 const trace=captainTrace(api,seeded(912));
 assert.equal(trace.length,4800);
 assert.equal(createHash('sha256').update(JSON.stringify(trace)).digest('hex'),'f2853ba73922798397da63ef547f7ff7fb10293fc6eba9d627fbbb58c9de76a9');
});

async function transferTrace(api, random, checkRules) {
 const pick=values=>values[Math.floor(random()*values.length)];
 const output=[];
 for(let i=0;i<1320;i++){
  const seen=[];
  const state=i%4!==0,started=state&&i%3===0;
  const station={view:'scope',papers:[{mode:'scribbler',profile:'survey'}]};
  const patrol={status:pick(['patrol','patrol','patrol','won','partial','lost']),mission:'recon',patrol:{seed:i},captain:'Nell'};
  const entry=()=>({patrol:{...patrol,status:'patrol'},label:'Patrol '+i,image:'',station:pick([station,null])});
  const setup={mission:'recon',seed:String(i),captain:'Nell',defaultCaptain:'Barnaby',conditions:{timeOfDay:'random',weather:'random',changing:false}};
  const localStorage={'quiet-depths-v1':{...patrol,status:'patrol'},'quiet-depths-captain-v1':'Nell','quiet-depths-unknown-key':true};
  const current=pick([entry(),entry(),null]);
  const slots=[{...entry(),id:1},{...entry(),id:2}];
  let document=state ? api.stateDocument({setup,started,current,slots,localStorage}) : api.saveDocument(entry());
  switch(i%16){
   case 1:document.version=2;break;
   case 2:if(state)document.setup={...setup,defaultCaptain:'Captain Nell'};break;
   case 3:if(state)document.slots=[...slots,{...entry(),id:2}];break;
   case 4:if(state)document.localStorage['quiet-depths-v1']={...patrol,status:'lost'};break;
   case 5:if(state)document.current={...entry(),patrol};break;
   case 6:if(state)document.localStorage['not-owned']=false;break;
   case 7:if(state)document.slots=[{...entry(),id:7}];break;
   case 8:if(state)document.slots=[{...entry(),image:'invalid-image',id:1}];break;
   case 9:document={...document,version:'1'};break;
   case 10:if(!state)document.patrol=patrol;break;
   case 11:if(state)document.localStorage['quiet-depths-captain-v1']='Captain Nell';break;
   case 12:if(state){document.started=true;document.current=null;}break;
  }
  const validate=async(stage,value)=>{
   seen.push(['validate',stage,value?.id??null]);
   return checkRules(stage,value);
  };
  const restore=async json=>{
   const value=JSON.parse(json);seen.push(['restore',value?.status??null]);
   return i%19===0?null:value;
  };
  const checkStation=async value=>{seen.push(['station',value?.view??null]);if(i%23===0)throw new Error('station refused');};
  let decoded=null,error=null;
  try { decoded=await api.decodeFile(JSON.stringify(document),state?'state':'patrol',restore,checkStation,validate); }
  catch(problem){ error=problem.message; }
  const columns=pick([[{mode:'scribbler',profile:'survey'}],[{mode:'scribbler',profile:'survey'},{mode:'scribbler',profile:'survey'}],
   [{mode:'scribbler',profile:'detail'},{mode:'painter',profile:'detail'}],[null],[42],[[]],[{},{}],[{profile:'detail'}]]);
  let sheet,errorReading=null;
  try {
   sheet=await api.checkStation({papers:columns},item=>seen.push(['paper',item]),()=>i%17===0?'sonar profile':null);
  }catch(problem){errorReading=problem.message;}
  const entries=new Map([['unowned','42'],['quiet-depths-a','null'],['quiet-depths-b','{"k":1}'],['quiet-depths-c',i%27===0?'broken':'true']]);
  const storage={
   get length(){return entries.size;},key:index=>{seen.push(['key',index]);return [...entries.keys()][index]??null;},
   getItem:key=>{seen.push(['read',key]);return entries.get(key)??null;},
   setItem:(key,value)=>{seen.push(['set',key]);entries.set(key,value);},
   removeItem:key=>{seen.push(['remove',key]);entries.delete(key);},
  };
  let localSnapshot,storageProblem=null;
  try{
   localSnapshot=api.readStorage(storage);
   api.replaceStorage(storage,i%5===0?{'not-owned':1}:{'quiet-depths-d':{field:i}});
  }catch(problem){storageProblem=problem.message;}
  output.push({shape:[api.slotCount,api.transferVersion],document,decoded,error,sheet,errorReading,localSnapshot,storageProblem,final:[...entries],seen});
 }
 const proto=Object.fromEntries([['__proto__',{survives:true}],['patrol',{status:'patrol'}]]);
 const doc=api.saveDocument(proto);
 output.push({proto:Object.hasOwn(doc,'__proto__'),inherited:doc.survives,record:doc.__proto__});
 return output;
}

test('versioned transfer workflows preserve boundary errors and effect ordering',async()=>{
 const api=await import('../src/patrol-transfer.js');
 const trace=await transferTrace(api,seeded(350),(stage,value)=>call('transferSave.problem',stage,value));
 assert.equal(trace.length,1321);
 assert.equal(createHash('sha256').update(JSON.stringify(trace)).digest('hex'),'dfca550ba43865361e28489587d5ec84a414199e6e8c974db8a40c1a5016621b');
});
