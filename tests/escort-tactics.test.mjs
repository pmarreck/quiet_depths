import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,restore,save,step} from './elm-sim.mjs';

const separation=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function ocean(mission='recon',seed=31){
 const s=createGame(mission,seed);
 Object.assign(s,{x:0,y:0,heading:0,targetHeading:0,speed:0,targetSpeed:0,depth:0,targetDepth:0,verticalSpeed:0,scope:false,site:null,operation:null,ships:[],contacts:[]});
 return s;
}
function vessel(id,x,y,extra={}){
 return {id,name:id,kind:'merchant',military:true,x,y,heading:0,speed:0,hull:100,alert:0,attack:999,noise:100,...extra};
}
function advanceUntil(s,predicate,limit=30){
 for(let elapsed=0;elapsed<limit&&!predicate();elapsed+=.25)step(s,.25);
 assert.ok(predicate(),`condition did not occur within ${limit} simulated seconds`);
}
function patrolWithHunter(kind,range,seed=31){
 const s=ocean('recon',seed);
 Object.assign(s.environment,{startHour:12,startWeather:'clear',changing:false});
 s.ships=[vessel('hunter',0,-range,{kind,depth:kind==='sub'?80:0,alert:85,attack:0})];
 return s;
}

test('a convoy escort commits bow-on and can ram a surfaced submarine',()=>{
 const s=ocean('seek-and-destroy');
 Object.assign(s.environment,{startHour:12,startWeather:'clear',changing:false});
 s.difficulty.airSupport=false;
 s.ships=[vessel('kestrel',-280,0,{kind:'escort',heading:0,speed:7,alert:56,attack:999})];
 step(s,.25);
 assert.equal(s.ships[0].parley?.order,'fight');
 advanceUntil(s,()=>{
  const escort=s.ships[0], bearing=Math.atan2(s.x-escort.x,s.y-escort.y)*180/Math.PI;
  return Math.abs(((escort.heading-bearing+540)%360)-180)<12;
 },27);
 assert.ok(s.ships[0].speed>=22,'the escort goes to flank speed once it has lined up');
 advanceUntil(s,()=>s.hull<100,35);
 assert.equal(s.shells.length,0,'the surface impact came from the hull');
});

test('an escort circles a submerged report and sets the fuse from that report',()=>{
 const s=patrolWithHunter('escort',205);
 Object.assign(s,{x:900,depth:160,targetDepth:160,silent:true});
 Object.assign(s.ships[0],{report:{x:0,y:0,depth:70,heading:0,speed:0,time:0,reason:'propulsion noise'}});
 const before={...s.ships[0]}, alternate=structuredClone(s);
 alternate.x=-900;
 step(s,.25);
 step(alternate,.25);
 assert.equal(s.blasts.length,1);
 assert.deepEqual(alternate.blasts,s.blasts,'an unseen dive or turn cannot move the released charge');
 const charge=s.blasts[0];
 assert.ok(separation(charge,before)<40,'the charge left the escort');
 assert.ok(Math.abs(charge.depth-70)<7,'the fuse used the observed depth of 70 m');
 assert.equal(s.ships[0].depthCharges,7);
 step(s,charge.delay-.25);
 assert.equal(s.blasts.find(b=>b.id===charge.id).exploded,false);
 step(s,.5);
 assert.equal(s.blasts.find(b=>b.id===charge.id).exploded,true);
 assert.equal(s.blasts.find(b=>b.id===charge.id).depth,charge.depth);
 step(s,40);
 assert.ok(separation(s.ships[0],{x:0,y:0})<245,'the escort stays near the old fix');
 assert.ok(s.ships[0].y>100,'the escort has circled to the other side of the fix');
 assert.ok(s.ships[0].depthCharges<=5,'the escort makes repeated drops while it holds the area');
});

test('an escort spends eight charges, reloads only at Greybank, and returns to its patrol',()=>{
 const s=patrolWithHunter('escort',205);
 // Keep the same reported fix fresh while the quiet player stays out of the area.
 const fix={x:-1830,y:3400,depth:70,heading:0,speed:0,time:0,reason:'propulsion noise'};
 const harbor={x:-2620,y:3400};
 Object.assign(s,{x:800,depth:145,targetDepth:145,silent:true});
 s.difficulty.airSupport=false;
 Object.assign(s.ships[0],{x:fix.x,y:fix.y-205,speed:7,report:fix});
 const spent=new Set();
 while((s.ships[0].depthCharges??8)>0&&s.time<170){
  Object.assign(s.ships[0],{report:{...fix,time:s.time},alert:100});
  step(s,2,{afterTick:p=>p.blasts.filter(b=>b.kind==='charge').forEach(b=>spent.add(b.id))});
 }
 assert.equal(spent.size,8);
 assert.equal(s.ships[0].depthCharges,0);
 assert.ok(separation(s.ships[0],harbor)>400);
 while(s.ships[0].escortResupply?.readyAt===undefined&&s.time<460){
  step(s,2,{afterTick:p=>p.blasts.filter(b=>b.kind==='charge').forEach(b=>spent.add(b.id))});
  assert.equal(s.ships[0].depthCharges,0);
 }
 assert.equal(spent.size,8,'no ninth charge on the way to port');
 const alongside=s.ships[0];
 assert.ok(separation(alongside,harbor)<35,'reloading starts within Greybank harbor');
 assert.equal(alongside.speed,0);
 assert.ok(alongside.escortResupply?.readyAt>s.time+25);
 const restored=restore(save(s));
 assert.deepEqual(restored,s,'the empty magazine and reload clock survive restoration');
 step(restored,10);
 assert.equal(restored.ships[0].depthCharges,0);
 step(restored,23);
 assert.equal(restored.ships[0].depthCharges,8);
 assert.ok(restored.ships[0].escortResupply);
 while(restored.ships[0].escortResupply&&restored.time<620)step(restored,2);
 assert.equal(restored.ships[0].escortResupply,undefined);
 assert.ok(separation(restored.ships[0],alongside.escortResupply)<100);
 assert.equal(restored.ships[0].depthCharges,8);
});

test('the Greybank approach routes around the island from the opposite shore',()=>{
 const s=ocean();
 const harbor={x:-2620,y:3400};
 s.depth=s.targetDepth=100;
 s.ships=[vessel('kestrel',-5650,4200,{kind:'escort',heading:90,speed:7,depthCharges:0})];
 while(!s.ships[0].escortResupply?.readyAt&&s.time<700)step(s,4);
 const escort=s.ships[0];
 assert.ok(separation(escort,harbor)<35);
 assert.equal(escort.speed,0);
 assert.equal(escort.groundedAt,undefined,'the route remains in navigable water');
 assert.equal(escort.hull,100);
});
