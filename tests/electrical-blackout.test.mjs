import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,createGame,refreshReadings,restore,save,step} from './elm-sim.mjs';
import {acoustics} from './elm-modules.mjs';
import {electricalStatus} from '../src/worker-readings.js';

function patrol(seed=1972) {
  const s=createGame('survey',seed,{weather:'clear',changing:false});
  Object.assign(s,{x:0,y:0,depth:30,targetDepth:30,speed:0,targetSpeed:0,heading:0,targetHeading:0,ships:[]});
  return s;
}

const command=(s,kind,fields={})=>act(s,{kind,...fields});

test('the main alarm starts at 5% under power and a flat battery disables it',()=>{
  const s=patrol();
  for(const [battery,critical,blackout] of [[5.001,false,false],[5,true,false],[.01,true,false],[0,false,true]]){
    s.battery=battery;
    refreshReadings(s);
    assert.deepEqual(electricalStatus(s),{critical,blackout,repairable:false});
  }
});

test('a flat battery freezes the last plot, removes helm and weapon power, and leaves manual ascent',()=>{
  const s=patrol(),powered=patrol(),oxygen=s.oxygen;
  Object.assign(s,{battery:0,targetHeading:180,targetSpeed:12,targetDepth:60});
  step(s,1);
  step(powered,1);
  assert.ok(Math.abs((oxygen-s.oxygen)-2*(oxygen-powered.oxygen))<1e-10);
  assert.deepEqual(s.blackoutFix,{x:0,y:0,time:0});
  assert.equal(s.heading,0);
  assert.equal(s.speed,0);
  assert.ok(s.noise<powered.noise);
  assert.ok(s.depth<=30);
  assert.equal(command(s,'ping'),false);
  assert.equal(command(s,'fire',{id:'none'}),false);
  assert.equal(command(s,'deployDrone'),false);
  assert.equal(command(s,'requestRecon',{area:{x:0,y:0,size:10000}}),false);
  assert.equal(command(s,'repairElectrical'),false,'a flat battery is not a bus fault');

  const resumed=restore(save(s));
  assert.deepEqual(resumed.blackoutFix,s.blackoutFix);
  assert.equal(electricalStatus(resumed).blackout,true);
  assert.equal(command(resumed,'startEmergencyDiesel'),true);
  assert.equal(electricalStatus(resumed).blackout,true,'the diesel needs air');
  assert.equal(command(resumed,'blowBallast'),true);
  for(let i=0;i<60&&electricalStatus(resumed).blackout;i++)step(resumed,1);
  assert.ok(resumed.depth<=14);
  assert.equal(electricalStatus(resumed).blackout,false);
  assert.equal(electricalStatus(resumed).critical,true,'the diesel restores the alarm before it charges the battery');
  assert.equal(resumed.blackoutFix,undefined);
  for(let i=0;i<6&&electricalStatus(resumed).critical;i++)step(resumed,10);
  assert.ok(resumed.battery>5);
  assert.equal(electricalStatus(resumed).critical,false);
  assert.equal(resumed.events.filter(e=>e.text==='Power restored. The lights are back.').length,1);
});

test('a close blast can trip the bus with reserves aboard, then manual repair restores it at once',()=>{
  function afterBlast(seed,range){
    const s=patrol(seed);
    acoustics.emitSound(s,{type:'blast',x:s.x+range,y:s.y,depth:s.depth,power:1.2});
    step(s,1);
    return s;
  }
  const trials=Array.from({length:20},(_,i)=>afterBlast(i+1,35));
  const damaged=trials.find(s=>s.electricalFault!==undefined);
  assert.ok(damaged,'nearby shocks can trip the electrical bus');
  assert.ok(trials.some(s=>s.electricalFault===undefined),'a shock need not trip the bus');
  assert.ok(damaged.battery>25);
  assert.equal(afterBlast(damaged.patrol.seed,400).electricalFault,undefined);
  const s=restore(save(damaged));
  assert.ok(s);
  const fault=s.electricalFault;
  step(s,2);
  assert.equal(s.electricalFault,fault,'the crew needs a repair order');
  assert.equal(electricalStatus(s).repairable,true);
  assert.equal(command(s,'repairElectrical'),true);
  step(s,5);
  assert.ok(s.electricalFault<fault);
  assert.equal(electricalStatus(s).blackout,true,'partially repaired wiring stays dark');
  assert.equal(restore(save({...s,electricalFault:-1})),null);
  for(let i=0;i<60&&electricalStatus(s).blackout;i++)step(s,1);
  assert.equal(electricalStatus(s).blackout,false);
  assert.equal(s.electricalFault,undefined);
  assert.equal(command(s,'ping'),true);
});
