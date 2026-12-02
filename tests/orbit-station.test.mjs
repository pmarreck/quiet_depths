import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orbitLimits,stationOrbit} from '../src/orbit-settings.js';
import {checkStation} from '../src/patrol-transfer.js';
import {readingsOf} from '../src/worker-readings.js';
import {renderMath} from '../src/render-math-elm.js';
import {call,createGame} from './elm-sim.mjs';
const validate = v => checkStation(v,()=>{},snapshot=>call('stationSave.problem',snapshot));

// Evaluate the actual entry functions with explicit host state. This keeps the
// regression tied to the writer, importer and patrol switch used by the page.
const source=readFileSync(new URL('../typescript/app.js',import.meta.url),'utf8');
function entry(names,page){const bodies=names.map(name=>{const match=source.match(new RegExp('(?:async )?function '+name+'\\([^]*?\\n}'));assert.ok(match,name+' exists');return match[0];});
 return new Function('page','with(page){'+bodies.join('\n')+';return{'+names.join(',')+'};}')(page);}
const station=distance=>({view:'orbit',previousView:'scope',zooms:{scope:1,tower:1,gun:1},rate:1,paused:false,sound:true,selected:null,
 chart:{x:0,y:0,zoom:1,follow:true,reconArea:null},orbit:{yaw:2,pitch:-.3,distance},instrument:'bearings',sonarRange:6000,profiles:{scribbler:'survey',painter:'survey'},papers:[]});
function patrolPage(state){
 const node={open:true,close(){this.open=false;},classList:{remove(){},add(){}}};
 const page={$:()=>node,starting:false,state,selected:'old-contact',saved:null,patrolStarted:true,instruments:['scribbler','painter'],selectedProfiles:{},
  orbit:{yaw:0,pitch:0,distance:18},follow:{follow:7,last:{x:100,y:200,depth:4},lostAt:9},NO_FOLLOW:{follow:null,last:null,lostAt:null},
  lossSoundPlayed:true,extractionArmed:false,recorder:null,scene:null,loop:{resetPatrolClock(){}},document:{body:{classList:{remove(){},add(){}}}},
  patrolCaptain:()=> 'Captain',legacyPatrolId:()=> 'legacy-id',library:[],photoArchive:s=>s.photoArchive??[],settlePhotos:async()=>{},galleryKey:'old',reconPlacement:true,
  chart:{},zoom:1,resultShown:true,lastToast:'old',toastSeq:0,toastView:{ports:{toastReading:{send(){}}}},view:'orbit',paused:true,
  reconState:()=>page.state.recon,setRate(){},readingsOf,setPaused(){},persist(){},updateUI(){},sound:{update(){}},
  patrolLaunch:(kind,fields)=>renderMath({operation:'patrolLaunch',kind,...fields}),
  readLossStatus(status){assert.equal(status,'patrol');},
  async requestStation({action,surfaced}){assert.equal(action,'begin');assert.equal(surfaced,readingsOf(page.state).feeds.tower);assert.equal(node.open,true);}};
 return {page,node};
}

test('following a torpedo produces an importable station without changing its live close camera',async()=>{
 const page={...station(90),state:{projectiles:[{id:1,owner:'player',x:0,y:0,depth:0}]},follow:{follow:null,last:null,lostAt:null},
 sound:{on:true},zoom:1,selectedProfiles:{scribbler:'survey',painter:'survey'},paperPatrol:null,imagerPapers:new Map(),
 requestOrbitFollow:({digit,shots})=>call('torpedoCamera.choose',digit,shots),stationOrbit,updateUI(){}};
 page.orbit.focus={x:5,y:6,depth:7};
 const api=entry(['followDigit','stationSnapshot'],page);await api.followDigit(1);assert.equal(page.orbit.distance,18);assert.equal(page.follow.follow,1);
 const saved=api.stationSnapshot();assert.equal(await validate(saved),saved);assert.equal(saved.orbit.distance,37);
 assert.deepEqual(saved.orbit,{yaw:2,pitch:-.3,distance:37});assert.equal(page.orbit.distance,18);assert.deepEqual(page.orbit.focus,{x:5,y:6,depth:7});
 assert.equal(stationOrbit(null),null);
});

test('an orbit follow reply for a previous camera leaves the current camera alone',async()=>{
 let reply;
 const {page}=patrolPage(createGame('recon',31));
 page.follow={follow:null,last:null,lostAt:null};
 page.requestOrbitFollow=()=>new Promise(resolve=>{reply=resolve;});
 const choose=entry(['followDigit'],page).followDigit(1);
 page.orbit={yaw:0,pitch:0,distance:90};
 reply({change:true,target:1});
 await choose;
 assert.equal(page.orbit.distance,90);
 assert.equal(page.follow.follow,null);
});

test('legacy close-camera snapshots restore as a safe free orbit and malformed distances stay rejected',async()=>{
 for(const distance of [8,18,36,37,120]){
  const data=station(distance);data.orbit.focus={x:'malformed transient focus'};
  assert.equal(await validate(data),data);
  const page={state:{},paperPatrol:null,imagerPapers:new Map(),selectedProfiles:{},sonarPanel:{ports:{restoreSonarTab:{send(){}}}},scene:{},
   zooms:{},view:'scope',instrument:'bearings',sonarRange:6000,chart:null,orbit:null,previousView:'scope',selected:null,zoom:1,sound:{on:true},
   stationOrbit,
   async requestStation({action,view,previous}){
    assert.deepEqual([action,view,previous],['restore',data.view,data.previousView]);
    page.view=view;page.previousView=previous;
   },setRate(){},setPaused(){},renderSound(){}};
  await entry(['applyStation'],page).applyStation({data:await validate(data),papers:[]});
  assert.deepEqual(page.orbit,{yaw:2,pitch:-.3,distance:Math.max(37,distance)});
  assert.equal(data.orbit.distance,distance);
 }
 for(const distance of [0,7.999,120.001,NaN,Infinity,-Infinity,'18'])await assert.rejects(()=>validate(station(distance)),/Invalid orbit camera/);
 assert.deepEqual(orbitLimits,{minimum:37,followingMinimum:8,maximum:120,pitch:1.28});
});

test('a malformed saved station is rejected before replacing or persisting the active patrol',async()=>{
 const state=createGame('recon',31),snapshot=createGame('survey',44),{page,node}=patrolPage(state),oldOrbit=page.orbit;
 let saves=0;
 Object.assign(page,{validateStation:validate,persist(){saves++;}});
 const api=entry(['start','beginPatrol','applyStation'],page);
 await assert.rejects(()=>api.start(null,snapshot,station(7.999)),/Invalid orbit camera/);
 assert.equal(page.state,state);assert.equal(page.orbit,oldOrbit);assert.equal(saves,0);assert.equal(page.starting,false);assert.equal(node.open,true);
});

test('changing patrols clears the old follow target while resuming the current patrol preserves it',async()=>{
 for(const changed of [false,true]){
  const old=createGame('recon',31),next=changed?createGame('survey',44):old,{page,node}=patrolPage(old),follow=page.follow;
  await entry(['start','beginPatrol'],page).start(null,next,null);assert.equal(page.state,next);
  assert.equal(node.open,false);
  if(changed){assert.deepEqual(page.follow,{follow:null,last:null,lostAt:null});assert.equal(page.orbit,null);}
  else assert.equal(page.follow,follow,'resuming does not discard the live target');
 }
});

test('a patrol change waits for earlier exposures to finish writing',async()=>{
 const old=createGame('recon',31),next=createGame('survey',44),{page}=patrolPage(old);
 let finish;
 const writing=new Promise(resolve=>{finish=resolve;});
 page.settlePhotos=()=>writing;
 const started=entry(['start','beginPatrol'],page).start(null,next,null);
 await Promise.resolve();assert.equal(page.state,old);
 finish();await started;assert.equal(page.state,next);
});
