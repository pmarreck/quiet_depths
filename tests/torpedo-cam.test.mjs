import {call,createGame,save,restore} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {difficultyControls,patrolDifficulty} from '../src/difficulty.js';
import {loopFixture} from './page-loop-fixture.mjs';

const shot=(id,owner,x=0)=>({id,owner,x,y:id*10,depth:3});
const followFocus=(state,shots,time)=>call('torpedoCamera.focus',state,shots,time);

test('TorpedoCam is an Orbit option, on by default, and only active with Orbit',()=>{
 const control=difficultyControls.find(c=>c.id==='torpedoCam');
 assert.ok(control,'the briefing lists TorpedoCam');
 assert.equal(control.requires,'orbitCamera');
 assert.equal(control.initial,true);
 assert.equal(patrolDifficulty({}).torpedoCam,true);
 assert.equal(call('torpedoCamera.enabled',true,true),true);
 assert.equal(call('torpedoCamera.enabled',false,true),false);
 assert.equal(call('torpedoCamera.enabled',true,false),false);
 const s=createGame('recon',3,{difficulty:{torpedoCam:false}});
 assert.equal(restore(save(s)).difficulty.torpedoCam,false);
 const legacy=JSON.parse(save(createGame('recon',3)));delete legacy.difficulty.torpedoCam;
 assert.equal(restore(JSON.stringify(legacy)).difficulty.torpedoCam,true);
});

test('number keys pick your torpedoes in launch order and 0 returns to the sub',()=>{
 const water=[shot(9,'player'),shot(4,'enemy'),shot(7,'player'),shot(12,'player')];
 const choice=(digit,shots=water)=>call('torpedoCamera.choose',digit,shots);
 assert.deepEqual(call('torpedoCamera.playerShots',water),[7,9,12],'enemy shots are never offered');
 assert.deepEqual(choice(1),{change:true,target:7});
 assert.deepEqual(choice(3),{change:true,target:12});
 assert.deepEqual(choice(0),{change:true,target:null});
 assert.deepEqual(choice(4),{change:false,target:null},'a digit without a torpedo changes nothing');
 assert.deepEqual(choice(1,[]),{change:false,target:null});
});

test('the camera follows a torpedo, holds on its last position briefly, then returns to the sub',()=>{
 const idle={follow:null,last:null,lostAt:null};
 assert.deepEqual(followFocus(idle,[shot(7,'player')],10),{state:idle,focus:null});
 let step=followFocus({follow:7,last:null,lostAt:null},[shot(7,'player',50)],10);
 assert.deepEqual(step.focus,{x:50,y:70,depth:3});
 step=followFocus(step.state,[shot(7,'player',74)],11);
 assert.deepEqual(step.focus,{x:74,y:70,depth:3});
 // The torpedo detonates or runs out. The camera stays on the spot to show what happened.
 step=followFocus(step.state,[],12);
 assert.deepEqual(step.focus,{x:74,y:70,depth:3});
 step=followFocus(step.state,[],15.75);
 assert.deepEqual(step.focus,{x:74,y:70,depth:3});
 step=followFocus(step.state,[],16);
 assert.deepEqual(step,{state:idle,focus:null});
});

test('the camera samples only changed patrol readings and ignores a superseded target reply',async()=>{
 const f=loopFixture();try{
  const ready=[],camera={yaw:0,pitch:0,distance:18};
  Object.assign(f.page,{view:'orbit',paused:true,orbit:camera,follow:{follow:7,last:null,lostAt:null},requestOrbitFocus:input=>new Promise(resolve=>ready.push(()=>resolve(followFocus(input.track,input.shots,input.time))))});
  f.page.state.projectiles=[shot(7,'player',50),shot(8,'player',74)];
  f.begin();f.frame(100);f.frame(200);assert.equal(ready.length,1);
  f.page.follow={follow:8,last:null,lostAt:null};ready.shift()();await Promise.resolve();
  assert.equal(f.page.follow.follow,8);assert.equal(camera.focus,undefined);
  f.frame(300);ready.shift()();await Promise.resolve();assert.equal(camera.focus.x,74);
  f.frame(400);assert.equal(ready.length,0);
  f.page.state.time=.25;
  f.page.state.projectiles[1].x=80;
  f.frame(500);assert.equal(ready.length,1);ready.shift()();await Promise.resolve();assert.equal(camera.focus.x,80);
 }finally{f.dispose();}
});

test('Orbit offers on-screen TorpedoCam buttons for touch screens',async()=>{
 // The orbit tools are drawn by elm/OrbitTools.elm (tests/orbit-tools.test.mjs).
 const view=await readFile(new URL('../elm/OrbitTools.elm',import.meta.url),'utf8');
 assert.match(view,/span \[ id "torpedo-cam", class "torpedo-cam", attribute "role" "group", attribute "aria-label" "Camera follows", hidden \(not reading\.followShown\) \]\n\s+\(List\.map followButton reading\.follows\)/);
});
