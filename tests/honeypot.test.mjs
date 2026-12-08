import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame,restore,save,step,call} from './elm-sim.mjs';
import {refreshReport,saveServiceRecord} from './report-reading-fixture.mjs';
import {readingsOf} from '../src/worker-readings.js';
import {HoneypotAudio} from '../src/honeypot-audio.js';

const create=()=>createGame('honeypot',17,{weather:'clear',timeOfDay:'day',changing:false});
const hold=s=>Object.assign(s,{depth:0,targetDepth:0,speed:0,targetSpeed:0});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const until=(s,predicate,seconds)=>{
  const end=s.time+seconds;
  while(s.status==='patrol'&&s.time<end&&!predicate(s))step(s,.5);
  assert.ok(predicate(s),JSON.stringify({time:s.time,status:s.status,alert:s.alert,hull:s.hull,
    events:s.events.slice(0,5),air:s.aircraft.map(p=>[p.phase,p.hull]),ships:s.ships.map(v=>[v.id,v.hull,Math.round(distance(v,s))])}));
};

test('Honeypot spawns only enemies and starts the countdown after aircraft commit at 100%',()=>{
  const s=create();
  assert.equal(s.mission,'honeypot');
  assert.equal(s.ships.length,3);
  assert.ok(s.ships.every(v=>v.side==='hostile'&&v.military));
  assert.equal(s.aircraft.length,0);
  const tooClose=hold(create());
  Object.assign(tooClose,{x:0,y:2000});
  step(tooClose,4);
  assert.equal(tooClose.honeypot.launched,false);
  hold(s);
  step(s,.25);
  assert.equal(s.honeypot.launched,true);
  assert.equal(s.honeypot.arrival,null);
  until(s,world=>world.alert>=100,65);
  const committed=s.events.find(event=>event.text.startsWith('Enemy committed.'));
  assert.equal(s.honeypot.arrival-committed.t,180);
  assert.equal(s.aircraft.length,3);
  assert.ok(s.ships.every(v=>distance(v,s)>2600),'aircraft commit first');
});

test('starting the ambush clock is saved. Exactly 50% is safe and below 50% fails',()=>{
  const s=hold(create());
  until(s,world=>world.honeypot.arrival!==null,70);
  const resumed=restore(save(s));
  assert.deepEqual(resumed.honeypot,s.honeypot);
  Object.assign(resumed,{depth:35,targetDepth:35,alert:50.625});
  step(resumed,.25);
  assert.equal(resumed.alert,50);
  assert.equal(resumed.status,'patrol');
  step(resumed,.25);
  assert.equal(resumed.status,'compromised');
  assert.match(readingsOf(refreshReport(resumed)).report.details.body,/fell below 50%/);
});

test('relief follows the countdown, the first ship is close, and a successful flight clears the area',()=>{
  const s=hold(create());
  until(s,w=>w.honeypot.arrival!==null,70);
  const arrival=s.honeypot.arrival;
  const evade=()=>{
    const sinceFirstDive=s.time-(arrival-15);
    if(sinceFirstDive>=0)s.targetDepth=sinceFirstDive%26<12&&s.alert>=82?9:0;
    step(s,.75);
  };
  while(s.status==='patrol'&&s.time<arrival+1&&s.honeypot.wings.length===0)evade();
  assert.equal(s.honeypot.wings.length,4,JSON.stringify({time:s.time,status:s.status,hull:s.hull}));
  const closest=Math.min(...s.ships.map(ship=>distance(ship,s)));
  assert.ok(closest>300&&closest<900,'closest ship: '+closest);
  assert.ok(s.time>=arrival&&s.time<arrival+1);
  assert.ok(s.honeypot.wings.every(w=>w.stores===2));
  const reached=new Set();
  while(s.status==='patrol'&&s.time<arrival+240){
    evade();
    for (const blast of s.impacts.filter(p=>p.kind==='relief-blast')) reached.add(blast.id);
  }
  assert.equal(s.status,'won',JSON.stringify({time:s.time,alert:s.alert,hull:s.hull,events:s.events.slice(0,9)}));
  assert.ok(s.ships.every(v=>v.hull===0)&&s.aircraft.every(p=>p.hull===0));
  assert.ok(reached.size>=6);
  assert.ok(s.events.some(e=>e.text.includes('AIM-9L away')));
  assert.ok(s.events.some(e=>e.text.includes('bombs away')));
  assert.equal(s.aircraftDowned,undefined,'the relief squadron cannot earn player credit');
});

test('downing the whole air screen does not break contact with nearby pursuing ships',()=>{
  const s=hold(create());
  until(s,w=>w.honeypot.arrival!==null,70);
  s.aircraft=s.aircraft.map(plane=>({...plane,hull:0}));
  s.aircraftDowned=3;
  for(let tick=0;tick<30;tick++)step(s,.75);
  assert.equal(s.alert,100);
  assert.equal(s.status,'patrol');
  assert.equal(s.aircraftDowned,3);
});

test('misses explode without sinking the target and an empty aircraft can reload two stores',()=>{
  const s=hold(create());
  const target=s.ships[0];
  s.alert=100;
  s.aircraft=[];
  const wing={id:'relief-bomber-test',position:{x:-3200,y:3400,altitude:120},heading:90,fighter:false,
    stores:0,nextPass:0,passes:2};
  s.honeypot={...s.honeypot,launched:true,arrival:0,wings:[wing],shots:[{
    fighter:false,target:target.id,origin:wing.position,aim:{x:target.x+80,y:target.y,altitude:0},launched:0,impact:.2,hit:false,
  }]};
  step(s,.25);
  assert.equal(s.ships[0].hull,100);
  assert.equal(s.honeypot.wings[0].stores,2);
  assert.ok(s.impacts.some(p=>p.kind==='relief-blast'));
  assert.ok(s.acoustics.some(e=>e.type==='blast'&&e.power>3));
  assert.ok(s.events.some(e=>e.text.includes('missed')));
  assert.ok(s.events.some(e=>e.text.includes('rearmed')));
});

test('a nearby friendly explosion reaches the submerged boat without charging it as a depth-charge hit',()=>{
  const s=hold(create());
  Object.assign(s,{depth:10,targetDepth:10,alert:100});
  const point={x:100,y:0,altitude:0};
  s.honeypot={...s.honeypot,launched:true,arrival:0,shots:[{
    fighter:false,target:s.ships[0].id,origin:{...point,altitude:200},aim:point,launched:0,impact:.25,hit:false,
  }]};
  step(s,2);
  const heard=s.acoustics.find(event=>event.type==='blast'&&event.friendly);
  assert.ok(heard?.heard&&heard.perceived.gain>.002);
  assert.equal(s.hull,100);
  assert.ok(s.depth>5);
});

test('a career entry counts a personal aircraft kill once even on a withdrawn or lost patrol',()=>{
  const s=create();
  s.patrolId='honeypot-bonus';
  s.aircraftDowned=2;
  s.status='lost';
  const entries=new Map();
  const storage={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)};
  saveServiceRecord(storage,s);
  saveServiceRecord(storage,s);
  const raw=[...entries.values()];
  assert.equal(raw.length,1);
  assert.deepEqual(JSON.parse(raw[0]),{ships:0,submarines:0,aircraftDowned:2});
  assert.equal(call('serviceRecords.totals',raw).aircraftDowned,2);
  assert.match(call('statusLines.serviceText',{ships:0,submarines:0,doubleHunts:0,civiliansRescued:0,aircraftDowned:2}),/2 aircraft downed/);
});

test('the finale is cued one minute before relief, continues through damage, and stops if the sub sinks',()=>{
  const starts=[],stops=[];
  const node=()=>({connect:next=>next,disconnect(){}});
  const context={currentTime:25,destination:{},createGain:()=>({...node(),gain:{value:1}}),
    createBufferSource:()=>({...node(),start: (...timing)=>starts.push(timing),stop:()=>stops.push(true)})};
  const record=new HoneypotAudio(context);
  record.buffers=[{duration:2.625},{duration:125.125}];
  const s={time:139.75,status:'patrol',hull:2,honeypot:{arrival:200},electricalFault:{since:25}};
  record.update(s,true);
  assert.deepEqual(starts,[]);
  s.time=140;
  record.update(s,true);
  assert.deepEqual(starts,[[25,0],[27.625,0]]);
  s.status='won';
  record.update(s,true);
  assert.deepEqual(stops,[]);
  s.status='lost';
  record.update(s,true);
  assert.equal(stops.length,2);
});
