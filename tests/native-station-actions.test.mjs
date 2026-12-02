import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from './elm-sim.mjs';
import {pageActions} from '../src/page-actions.js';
import {useElmSimulation} from '../src/simulation.js';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';
import * as THREE from '../vendor/three.module.js';

test('sonar transmission and aim use the current profile and observed target', () => {
  const patrol=createGame('recon',43), readings=readingsOf(patrol), effects=[];
  const contact={id:'target',range:30,fix:{vx:NaN,vy:-3}};
  const air={id:'target',heading:375,speed:42,x:45,y:60,altitude:70};
  patrol.contacts=[contact];
  patrol.aircraft=[air];
  const update=(visible,estimate)=>rememberReadings(patrol,{
    ...readings,gunTargets:visible?[{id:'target',aircraft:true,name:'Plane',meters:70}]:[],
    contactDisplay:{...readings.contactDisplay,affiliations:[{
      id:contact.id,label:'HOSTILE',sonar:{bearing:0,range:30},estimate,
    }]},
  });
  const page={state:patrol,gunTarget:'target',instrument:'scribbler',
    selectedProfiles:{scribbler:'detail'},persist:()=>effects.push('save')};
  const action=pageActions(page);
  useElmSimulation({act:(_s,order)=>{effects.push(order);return Promise.resolve();}});
  try {
    patrol.imagers.scribbler=null;
    action.sonarCommands.transmit.run();
    assert.equal(patrol.imagers.scribbler,'detail');
    action.sonarCommands.transmit.run();
    assert.equal(patrol.imagers.scribbler,null);
    page.instrument='bearings';
    action.sonarCommands.transmit.run();
    update(true,null);
    action.gunToolOrders.aim.run();
    const estimate={x:2,y:8,major:1,minor:1,angle:0,age:2,hasFix:true};
    update(false,estimate);
    action.gunToolOrders.aim.run();
    contact.range=0;
    action.gunToolOrders.aim.run();
    contact.range=1;
    update(false,null);
    action.gunToolOrders.aim.run();
    const angle=air.heading*Math.PI/180;
    assert.deepEqual(effects,[
      'save','save',
      {kind:'aimGunAt',...air,vx:Math.sin(angle)*air.speed,vy:Math.cos(angle)*air.speed},
      {kind:'aimGunAt',x:2,y:8,vx:0,vy:-3,altitude:2},
    ]);
  } finally {
    useElmSimulation(null);
  }
});

function camera(contextAvailable, render) {
  const scene=new THREE.Scene(),water=new THREE.Mesh();
  scene.add(water);
  const renderer={
    getContext:()=>({isContextLost:()=>!contextAvailable()}),
    getRenderTarget:()=>null,getClearColor:out=>out,getClearAlpha:()=>1,
    getViewport:out=>out,getScissor:out=>out,getScissorTest:()=>false,
    setRenderTarget(){},setClearColor(){},setViewport(){},setScissor(){},setScissorTest(){},
    clear(){},render,readRenderTargetPixels(_target,_x,_y,_w,_h,bytes){bytes[3]=255;},
  };
  return {THREE,scene,water,renderer,waterUniforms:{}};
}

test('recon evidence reuses its saved identity and retries only eligible captures',async t=>{
  const patrol=createGame('recon',71), seed=patrol.patrol.seed, effects=[];
  const packet={id:'sat-1',capturedAt:71,receivedAt:105,night:true,coverage:1,
    area:{x:120,y:-240,size:10000},sceneShips:[]};
  let now=0, available=false, probes=0, settle;
  t.mock.method(performance,'now',()=>now);
  const priorDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  t.after(()=>{
    if(priorDocument)Object.defineProperty(globalThis,'document',priorDocument);
    else delete globalThis.document;
  });
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
    const image={data:new Uint8ClampedArray(640*640*4)};
    return {
      getContext:()=>({createImageData:()=>image,getImageData:()=>image,
        putImageData(){},strokeRect(){},fillRect(){},fillText(){}}),
      toDataURL:()=> 'data:image/jpeg;base64,AA==',
    };
  }}});
  const page={
    state:patrol,galleryKey:'open',
    scene:camera(()=>{probes++;return available;},()=>effects.push('render')),
    photoWrites:{record(_patrol,metadata){
      effects.push(metadata);return new Promise(resolve=>{settle=resolve;});
    }},
    toast:text=>effects.push(text),persist:()=>effects.push('save'),
  };
  const actions=pageActions(page);
  patrol.recon={...patrol.recon,phase:'receiving',sequence:1,packet};
  actions.captureEvidence();
  assert.equal(probes,0);
  patrol.recon.phase='complete';
  patrol.photoArchive=[{reconId:packet.id,seed:String(seed),takenAt:packet.capturedAt},
    {reconId:packet.id,seed,takenAt:packet.capturedAt}];
  actions.captureEvidence();
  assert.equal(patrol.reconArchivedSequence,1);
  assert.equal(probes,0);
  patrol.recon.sequence=2;
  patrol.photoArchive.pop();
  actions.captureEvidence();
  assert.equal(probes,1);
  available=true;
  now=4999;
  actions.captureEvidence();
  assert.equal(probes,1);
  now=5000;
  actions.captureEvidence();
  const afterRender=probes;
  now=10000;
  actions.captureEvidence();
  assert.equal(probes,afterRender);
  assert.equal(patrol.reconArchivedSequence,1);
  settle({source:'satellite'});
  await Promise.resolve();
  assert.equal(patrol.reconArchivedSequence,2);
  assert.equal(page.galleryKey,'');
  assert.deepEqual(effects,[
    'render',
    {source:'satellite',image:'data:image/jpeg;base64,AA==',takenAt:71,receivedAt:105,
      caption:'CLASSIFIED · Night lights',night:true,coverage:1,area:packet.area,reconId:packet.id,
      seed,mission:patrol.mission},
    'save','Reconnaissance image archived in Photos.',
  ]);
});
