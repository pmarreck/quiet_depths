// Qualify the normalized constructor contract against the compiled Elm worker.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elmSimulation} from '../src/elm-simulation.js';
import {pageWorldShape} from '../src/page-world.js';
import {validate} from '../src/page-shape.js';
import {validPhoto} from '../src/photos.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const source=readFileSync(new URL('../elm/Sim/Difficulty.elm',import.meta.url),'utf8');
const alias=source.match(/type alias Difficulty =([\s\S]*?)\n\n\n/)[1];
const fields=[...alias.matchAll(/(\w+)\s*:\s*(\w+)/g)].map(([,name,type])=>[name,type]);
const keys=[...source.slice(source.indexOf('encode d =')).matchAll(/"(\w+)"/g)].map(m=>m[1]).sort();
assert.deepEqual(fields.map(([name])=>name).sort(),keys,'every encoded setting has a declared primitive type');
const primitive={Float:'number',Bool:'boolean'};
for(const [,type]of fields)assert.ok(Object.hasOwn(primitive,type),'qualify a newly introduced setting type');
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
