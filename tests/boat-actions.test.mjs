import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGame} from './elm-sim.mjs';
import {pageActions} from '../src/page-actions.js';
import {useElmSimulation} from '../src/simulation.js';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';
import {exactJson} from '../src/play-recording.js';

function boatActionTrace({createGame,pageActions,useElmSimulation,readingsOf,rememberReadings}){
  const traces=[];
  const methods=['toggle','choose','routing','silent','forcedSilent','repair','clear','home','approach','hold'];
  for(let i=0;i<480;i++){
    const method=methods[i%methods.length],variant=Math.floor(i/methods.length);
    const s=createGame(['recon','undersea-rescue','sneaky-seamen','surface-rescue'][variant%4],i+31);
    const output=[],view=variant%3===0?'drone':'chart';
    Object.assign(s,{
      engine:variant%2===0?'electric':'diesel',depth:[0,14,14.000001,200][Math.floor(variant/2)%4],
      fuel:[0,1,50][Math.floor(variant/3)%3],silent:variant%5<2,targetSpeed:[-11,-3,-0,.75,3,12][variant%6],
      repair:0,hull:[0,60,100][Math.floor(variant/2)%3],flood:variant%7===0?8:0,
      fuelLeak:variant%11===0?1:0,fuelFire:variant%13===0?1:0,water:variant%5===0?6:0,
    });
    s.systems.crew=variant%9===0?0:100;
    s.systems.sonar=variant%6===0?94:100;
    if(variant%11===0)Object.defineProperty(s.home,'__proto__',{enumerable:true,value:{fixture:true}});
    const readings=readingsOf(s),plant={...readings.plant,battery:variant%7===0?0:100,generator:variant%3===0?0:90};
    rememberReadings(s,{...readings,plant});
    const page={state:s,view,context:()=>({view,paused:false,modal:false}),toast:text=>output.push(['toast',text]),updateUI:()=>output.push(['ui'])};
    useElmSimulation({act:(_s,action)=>{output.push(['worker',action]);return Promise.resolve(null);}});
    try {
      const actions=pageActions(page);
      switch(method){
        case 'toggle':actions.boatOrders.engine.run();break;
        case 'choose':actions.propulsionOrders.engine.run(['diesel','electric','unknown'][variant%3]);break;
        case 'routing':actions.routeDieselPower(['charge','drive','assist','toString'][variant%4]);break;
        case 'silent':actions.silent();break;
        case 'forcedSilent':actions.boatOrders.silent.run();break;
        case 'repair':actions.assignDamageControl();break;
        case 'clear':actions.chartOrders.clear.run();break;
        case 'home':actions.chartOrders.home.run();break;
        case 'approach':actions.operationOrders.approach.run();break;
        case 'hold':actions.operationOrders.hold.run();break;
      }
      traces.push([method,output,s.engine,s.silent,s.dieselMode,s.repair,s.route,s.targetSpeed,s.targetDepth,
        s.route===s.home,s.route===null?null:Object.hasOwn(s.route,'__proto__')]);
    }finally{
      useElmSimulation(null);
    }
  }
  return traces;
}

test('live engine, quiet running, repair and route orders preserve their previous effects',()=>{
  const trace=boatActionTrace({createGame,pageActions,useElmSimulation,readingsOf,rememberReadings});
  assert.equal(trace.length,480);
  assert.equal(createHash('sha256').update(exactJson(trace)).digest('hex'),"4a21bec66d11f44bee5947c7e09c0712501f457d3957b6403cc098db8a913632");
});
