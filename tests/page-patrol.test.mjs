// Qualify the normalized constructor contract against the compiled Elm worker.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elmSimulation} from '../src/elm-simulation.js';
import {pageWorldShape} from '../src/page-world.js';
import {validate} from '../src/page-shape.js';
import {photoArchiveWriter,restorePhotoLibrary} from '../src/photos.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const source=readFileSync(new URL('../elm/Sim/Difficulty.elm',import.meta.url),'utf8');
const alias=source.match(/type alias Difficulty =([\s\S]*?)\n\n\n/)[1];
const fields=[...alias.matchAll(/(\w+)\s*:\s*(\w+)/g)].map(([,name,type])=>[name,type]);
const keys=[...source.slice(source.indexOf('encode d =')).matchAll(/"(\w+)"/g)].map(m=>m[1]).sort();
assert.deepEqual(fields.map(([name])=>name).sort(),keys,'every encoded setting has a declared primitive type');
const primitive={Float:'number',Bool:'boolean'};
for(const [,type]of fields)assert.ok(Object.hasOwn(primitive,type),'qualify a newly introduced setting type');
const imageData=/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const validPhoto=p=>p&&['scope','drone','satellite'].includes(p.source)&&Number.isFinite(p.takenAt)&&p.takenAt>=0&&typeof p.image==='string'&&p.image.length<300000&&imageData.test(p.image);
function normalized(s){
 assert.deepEqual(validate(pageWorldShape,s).problems,[]);
 assert.ok(Array.isArray(s.photoArchive));assert.ok(s.photoArchive.every(validPhoto));assert.ok(Number.isSafeInteger(s.photoSequence)&&s.photoSequence>=1);
 assert.deepEqual(Object.keys(s.difficulty).sort(),keys);
 for(const [name,type]of fields)assert.equal(typeof s.difficulty[name],primitive[type],name);
 assert.deepEqual(Object.keys(s.watchWarnings).sort(),['battery','bottom']);
 assert.equal(typeof s.watchWarnings.bottom,'boolean');
 assert.ok([0,1,2].includes(s.watchWarnings.battery));
}
for(const [how,via]of SOURCES)test('constructors return complete page snapshots and restore legacy settings/watch state, '+how,async()=>{
 const sim=await elmSimulation(transport(via),strict);
 const created=await sim.create('recon',31,{difficulty:{orbitCamera:false,torpedoCam:false}});normalized(created);
 assert.equal(created.difficulty.orbitCamera,false);assert.equal(created.difficulty.torpedoCam,false);
 const exposure={id:1,source:'scope',takenAt:0,image:'data:image/png;base64,AAAA'};
 const photographed=await sim.restore(JSON.stringify({...created,photoArchive:[exposure],photoSequence:2}));assert.ok(photographed);normalized(photographed);assert.deepEqual(photographed.photoArchive,[exposure]);assert.equal(photographed.photoSequence,2);
 assert.equal(await sim.restore(JSON.stringify({...created,photoArchive:[{}]})),null);
 const broken=structuredClone(created);delete broken.difficulty.orbitCamera;assert.throws(()=>normalized(broken));
 const wrong=structuredClone(created);wrong.difficulty.orbitCamera=1;assert.throws(()=>normalized(wrong));
 const missing=structuredClone(created);delete missing.watchWarnings;assert.throws(()=>normalized(missing));
 for(const [battery,warning]of [[5,2],[15,1],[80,0]]){
  const legacy=structuredClone(created);delete legacy.watchWarnings;delete legacy.difficulty;delete legacy.photoArchive;delete legacy.photoSequence;legacy.battery=battery;
  const restored=await sim.restore(JSON.stringify(legacy));assert.ok(restored);normalized(restored);
  assert.equal(restored.watchWarnings.battery,warning);assert.equal(restored.difficulty.orbitCamera,false);assert.equal(restored.difficulty.instantReplay,false); // Legacy saves keep opt-in camera/replay defaults.
 }
});
for(const [how,via]of SOURCES)test('empty browser storage restores to null after an earlier held constructor completes, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const creating=sim.create('recon',31);let answered=false;
 const empty=sim.restore(null).then(result=>{answered=true;return result;});await Promise.resolve();assert.equal(answered,false);
 await tr.release();normalized(await creating);assert.equal(await empty,null);assert.equal(answered,true);
});

for(const [how,via]of SOURCES)test('the Elm worker refuses an invalid saved photo archive before restoring the patrol, '+how,async()=>{
 const tr=transport(via),receive=()=>new Promise(resolve=>tr.listen(resolve));
 let next=receive();
 tr.send({kind:'create',mission:'recon',seed:31});
 const created=await next,world=created.world??created.changes.set;
 const maximum=Number.MAX_SAFE_INTEGER;
 const exposure={id:maximum-1,source:'scope',takenAt:0,image:'data:image/png;base64,AAAA',extra:{label:'keep'}};
 const restoreArchive=archive=>{
  const reply=receive();tr.send({kind:'restore',save:world,archive});return reply;
 };
 next=receive();tr.send({kind:'create',mission:'recon',seed:32});
 const active=await next,orders=active.world??active.changes.set;
 assert.equal((await restoreArchive({photoArchive:[{}]})).world,null);
 next=receive();tr.send({kind:'act',orders,action:{kind:'log',text:'Still on patrol'}});
 const unchanged=await next;
 assert.equal((unchanged.world??unchanged.changes.set).patrol.seed,32);
 const archive={photoArchive:[exposure,{...exposure,id:maximum}],photoSequence:maximum};
 assert.deepEqual((await restoreArchive(archive)).archive,archive);
 const fullImage='data:image/png;base64,'+'A'.repeat(279978);
 const fullArchive=Array.from({length:5},(_,i)=>({...exposure,id:i+1,image:fullImage}));
 assert.deepEqual((await restoreArchive({photoArchive:fullArchive})).archive,{photoArchive:fullArchive,photoSequence:1});
 for(const bad of [null,[],{photoSequence:maximum+1},{photoArchive:[exposure,exposure]},
  {photoArchive:[{...exposure,takenAt:Infinity}]},{photoArchive:[{...exposure,id:String(exposure.id)}]},
  {photoArchive:[{...exposure,image:fullImage+'A'.repeat(20000)}]},
  {photoArchive:[...fullArchive.slice(1),{...fullArchive[0],image:fullImage+'A'}]}]){
  assert.equal((await restoreArchive(bad)).world,null);
 }
});

for(const [how,via]of SOURCES)test('the Elm worker restores the latest local photographs within the byte budget, '+how,async()=>{
 const tr=transport(via),sim=await elmSimulation(tr,strict);
 const image='data:image/png;base64,'+'A'.repeat(279978);
 const photo={id:'old',source:'scope',takenAt:0,image,extra:{label:'keep'}};
 const input=[{...photo,caption:'Too early'},...Array(18).fill(null),...Array.from({length:6},(_,i)=>({...photo,takenAt:i}))];
 const library=await restorePhotoLibrary(input,photos=>sim.photoLibrary(photos));
 assert.deepEqual(library,Array.from({length:5},(_,i)=>({...photo,id:i+2,takenAt:i+1,caption:'Photograph'})));
 const closed=Object.freeze([{...photo,image:'invalid',caption:{toString:'broken'}},{...photo,caption:'🚢'.repeat(110)}]);
 const [converted]=await restorePhotoLibrary(closed,photos=>sim.photoLibrary(photos));
 assert.equal(converted.caption,'🚢'.repeat(100));
 assert.equal(converted.id,1);
 await assert.rejects(()=>restorePhotoLibrary([{...photo,caption:{toString:'broken'}}],photos=>sim.photoLibrary(photos)),TypeError);
});

for(const [how,via]of SOURCES)test('a new exposure trims the oldest images against the byte budget, '+how,async()=>{
 const sim=await elmSimulation(transport(via),strict),writer=photoArchiveWriter(sim.photoInsertion);
 const image='data:image/png;base64,'+'A'.repeat(279978);
 const photo={source:'drone',takenAt:0,image,caption:'Wreck'};
 const state={photoArchive:Array.from({length:5},(_,i)=>({...photo,id:i+7})),photoSequence:1};
 const archive=state.photoArchive;
 assert.deepEqual(await writer.record(state,photo),{...photo,id:12});
 assert.equal(state.photoArchive,archive);assert.equal(state.photoSequence,13);
 assert.deepEqual(archive.map(v=>v.id),[8,9,10,11,12]);
});

for(const [how,via]of SOURCES)test('a version-one startup autosave can omit shock before its first tick, '+how,async()=>{
 const sim=await elmSimulation(transport(via),strict);
 const saved=await sim.create('recon',0);
 delete saved.shock;
 const patrol=await sim.restore(JSON.stringify(saved));
 assert.ok(patrol);assert.equal(patrol.time,0);assert.equal(patrol.patrol.seed,0);assert.equal(patrol.shock,0);
 await sim.step(patrol,.25);assert.equal(patrol.time,.25);
 assert.equal(await sim.restore(JSON.stringify({...saved,time:.25})),null);
 assert.equal(await sim.restore(JSON.stringify({...saved,shock:null})),null);
});
