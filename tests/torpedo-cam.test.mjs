import {call,createGame,save,restore} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {difficultyControls,patrolDifficulty} from '../src/difficulty.js';
import {HOLD_SECONDS,followFocus,torpedoCamActive} from '../src/torpedo-cam.js';

const shot=(id,owner,x=0)=>({id,owner,x,y:id*10,depth:3});

test('TorpedoCam is an Orbit option, on by default, and only active with Orbit',()=>{
 const control=difficultyControls.find(c=>c.id==='torpedoCam');
 assert.ok(control,'the briefing lists TorpedoCam');
 assert.equal(control.requires,'orbitCamera');
 assert.equal(control.initial,true);
 assert.equal(patrolDifficulty({}).torpedoCam,true);
 assert.equal(torpedoCamActive({orbitCamera:true,torpedoCam:true}),true);
 assert.equal(torpedoCamActive({orbitCamera:false,torpedoCam:true}),false);
 assert.equal(torpedoCamActive({orbitCamera:true,torpedoCam:false}),false);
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
 step=followFocus(step.state,[],12+HOLD_SECONDS-.25);
 assert.deepEqual(step.focus,{x:74,y:70,depth:3});
 step=followFocus(step.state,[],12+HOLD_SECONDS);
 assert.deepEqual(step,{state:idle,focus:null});
});

test('Orbit offers on-screen TorpedoCam buttons for touch screens',async()=>{
 // The orbit tools are drawn by elm/OrbitTools.elm (tests/orbit-tools.test.mjs).
 const view=await readFile(new URL('../elm/OrbitTools.elm',import.meta.url),'utf8');
 assert.match(view,/span \[ id "torpedo-cam", class "torpedo-cam", attribute "role" "group", attribute "aria-label" "Camera follows", hidden \(not reading\.followShown\) \]\n\s+\(List\.map followButton reading\.follows\)/);
});
