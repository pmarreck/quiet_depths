import {call,createGame,step,contact,fire,save,restore} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateAt} from './contact-display-fixture.mjs';
import {listenForReplayEvents} from '../src/replay-events.js';
import {patrolKills} from './report-reading-fixture.mjs';

test('a torpedo fix can keep its bearing without storing an overflowing arrival time', () => {
  const plot = (time, y, tracks = []) => call('torpedoWatch.observe', {x:0, y:0, torpedoTracks:tracks},
    {id:11, time, x:0, y, depth:50, speed:30, inboundRun:true}, true);
  const sighting = plot(1, 300);
  assert.equal(plot(3, 100, sighting)[0].arrival, 4);
  for (const [first, next] of [[300,100], [3.5,1.7]]) {
    const [fix] = plot(1e308, next, plot(1, first));
    assert.equal(fix.fixes, 2);
    assert.equal(fix.course, 180);
    assert.equal(fix.arrival, null);
  }
});

// A player's torpedo runs out along its ordered gyro course before it starts a
// search circle. The seeker still listens during the run, so a target beyond
// seeker range is acquired on the way instead of being abandoned at arming.
// Geometry uses compass bearings directly, independently of production helpers.
const radians=degrees=>degrees*Math.PI/180;
const flat=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const TORPEDO_SPEED=24,TICK=.25;

function ocean(seed=31){
 const s=createGame('recon',seed);
 Object.assign(s,{x:0,y:0,heading:0,targetHeading:0,speed:0,targetSpeed:0,depth:14,targetDepth:14,verticalSpeed:0,scope:false,site:null,operation:null,ships:[],contacts:[]});
 return s;
}
function vessel(id,bearing,range,extra={}){
 return {id,name:id,kind:'merchant',military:true,x:Math.sin(radians(bearing))*range,y:Math.cos(radians(bearing))*range,heading:270,speed:0,hull:100,alert:0,attack:999,noise:100,...extra};
}
function headingError(a,b){return Math.abs((a-b+540)%360-180);}

function salvo(kind,delay,depth=50){
 const s=ocean(),hits=[];
 if(kind==='sub')s.depth=s.targetDepth=50;
 const target=vessel('target',0,650,kind==='sub'?{kind,depth,torpedoDecoys:0}:{kind});
 const neutral=vessel('bystander',0,866,{x:86,military:false});
 s.ships=[neutral,target];
 listenForReplayEvents(s,{mark(time,event){
  if(event.kind==='torpedo')hits.push({time,...event});
 }});
 contact(s,target,'active');
 assert.ok(fire(s,target.id));
 if(delay)step(s,delay);
 assert.ok(fire(s,target.id));
 return {s,hits,target,neutral,shots:s.projectiles.map(p=>p.id)};
}

function firstHit(s,hits,target){
 while(!hits.length&&s.time<30)step(s,TICK);
 assert.equal(hits[0]?.target,target.id);
 assert.equal(target.hull,0);
 assert.equal(s.projectiles.length,1);
}

test('a temporary return can give way to the selected contact, then the seeker holds that contact',()=>{
 const {s,target,neutral}=salvo('merchant',0);
 target.noise=0;
 step(s,5);
 assert.deepEqual(s.projectiles.map(p=>p.lock),[neutral.id,neutral.id]);
 target.noise=100;
 step(s,TICK);
 assert.deepEqual(s.projectiles.map(p=>p.lock),[target.id,target.id]);
 target.noise=0;
 step(s,TICK);
 assert.deepEqual(s.projectiles.map(p=>p.lock),[target.id,target.id]);
});

for(const kind of ['merchant','sub']){
 test(`a second torpedo follows the sinking ${kind} down instead of switching to a neutral`,()=>{
  const {s,hits,target,neutral,shots}=salvo(kind,12);
  step(s,5);
  assert.deepEqual(s.projectiles.map(p=>p.lock),[target.id,target.id]);
  firstHit(s,hits,target);
  target.noise=0;
  if(kind==='sub')target.torpedoDecoys=2;
  const locks=new Set();
  while(s.projectiles.length&&s.time<55){
   locks.add(s.projectiles[0].lock);
   step(s,TICK);
  }
  assert.deepEqual([...locks],[target.id]);
  assert.deepEqual(hits.map(h=>[h.shot,h.target]),shots.map(id=>[id,target.id]));
  assert.ok(hits[1].point.depth>hits[0].point.depth+1,'the second impact follows the descent');
  assert.equal(neutral.hull,100);
  assert.equal(target.sunkAt,hits[0].time);
  if(kind==='sub')assert.equal(target.torpedoDecoys,2,'a sinking submarine cannot launch decoys');
  assert.deepEqual(patrolKills(s),kind==='sub'?{ships:0,submarines:1}:{ships:1,submarines:0});
 });
}

test('both shots can detonate on the same hull before its sinking clock starts',()=>{
 const {s,hits,target,shots}=salvo('merchant',0);
 step(s,27);
 assert.deepEqual(hits.map(h=>[h.shot,h.target]),shots.map(id=>[id,target.id]));
 assert.equal(hits[0].time,hits[1].time);
 assert.equal(s.projectiles.length,0);
});

test('the first hit can precede arming of the second shot',()=>{
 const {s,hits,target}=salvo('merchant',23);
 firstHit(s,hits,target);
 assert.equal(s.projectiles[0].lock,null);
 step(s,3);
 assert.equal(s.projectiles[0].lock,target.id);
});

test('striking an independently sinking ship cannot claim the kill or restart its descent',()=>{
 const {s,hits,target}=salvo('merchant',0);
 step(s,16);
 assert.ok(s.projectiles.every(p=>p.lock===target.id));
 target.hull=0;
 step(s,TICK);
 const began=target.sunkAt;
 assert.ok(Number.isFinite(began));
 step(s,12);
 assert.deepEqual(hits.map(h=>h.target),[target.id,target.id]);
 assert.equal(target.sunkAt,began);
 assert.deepEqual(patrolKills(s),{ships:0,submarines:0});
});

test('a sinking submarine loses its pursuer when its pressure hull actually collapses',()=>{
 const {s,hits,target,neutral}=salvo('sub',12,102);
 firstHit(s,hits,target);
 while(!target.collapsed&&s.time<36){
  assert.equal(s.projectiles[0].lock,target.id);
  step(s,TICK);
 }
 assert.ok(target.collapsed);
 step(s,TICK);
 assert.equal(s.projectiles[0].lock,neutral.id);
});

test('a ship that settles intact stops attracting or intercepting the second shot',()=>{
 const {s,hits,target,neutral}=salvo('merchant',12);
 firstHit(s,hits,target);
 target.settled=true;
 neutral.x=0;
 step(s,TICK);
 assert.equal(s.projectiles[0].lock,neutral.id);
 step(s,23);
 assert.equal(hits[1]?.target,neutral.id,'the old hull no longer blocks the path');
});

test('a diverted enemy torpedo retains its military lock but cannot claim a fresh wreck',()=>{
 const {s,hits,target,neutral}=salvo('merchant',12);
 firstHit(s,hits,target);
 neutral.military=true;
 const p=s.projectiles[0];
 Object.assign(p,{owner:'enemy',launcher:'other',aim:null,diverted:true,intended:null,lock:target.id});
 step(s,TICK);
 assert.equal(p.lock,target.id);
 p.lock=null;
 step(s,TICK);
 assert.equal(p.lock,neutral.id);
});

test('a torpedo fired at a visual fix beyond seeker range holds its course, acquires the target and sinks it',()=>{
 // Reported case: a selected merchant about 2.7 km ahead at bearing 343.
 const s=ocean(),target=vessel('ironwood',343,2700);s.ships=[target];
 contact(s,target,'visual');assert.ok(s.contacts[0].fix,'fixture requires a measured fix');
 assert.equal(fire(s,'ironwood'),true);
 const p=s.projectiles[0];
 let searchedBeforeLock=false,locked=false;
 for(let t=0;t<150&&target.hull>0&&s.projectiles.includes(p);t+=TICK){
  step(s,TICK);
  if(p.lock==='ironwood')locked=true;
  if(!locked&&p.searchAge>0)searchedBeforeLock=true;
 }
 assert.equal(searchedBeforeLock,false,'the torpedo must not circle before it reaches the target range');
 assert.equal(locked,true,'the seeker must acquire the selected target during its run');
 assert.equal(target.hull,0);
});

test('a bearing-only shot runs straight down the bearing long enough to find a distant target',()=>{
 const s=ocean(),target=vessel('distant',0,2600);s.ships=[target];
 s.contacts=[{id:'distant',label:'A1',kind:'merchant',bearing:0,range:0,confidence:0,age:0,identified:false,method:'passive',x:0,y:0}];
 assert.equal(fire(s,'distant'),true);
 const p=s.projectiles[0];
 for(let t=0;t<150&&target.hull>0&&s.projectiles.includes(p);t+=TICK){
  step(s,TICK);
  if(!p.lock)assert.equal(p.searchAge,0,'no search before acquisition at this range');
 }
 assert.equal(target.hull,0);
});

test('with nothing to hear, the search starts where the fix said the target would be',()=>{
 const s=ocean(),target=vessel('gone',20,2000);s.ships=[target];
 contact(s,target,'visual');
 const estimate=estimateAt(s.contacts[0],s.time);
 assert.equal(fire(s,'gone'),true);
 s.ships=[];
 const p=s.projectiles[0],runOut=flat(p.path[0],estimate);
 let started=null;
 while(s.projectiles.includes(p)&&started===null){
  const before=p.traveled;step(s,TICK);
  if(p.searchAge>0)started=before;
  else if(p.age>4)assert.ok(headingError(p.heading,p.orderedHeading)<1e-6,'the run-out holds the ordered course');
 }
 assert.notEqual(started,null,'the torpedo must search before its run ends');
 assert.ok(started>=runOut-TORPEDO_SPEED*TICK&&started<=runOut+TORPEDO_SPEED*TICK,`search began after ${started} m; expected about ${runOut} m`);
});

test('a torpedo saved during its run-out resumes the same run, and older saves keep their recorded search',()=>{
 const s=ocean(),target=vessel('steady',0,2500);s.ships=[target];
 contact(s,target,'visual');assert.equal(fire(s,'steady'),true);
 for(let i=0;i<40;i++)step(s,TICK);
 assert.equal(s.projectiles[0].lock,null,'fixture saves before acquisition');
 const resumed=restore(save(s));
 assert.deepEqual(resumed.projectiles,s.projectiles);
 for(let i=0;i<20;i++){step(s,TICK);step(resumed,TICK);}
 assert.deepEqual(resumed.projectiles,s.projectiles);

 // An in-flight torpedo from an earlier build has no run-out distance. It
 // continues exactly as that build would have flown it.
 const legacy=JSON.parse(save(s));delete legacy.projectiles[0].runOut;
 const old=restore(JSON.stringify(legacy));
 assert.ok(old,'an earlier in-flight torpedo must restore');
 assert.equal(old.projectiles[0].runOut,0);
});
