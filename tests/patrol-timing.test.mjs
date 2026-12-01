import {createGame,requestRecon,step} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

function quiet(mission,longPatrol=false){
 const s=createGame(mission,1972,{difficulty:{longPatrol}});
 Object.assign(s,{speed:0,targetSpeed:0});s.ships=[];
 return s;
}

test('Seek and Destroy can finish receiving reconnaissance after 30 patrol minutes near extraction',()=>{
 const s=createGame('seek-and-destroy',1972,{timeOfDay:'day',weather:'clear',changing:false});
 Object.assign(s,{x:s.home.x+450,y:s.home.y,depth:0,targetDepth:0,speed:0,targetSpeed:0,time:1500});
 for(const ship of s.ships){
  if(ship.military && ship.id!=='alder')Object.assign(ship,{hull:0,playerDamaged:true});
  Object.assign(ship,{x:s.x+3500,y:s.y,speed:0});
 }
 assert.equal(requestRecon(s,{x:s.x,y:s.y,size:10000}),true);
 for(let i=0;i<25&&s.recon.phase!=='receiving';i++)step(s,10);
 assert.equal(s.recon.phase,'receiving');
 assert.equal(s.phase,'objective','one of the three transports is still afloat');
 s.time=1799.9;
 step(s,.25);
 assert.ok(s.time>1800);
 assert.equal(s.status,'patrol');
 for(let i=0;i<12&&s.recon.phase!=='complete';i++)step(s,5);
 assert.equal(s.recon.phase,'complete');
 assert.ok(s.recon.packet.receivedAt>1800);
 assert.equal(s.status,'patrol');
});

test('a longer patrol stays underway after the former deadline and still tracks protected transit',()=>{
 const long=quiet('recon',true);assert.ok(long.search,'a longer mission has a search area');
 Object.assign(long.search,{activeSeconds:180,protectedTime:1200});long.time=6599.9;step(long,.25);
 assert.ok(long.time>6600);assert.equal(long.status,'patrol');
 const transit=quiet('recon',true);Object.assign(transit.search,{activeSeconds:180,protectedTime:300});transit.time=5699.9;step(transit,.25);
 assert.equal(transit.status,'patrol');assert.equal(transit.search.protectedTime,300.25);
});

test('the Elm patrol definition supplies the protected transit and search timing',async()=>{
 const {patrol:patrolTiming}=await import('../typescript/mission-catalog.ts');
 const {patrolSearch:{approachProgress}}=await import('./elm-modules.mjs');
 assert.deepEqual(patrolTiming,{protectedTransit:1200,searchSeconds:180});
 const area=(activeSeconds,protectedTime)=>({x:0,y:0,radius:500,targets:[],recognized:[],located:false,activeSeconds,protectedTime});
 assert.equal(approachProgress(area(patrolTiming.searchSeconds,patrolTiming.protectedTransit)),1);
 assert.equal(approachProgress(area(patrolTiming.searchSeconds/2,patrolTiming.protectedTransit)),.5);
 assert.equal(approachProgress(area(patrolTiming.searchSeconds,patrolTiming.protectedTransit/4)),.25);
 const guide=await readFile(new URL('../README.md',import.meta.url),'utf8');
 assert.ok(guide.includes('Patrols have no fixed deadline.'));
});
