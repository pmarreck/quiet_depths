import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {call,createGame} from './elm-sim.mjs';
import {seeded} from './sim-harness.mjs';
import {pageActions} from '../src/page-actions.js';
import {stepReadings} from '../src/page-loop.js';
import {stepEffects} from '../src/step-notices.js';
import {rememberReadings} from '../src/worker-readings.js';

function noticeTrace(api, random, readings) {
  const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  const originalDialog=Object.getOwnPropertyDescriptor(globalThis,'HTMLDialogElement');
  const choose=values=>values[Math.floor(random()*values.length)];
  const bool=()=>random()<.5;
  const readingsAt=()=>{
    const blackout=random()<.12;
    return {...readings,electrical:{blackout,critical:blackout||bool(),repairable:false},
      extraction:{...readings.extraction,partialCredit:bool(),whenArmed:{ask:bool(),armed:bool()},whenDisarmed:{ask:bool(),armed:bool()}}};
  };
  const event=()=>({t:0,kind:choose(['contact','damage','success','info','warning']),text:choose(['Drone link restored','Depth charge shock','Torpedo in the water','New log','A notice'])});
  const geometry=()=>({x:choose([-430,0,399.999,400,400.001,600]),y:choose([0,1,398]),home:{x:0,y:0}});
  const cues=()=>({watchWarnings:{battery:choose([undefined,0,10,50]),bottom:bool()},pressureAlarm:choose([0,1,2,3]),operation:bool()?null:{rescued:choose([0,1,3]),holding:bool()},route:bool()?{x:100,y:100}:null,alert:choose([0,39,40,40.001,100])});
  try {
    return Array.from({length:2048},(_,i)=>{
      const first=event(),state={...geometry(),...cues(),events:i%7===0?[]:[first]};
      const trace=[],page={
        state,rate:choose([1,5,20]),lastToast:choose(['','A notice','New log']),extractionArmed:bool(),
        sound:{tone:(...args)=>trace.push(['tone',...args])},
        setRate:value=>{page.rate=value;trace.push(['rate',value]);},
        toast:text=>trace.push(['toast',text]),
        endMission:{ports:{endMissionReading:{send:value=>trace.push(['endReading',value])}}},
        photoWrites:{settled:async()=>{}},
      };
      class Dialog {
        showModal(){trace.push(['showModal']);}
      }
      const dialog=new Dialog();
      Object.defineProperty(globalThis,'HTMLDialogElement',{configurable:true,value:Dialog});
      Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:id=>id==='end-mission-dialog'?dialog:null}});
      api.rememberReadings(state,readingsAt());
      const prior=api.stepReadings(state);
      Object.assign(state,geometry(),cues(),{mission:choose(['intercept','seek-and-destroy','big-kahuna','survey','recon','undersea-rescue','unknown']),phase:bool()?'extract':'objective',difficulty:{showSuspicion:bool()},events:i%7===0?[]:i%5===0?[first]:i%4===0?[{...first}]:[event()]});
      api.rememberReadings(state,readingsAt());
      api.pageActions(page).stepNotices(prior);
      return {trace,rate:page.rate,lastToast:page.lastToast,armed:page.extractionArmed,pickup:prior.outsidePickup};
    });
  } finally {
    const restore=(key,descriptor)=>descriptor?Object.defineProperty(globalThis,key,descriptor):Reflect.deleteProperty(globalThis,key);
    restore('document',originalDocument);
    restore('HTMLDialogElement',originalDialog);
  }
}

test('completed patrol steps preserve the order of sounds, rate changes and extraction effects',()=>{
 const trace=noticeTrace({pageActions,stepReadings,rememberReadings},seeded(617),call('sim.readings',createGame()));
 assert.equal(trace.length,2048);
 assert.equal(createHash('sha256').update(JSON.stringify(trace)).digest('hex'),'25f1a818ef371e649d42d4735d49c15171ff671948b2fae908336d356e228966');
});

test('each automatic diesel transfer reaches the toast behind a newer log entry',()=>{
 const state=createGame(), text='Below snorkel depth. Switched to electric propulsion.';
 const settings={armed:false,rate:1,lastToast:text};
 state.engine='diesel';
 for(let pass=0;pass<2;pass++){
  state.engine='diesel';
  const prior=stepReadings(state);
  state.engine='electric';
  state.time+=.25;
  state.events=[{t:state.time,text:'A newer log entry',kind:'info'},{t:state.time,text,kind:'info'},...state.events];
  assert.deepEqual(stepEffects(prior,state,settings).filter(effect=>effect.kind==='toast'),[{kind:'toast',text}]);
 }
 state.engine='diesel';
 const prior=stepReadings(state);
 state.engine='electric';
 state.time+=.25;
 assert.deepEqual(stepEffects(prior,state,settings).filter(effect=>effect.kind==='toast'),[],'manual switching does not announce an automatic transfer');
});
