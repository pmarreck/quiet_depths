// IndexedDB clones data across a reload. A restored object must pass through
// the worker again before the page uses its identity-bound rules and orders.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {seeded} from './sim-harness.mjs';
import {pageSaves} from '../src/page-saves.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {droneDeployReason, readingsOf} from '../src/worker-readings.js';
import {createGame} from './elm-sim.mjs';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

function storedSession(t, backup, globals = {}) {
  const token = 'import:regression', entries = new Map([[token, backup]]), session = new Map([['quiet-depths-import-tab-v1', token]]);
  const db = {close() {}, transaction() {
    const tx = {objectStore: () => ({get: id => request(() => structuredClone(entries.get(id))),
      getAll: () => request(() => structuredClone([...entries.values()].filter(v => Number.isInteger(v.id)))),
      put: entry => entries.set(entry.id, structuredClone(entry)),
      delete: id => request(() => { entries.delete(id); })})};
    function request(value) {
      const req = {};
      queueMicrotask(() => { req.result = value(); req.onsuccess(); queueMicrotask(() => tx.oncomplete()); });
      return req;
    }
    return tx;
  }};
  const replacements = {...globals, IDBKeyRange: {bound: (first, last) => [first, last]}, indexedDB: {open() {
    const req = {};
    queueMicrotask(() => { req.result = db; req.onsuccess(); });
    return req;
  }}, sessionStorage: {getItem: k => session.get(k) ?? null, removeItem: k => session.delete(k)}};
  for (const [key, value] of Object.entries(replacements)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]);
  }
  return {entries, session, token};
}
function page(restore) {
  const called = [], notices = [], subscribe = {subscribe() {}};
  const view = {restore, settlePhotos: async () => {}, ports: {saveSlot: subscribe, readSlot: subscribe, transferFile: subscribe, transferOrder: subscribe,
    transferReading: {send: v => notices.push(v.notice)}},
  start: (world, station) => { assert.ok(readingsOf(world)); called.push(['start', world, station]); },
  keepSaved: world => { assert.ok(readingsOf(world)); called.push(['saved', world]); },
  openBriefing: () => called.push(['briefing']), restoreSetup: setup => called.push(['setup', setup])};
  return {view, called, notices};
}
const backup = started => ({setup: {seed: '7'}, started,
  current: {patrol: createGame('recon', 7), station: {view: 'sonar'}}});

// Opening the briefing cancels future frames. The last frame's reply can
// still arrive while Elm is preparing the label for a save.
for (const action of ['export-state', 'export-current', 'save-slot']) {
  test(action + ' captures a single patrol tick while a step is in flight', async t => {
    let download, save, transfer;
    const stored = storedSession(t, backup(true), {
      localStorage: {length: 0},
      document: {body: {appendChild() {}}, createElement: () => ({click() {}, remove() {}})},
      window: {setTimeout() {}},
    });
    t.mock.method(URL, 'createObjectURL', blob => { download = blob; return 'blob:patrol'; });
    const wire = transport({shipped: true, hold: true});
    const release = async job => { await wire.release(); return job; };
    const sim = await release(elmSimulation(wire, strict));
    const live = await release(sim.create('recon', 424242, {timeOfDay: 'dusk', weather: 'rain', changing: false}));
    live.captain = 'Ahab';
    const before = JSON.parse(JSON.stringify(live));
    const pending = sim.step(live, .1, {timeRate: 1, observation: 'chart'});
    const {view, notices} = page();
    view.ports.saveSlot = {subscribe: f => { save = f; }};
    view.ports.transferFile = {subscribe: f => { transfer = f; }};
    view.ports.showSlots = {send() {}};
    pageSaves({...view, briefingOpen: () => true, briefingVisit: () => 1, briefingPatrol: () => live,
      live: () => live, started: () => true, station: () => ({time: live.time}), portrait: () => '',
      library: () => [], typedSetup: () => ({captain: 'Ahab'}),
      labelTransfer: async ({time}) => {
        await release(pending);
        return {mission: 'Recon', slot: 'Recon at ' + time};
      }});
    let patrol, station;
    if (action === 'save-slot') {
      await save({id: 1, revision: ''});
      const entry = stored.entries.get(1);
      assert.equal(entry.label, 'Recon at 0');
      patrol = JSON.parse(entry.snapshot);
      station = entry.station;
    } else {
      await transfer({action, setup: {mission: 'recon'}});
      assert.equal(notices.at(-1), 'JSON file ready to save.');
      const file = JSON.parse(await download.text());
      ({patrol, station} = action === 'export-state' ? file.current : file);
    }
    assert.equal(live.time, .1);
    assert.equal(live.wake.at(-1).time, .1);
    assert.ok(await release(sim.restore(JSON.stringify(patrol))), 'worker can resume the exported patrol');
    assert.equal(station.time, before.time);
    assert.deepEqual(patrol, before);
  });
}

for (const [how, via] of SOURCES) for (const started of [false, true])
  test('an imported ' + (started ? 'live' : 'saved') + ' session regains worker readings, ' + how, async t => {
    const data = backup(started), stored = storedSession(t, data), sim = await elmSimulation(transport(via), strict);
    const p = page(raw => sim.restore(raw));
    await pageSaves(p.view).resumeImportedBackup();
    const [kind, world, station] = p.called[0] ?? [];
    assert.equal(kind, started ? 'start' : 'saved');
    assert.notEqual(world, data.current.patrol);
    assert.equal(droneDeployReason(world), 'Slow to 3 knots or less before launching.');
    if (started) assert.deepEqual(station, data.current.station);
    await sim.step(world, .25, {});
    assert.equal(world.time, .25, 'the adapter adopted the reopened object');
    assert.deepEqual(p.called.map(v => v[0]), [started ? 'start' : 'saved', 'briefing', 'setup']);
    assert.ok(p.notices.includes('Game backup restored.'));
    assert.equal(stored.entries.has(stored.token), false);
    assert.equal(stored.session.size, 0);
  });

test('a refused imported patrol is retained for recovery and never handed to the page', async t => {
  const stored = storedSession(t, backup(true)), p = page(async () => null);
  await pageSaves(p.view).resumeImportedBackup();
  assert.deepEqual(p.called, []);
  assert.match(p.notices.at(-1), /Could not reopen the imported session/);
  assert.equal(stored.entries.has(stored.token), true);
  assert.equal(stored.session.size, 1);
});

test('an old import error cannot overwrite the next briefing', async () => {
  const p = page(async () => assert.fail('A malformed JSON file should not be restored'));
  const input = {files: [], click() {}};
  let chooseFile;
  Object.assign(p.view, {transferInput: () => input, briefingOpen: () => true});
  p.view.ports.transferFile.subscribe = handler => { chooseFile = handler; };
  const saves = pageSaves(p.view);
  const command = {action: 'import-state'};
  await chooseFile(command);
  let read;
  input.files = [{text: () => new Promise(resolve => { read = resolve; })}];
  const oldImport = input.onchange();
  saves.briefingClosed();
  saves.showTransferNotice('Current briefing message.');
  read('malformed JSON');
  await oldImport;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.notices.at(-1), 'Current briefing message.');
  await chooseFile(command);
  input.files = [{text: async () => 'malformed JSON'}];
  await input.onchange();
  assert.match(p.notices.at(-1), /JSON/);
});

async function presentationTrace(pageSaves,random){
 const select=values=>values[Math.floor(random()*values.length)];
 const names=['indexedDB','IDBKeyRange','sessionStorage','requestAnimationFrame','document','crypto'];
 const originals=names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]);
 try{
  const answers=[];
  for(let i=0;i<480;i++){
   const trace=[],handlers={};
   const port=name=>({subscribe:listener=>{handlers[name]=listener;}});
   const row={id:i%2===0?1:5,revision:'current',image:'',label:'Stored '+i};
   const current={status:select(['patrol','patrol','lost','partial']),mission:'recon',captain:'Nell',patrol:{seed:i},time:i+.25};
   const setup={mission:'recon',seed:String(i),captain:'Nell',defaultCaptain:'Barnaby',conditions:{weather:'random',timeOfDay:'random',changing:true}};
   const entry={patrol:{...current,status:'patrol'},station:null,image:'',label:'Patrol '+i};
   const backup={setup,started:i%3===0,current:select([entry,null]),slots:[],localStorage:{}};
   const token=i%7===0?'import:fixture':select([null,undefined,'other']);
   const records=new Map([[row.id,row]]);
   if(token==='import:fixture'&&i%11!==0)records.set(token,backup);
   const db={
    close:()=>trace.push(['close']),
    transaction:mode=>{
     trace.push(['transaction',mode]);
     const tx={};
     function request(result){
      const req={result};
      queueMicrotask(()=>{req.onsuccess();if(!tx.aborted)tx.oncomplete();});
      return req;
     }
     Object.assign(tx,{
      abort(){tx.aborted=true;queueMicrotask(()=>tx.onabort());},
      objectStore:()=>({
       get:key=>request(records.get(key)),
       getAll:()=>request([...records.values()].filter(value=>Number.isInteger(value.id))),
       delete:key=>{records.delete(key);return request(undefined);},
       put:record=>{trace.push(['put',record.id,record.label,record.snapshot]);records.set(record.id,record);},
      }),
     });
     return tx;
    },
   };
   let revision=0;
   const globals={
    crypto:{randomUUID:()=>{trace.push(["revision"]);return "revision-"+ ++revision;}},
    indexedDB:{open(){
     const req={result:db};
     queueMicrotask(()=>{if(i%31===0){req.error=new Error('store unavailable');req.onerror();}else req.onsuccess();});
     return req;
    }},
    IDBKeyRange:{bound:(lower,upper)=>[lower,upper]},
    sessionStorage:{getItem:()=>token,removeItem:key=>trace.push(['removed',key])},
    requestAnimationFrame:fn=>{trace.push(['scheduleFocus']);fn();},
    document:{getElementById:id=>({focus:()=>trace.push(['focus',id])})},
   };
   for(const [name,value] of Object.entries(globals))Object.defineProperty(globalThis,name,{configurable:true,value});
   const input={value:'old',files:[],click(){trace.push(['input',input.value,input.accept]);}};
   let opened=true,visit=0;
   const page={
    ports:{showSlots:{send:reading=>trace.push(['slots',reading])},saveSlot:port('save'),readSlot:port('read'),transferFile:port('file'),
     transferOrder:port('order'),transferReading:{send:reading=>trace.push(['panel',reading])}},
    briefingPatrol:()=>i%9===0?null:current,live:()=>current,started:()=>i%2===0,library:()=>[],
    settlePhotos:async()=>{},station:()=>null,validateStation:async()=>{},
    validateTransfer:async()=>null,labelTransfer:async facts=>({patrol:'Captain '+facts.captain+' · Recon',mission:'Recon',slot:'Slot '+facts.seed}),
    portrait:()=>'',restore:async text=>{trace.push(['restore']);return i%13===0?null:JSON.parse(text);},
    briefingOpen:()=>opened,briefingVisit:()=>visit,keepSaved:patrol=>trace.push(['kept',patrol]),start:async patrol=>trace.push(['started',patrol]),
    openBriefing:()=>trace.push(['briefing']),restoreSetup:value=>trace.push(['setup',value]),transferInput:()=>input,toast:text=>trace.push(['toast',text]),
   };
   const saves=pageSaves(page);
   await saves.refreshSlots(i%29===0?'Given message':'');
   await saves.resumeImportedBackup();
   const action=i%3===0?'import-state':'import-slot';
   await handlers.file({action,id:select([1,5,6]),revision:i%4===0?'current':'',setup});
   input.files=[{text:async()=>i%5===0?'{broken':JSON.stringify(action==='import-state'?backup:entry)}];
   if(i%11===0){opened=false;visit++;saves.briefingClosed();}
   await input.onchange();
   handlers.order('cancel');
   saves.briefingClosed();
   answers.push(trace);
  }
  return answers;
 }finally{
  for(const [name,descriptor] of originals){
   if(descriptor)Object.defineProperty(globalThis,name,descriptor);else Reflect.deleteProperty(globalThis,name);
  }
 }
}

test('the briefing preserves slot rows, transfer prompts and import notices',async()=>{
 const trace=await presentationTrace(pageSaves,seeded(751));
 assert.equal(trace.length,480);
 assert.equal(createHash('sha256').update(JSON.stringify(trace)).digest('hex'),'46f7901481fdf8fda5361df63b28fe3122d270c884a2a614505879e722b09f6e');
});
