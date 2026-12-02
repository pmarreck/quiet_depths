import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {orbitLimits,stationOrbit} from '../src/orbit-settings.js';
import {checkStation} from '../src/patrol-transfer.js';
import {followForDigit} from '../src/torpedo-cam.js';
import {createGame} from './elm-sim.mjs';

// Evaluate the actual entry functions with explicit host state. This keeps the
// regression tied to the writer, importer and patrol switch used by the page.
const source=stripTypeScriptTypes(readFileSync(new URL('../typescript/app.ts',import.meta.url),'utf8'));
function entry(names,page){const bodies=names.map(name=>{const match=source.match(new RegExp('(?:async )?function '+name+'\\([^]*?\\n}'));assert.ok(match,name+' exists');return match[0];});
 return new Function('page','with(page){'+bodies.join('\n')+';return{'+names.join(',')+'};}')(page);}
const station=distance=>({view:'orbit',previousView:'scope',zooms:{scope:1,tower:1,gun:1},rate:1,paused:false,sound:true,selected:null,
 chart:{x:0,y:0,zoom:1,follow:true,reconArea:null},orbit:{yaw:2,pitch:-.3,distance},instrument:'bearings',sonarRange:6000,profiles:{scribbler:'survey',painter:'survey'},papers:[]});

test('following a torpedo produces an importable station without changing its live close camera',()=>{
 const page={...station(90),state:{projectiles:[{id:1,owner:'player',x:0,y:0,depth:0}]},follow:{follow:null,last:null,lostAt:null},
 sound:{on:true},zoom:1,selectedProfiles:{scribbler:'survey',painter:'survey'},paperPatrol:null,imagerPapers:new Map(),followForDigit,stationOrbit,updateUI(){}};
 page.orbit.focus={x:5,y:6,depth:7};
 const api=entry(['followDigit','stationSnapshot'],page);api.followDigit(1);assert.equal(page.orbit.distance,18);assert.equal(page.follow.follow,1);
 const saved=api.stationSnapshot();assert.doesNotThrow(()=>checkStation(saved,()=>{}));assert.equal(saved.orbit.distance,37);
 assert.deepEqual(saved.orbit,{yaw:2,pitch:-.3,distance:37});assert.equal(page.orbit.distance,18);assert.deepEqual(page.orbit.focus,{x:5,y:6,depth:7});
 assert.equal(stationOrbit(null),null);
});

test('legacy close-camera snapshots restore as a safe free orbit and malformed distances stay rejected',async()=>{
 for(const distance of [8,18,36,37,120]){
  const data=station(distance);data.orbit.focus={x:'malformed transient focus'};
  assert.doesNotThrow(()=>checkStation(data,()=>{}));
  const page={state:{},paperPatrol:null,imagerPapers:new Map(),selectedProfiles:{},sonarPanel:{ports:{restoreSonarTab:{send(){}}}},scene:{},
   zooms:{},view:'scope',instrument:'bearings',sonarRange:6000,chart:null,orbit:null,previousView:'scope',selected:null,zoom:1,sound:{on:true},
   validateStation:v=>checkStation(v,()=>{}),stationOrbit,
   async requestStation({action,view,previous}){
    assert.deepEqual([action,view,previous],['restore',data.view,data.previousView]);
    page.view=view;page.previousView=previous;
   },setRate(){},setPaused(){},renderSound(){}};
  await entry(['applyStation'],page).applyStation(data);
  assert.deepEqual(page.orbit,{yaw:2,pitch:-.3,distance:Math.max(37,distance)});
  assert.equal(data.orbit.distance,distance);
 }
 for(const distance of [0,7.999,120.001,NaN,Infinity,-Infinity,'18'])assert.throws(()=>checkStation(station(distance),()=>{}),/Invalid orbit camera/);
 assert.deepEqual(orbitLimits,{minimum:37,followingMinimum:8,maximum:120,pitch:1.28});
});

test('changing patrols clears the old follow target while resuming the current patrol preserves it',async()=>{
 for(const changed of [false,true]){
  const old=createGame('recon',31),next=changed?createGame('survey',44):old,follow={follow:7,last:{x:100,y:200,depth:4},lostAt:9};
  const node={open:true,close(){this.open=false;},classList:{remove(){},add(){}}};
  const page={$:()=>node,starting:false,state:old,selected:'old-contact',saved:null,patrolStarted:true,instruments:['scribbler','painter'],selectedProfiles:{},
   orbit:{yaw:0,pitch:0,distance:18},follow,NO_FOLLOW:{follow:null,last:null,lostAt:null},lossSoundPlayed:true,extractionArmed:false,recorder:null,scene:null,
   loop:{resetPatrolClock(){}},document:{body:{classList:{remove(){},add(){}}}},patrolCaptain:()=> 'Captain',legacyPatrolId:()=> 'legacy-id',library:[],photoArchive:s=>s.photoArchive??[],
   galleryKey:'old',reconPlacement:true,chart:{},zoom:1,resultShown:true,lastToast:'old',toastSeq:0,toastView:{ports:{toastReading:{send(){}}}},view:'orbit',paused:true,
   reconState:()=>page.state.recon,setRate(){},isSurfaced:()=>false,setPaused(){},persist(){},updateUI(){},sound:{update(){}},
   async requestStation({action}){assert.equal(action,'begin');assert.equal(node.open,true);}};
  await entry(['start','beginPatrol'],page).start(null,next,null);assert.equal(page.state,next);
  assert.equal(node.open,false);
  if(changed){assert.deepEqual(page.follow,{follow:null,last:null,lostAt:null});assert.equal(page.orbit,null);}
  else assert.equal(page.follow,follow,'resuming does not discard the live target');
 }
});
