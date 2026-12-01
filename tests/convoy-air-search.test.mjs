import {createGame,contact,fire,fireDeckGun,restore,save,step} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

function encounter(airSupport=true) {
  const s=createGame('seek-and-destroy',1,{difficulty:{airSupport},weather:'clear',timeOfDay:'day',changing:false});
  Object.assign(s,{x:0,y:0,depth:9,targetDepth:9,heading:0,targetHeading:0,speed:0,targetSpeed:0,scope:false});
  for(const [i,ship] of s.ships.entries()) {
    Object.assign(ship,{x:7000+i*500,y:7000,speed:0});
  }
  const target=s.ships.find(v=>v.id==='cobalt');
  Object.assign(target,{x:0,y:500,heading:0});
  return {s,target};
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('a torpedo hit calls scouts to the convoy and they spiral out before flying home on reserve fuel',()=>{
  const {s,target}=encounter();
  contact(s,target,'active');
  assert.equal(fire(s,target.id),true);
  assert.equal(s.airSupport.status,'idle','launching the torpedo cannot call in aircraft');
  for(let i=0;i<40&&!target.playerDamaged;i++)step(s,1);
  assert.ok(target.playerDamaged,'the torpedo reached the transport');
  assert.equal(s.airSupport.status,'arming');
  assert.equal(s.airSupport.lastKnown,null,'the impact cannot reveal the submerged shooter');
  assert.equal(s.aircraft.length,0);
  const center=s.airSupport.convoySearch;
  assert.ok(distance(center,target)<10);
  Object.assign(s,{depth:60,targetDepth:60,x:0,y:-1200});

  for(let i=0;i<20&&(s.aircraft.length===0||!s.aircraft.every(p=>p.phase==='search'));i++)step(s,10);
  assert.equal(s.aircraft.length,2);
  assert.ok(s.aircraft.every(p=>p.phase==='search'));
  assert.equal(restore(save({...s,airSupport:{...s.airSupport,convoySearch:{x:center.x}}})),null);
  const resumed=restore(save(s));
  assert.deepEqual(resumed.airSupport,s.airSupport);
  const plane=resumed.aircraft[0], angle=()=>Math.atan2(plane.y-center.y,plane.x-center.x);
  step(resumed,10);
  const startRadius=distance(plane,center);
  let winding=0, previous=angle();
  for(let i=0;i<20;i++){
    step(resumed,5);
    const next=angle(), turn=next-previous;
    winding+=Math.atan2(Math.sin(turn),Math.cos(turn));
    previous=next;
  }
  assert.ok(Math.abs(winding)>Math.PI,'the path winds around the strike site');
  assert.ok(distance(plane,center)>startRadius+1000,'the path expands each turn');
  assert.equal(resumed.airSupport.lastKnown,null);
  assert.ok(resumed.aircraft.every(p=>!p.bombDropped),'a hit alone supplies no target for a bomb');

  const start=resumed.airSupport.launchAt;
  for(let i=0;i<40&&resumed.airSupport.status==='airborne';i++)step(resumed,10);
  assert.equal(resumed.airSupport.status,'spent');
  assert.ok(resumed.aircraft.length>0&&resumed.aircraft.every(p=>p.phase==='return'));
  for(let i=0;i<60&&resumed.aircraft.length;i++)step(resumed,5);
  assert.equal(resumed.aircraft.length,0);
  assert.ok(resumed.time-start<8*60-15,'the flight reaches Greybank with fuel in reserve');
  assert.equal(resumed.events.filter(e=>e.text.includes('returning to Greybank for fuel')).length,1);
  assert.equal(resumed.status,'patrol');
});

test('deck-gun damage can call the convoy scouts once, subject to the air-support setting',()=>{
  for(const enabled of [true,false]){
    const {s,target}=encounter(enabled);
    Object.assign(s,{depth:0,targetDepth:0});
    for(let hit=0;hit<2;hit++){
      assert.equal(fireDeckGun(s,{bearing:0,elevation:0}),true);
      step(s,3);
    }
    assert.ok(target.hull<=76,'both shots hit the transport');
    assert.equal(s.airSupport.status,enabled?'arming':'idle');
    assert.equal(s.events.filter(e=>e.text.includes('preparing to launch')).length,Number(enabled));
  }
});

test('a prior sighting-based sortie does not use up the convoy response',()=>{
  const {s,target}=encounter();
  s.airSupport.status='spent';
  Object.assign(s,{depth:0,targetDepth:0});
  assert.equal(fireDeckGun(s,{bearing:0,elevation:0}),true);
  step(s,3);
  assert.ok(target.hull<100);
  assert.equal(s.airSupport.status,'arming');
  assert.ok(s.airSupport.convoySearch);
});
