import {test} from 'node:test';
import assert from 'node:assert/strict';
import {call,createGame,step,save,restore} from './elm-sim.mjs';
import {surfaceHeight,surfaceMotion} from '../src/surface-motion.js';
import {ReplayRecorder} from '../src/instant-replay.js';
import {surfaceCrossing} from '../src/surface-wake.js';

const flat={waveScale:0,waveSpeed:1};
const boat={x:0,y:0,depth:0,pitch:0,time:0,heading:0,speed:16,scope:false,wake:[]};
const source=surfaceCrossing(boat,flat);
const sea={...flat,wake:[source]};

test('a real crossing displaces water on both sides and leaves a trough, even after the boat leaves',()=>{
  assert.equal(surfaceCrossing({...boat,depth:30},flat),undefined);
  assert.equal(surfaceCrossing({...boat,speed:0},flat),undefined);
  const profile=time=>Array.from({length:301},(_,i)=>surfaceHeight(i/10,source.y,time,sea));
  const first=profile(1),later=profile(4);
  const peak=row=>row.indexOf(Math.max(...row));
  assert.ok(Math.max(...first)>.1&&Math.min(...first)<-.04);
  assert.ok(peak(later)>peak(first)&&Math.max(...later)<Math.max(...first));
  assert.ok(Math.abs(first.reduce((acc,h)=>acc+h,0))<.001,'crest and trough balance');
  for(const x of [0,1,4,6,8,10,32]){
    const level=surfaceHeight(x,source.y,1,sea);
    assert.equal(level,surfaceHeight(-x,source.y,1,sea));
    assert.equal(level,call('surfaceMotion.surfaceHeight',x,source.y,1,sea));
    for(const time of [-1,0,26,30])assert.equal(surfaceHeight(x,source.y,time,sea),0);
  }
});

test('the displaced water changes buoyancy, trim and the next water crossing in the simulation',()=>{
  const next={...boat,y:8,time:1,wake:sea.wake};
  const base=surfaceMotion(next,flat,1);
  const lifted=call('surfaceMotion.surfaceMotion',next,sea,1);
  assert.notEqual(lifted.depth,base.depth);
  assert.notEqual(lifted.pitch,base.pitch);
  assert.deepEqual(surfaceMotion(next,sea,1),lifted);
  assert.notDeepEqual(call('surfaceWake.recordWake',next,flat)[1],surfaceCrossing({...next,wake:[]},flat));
  // A one-meter offset puts one shoulder over the crest, the other in the trough.
  const side={...next,x:1,y:source.y};
  const roll=surfaceMotion(side,sea,1).roll;
  assert.ok(roll>0);
  assert.equal(surfaceMotion({...side,x:-1},sea,1).roll,-roll);
  const deep={...next,depth:30};
  assert.deepEqual(surfaceMotion(deep,sea,1),surfaceMotion(deep,flat,1));
});

test('a saved wake affects the next patrol tick and is reproducible on restore',()=>{
  const world=createGame('recon',2,{timeOfDay:'day',weather:'clear',changing:false});
  Object.assign(world,{x:712,y:420,depth:0,targetDepth:0,speed:16,targetSpeed:16,heading:0,targetHeading:0});
  for(let i=0;i<36;i++)step(world,.1);
  assert.ok(world.wake.length>=3);
  world.difficulty.instantReplay=true;
  const replay=new ReplayRecorder(world),snapshot=structuredClone(world.wake);
  world.wake[0].x+=100;
  assert.deepEqual(replay.history[0].wake,snapshot);
  world.wake=snapshot;
  const fromSave=restore(save(world)),control=restore(save(world));
  control.wake=control.wake.map(p=>({...p,x:p.x+1000}));
  for(const s of [world,fromSave,control])for(let i=0;i<12;i++)step(s,.1);
  assert.deepEqual(world.wake,fromSave.wake);
  assert.equal(world.wake.at(-1).time,control.wake.at(-1).time);
  assert.notEqual(world.wake.at(-1).strength,control.wake.at(-1).strength);
});
