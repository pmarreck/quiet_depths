import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGame} from './elm-sim.mjs';
import {pageActions} from '../src/page-actions.js';
import {useElmSimulation} from '../src/simulation.js';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';
import {exactJson} from '../src/play-recording.js';

async function stationTrace({createGame,pageActions,useElmSimulation,readingsOf,rememberReadings}){
  const traces=[], methods=['mast','photo','ping','zoom','launch','run','recon'];
  for(let i=0;i<448;i++){
    const method=methods[i%methods.length],variant=Math.floor(i/methods.length);
    const s=createGame(['recon','survey'][Math.floor(variant/3)%2],i+42);
    const output=[],view=['scope','drone','tower','chart'][variant%4];
    const live=variant%6!==0,enabled=variant%10!==0,accepted=variant%7!==0;
    const readings=readingsOf(s);
    rememberReadings(s,{...readings,feeds:{...readings.feeds,scope:live,tower:live,drone:live},
      equipment:{...readings.equipment,outputs:{...readings.equipment.outputs,periscope:enabled?1:0,sonar:enabled?1:0}},
      optics:{scopeWashed:variant%3===0},recon:{...readings.recon,settled:variant%4===0}});
    s.depth=[0,15,15.00001,100,100.00001][variant%5];
    s.scope=variant%5<2;s.photoCooldown=[0,0,.25,4][Math.floor(variant/5)%4];
    s.heading=358+variant%6;s.scopeAngle=4+variant%9;
    s.difficulty.satellite=variant%7!==0;
    const target={...s.contacts[0],id:'chosen',side:[undefined,'friendly','hostile'][variant%3],identified:variant%5<3,military:variant%2===0};
    s.contacts=[target];
    const methodsForPage={
      state:s,view,zoom:[1,2.5,9][variant%3],zooms:{},chart:{zoom:[.5,1,3][variant%3],reconArea:null},
      selected:variant%11===0?null:target.id,galleryKey:'before',
      context:()=>({view:methodsForPage.view,paused:variant%13===0,modal:variant%17===0}),
      sound:{tone:tone=>output.push(['tone',tone])},loop:{presentationSeconds:1.3},
      vp:{getBoundingClientRect:()=>({width:800,height:600})},
      scene:{resize:(...a)=>output.push(['resize',...a]),render:(_s,...a)=>output.push(['render',...a]),clear:()=>output.push(['clear'])},
      photoWrites:{expose:async(_s,metadata)=>{output.push(['expose',metadata]);return accepted?{source:metadata.source}:null;},settled:async()=>{}},
      setRate:rate=>output.push(['rate',rate]),toast:text=>output.push(['toast',text]),updateUI:()=>output.push(['ui']),
      persist:()=>output.push(['save']),closeDrawer:()=>output.push(['closeDrawer']),openDrawer:name=>output.push(['openDrawer',name]),
      setView:async value=>{methodsForPage.view=value;output.push(['view',value]);},
    };
    useElmSimulation({act:(_s,command)=>{
      output.push(['worker',command]);
      if(command.kind==='orderScope')s.scope=command.raised;
      if(command.kind==='dronePhotograph')return Promise.resolve({text:'Survey camera'});
      return Promise.resolve(accepted);
    }});
    try{
      const actions=pageActions(methodsForPage);
      switch(method){
        case 'mast':actions.scopeToggle();break;
        case 'photo':actions.takePhoto();break;
        case 'ping':actions.doPing();break;
        case 'zoom':actions.changeZoom([.5,1.3,10,NaN][variant%4]);break;
        case 'launch':actions.launchSelected();break;
        case 'run':actions.torpedoOrders.run.run([0,100,1050,60000,-0][variant%5]);break;
        case 'recon':await actions.beginReconArea();break;
      }
      await actions.settlePhotos();
      await Promise.resolve();
      traces.push([method,output,s.scope,s.photoCooldown,s.runSetting,methodsForPage.zoom,
        methodsForPage.zooms,methodsForPage.reconPlacement,methodsForPage.chart.zoom,methodsForPage.galleryKey]);
    }finally{
      useElmSimulation(null);
    }
  }
  return traces;
}

test('the live mast, cameras, sonar and chart preserve their previous station effects',async()=>{
  const trace=await stationTrace({createGame,pageActions,useElmSimulation,readingsOf,rememberReadings});
  assert.equal(trace.length,448);
  assert.equal(createHash('sha256').update(exactJson(trace)).digest('hex'),"0f1d1392326d66d723a4c5ff86c983cbab5110ae53bbd4d8be8956cf87933969");
});
