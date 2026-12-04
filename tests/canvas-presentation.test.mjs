import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawScope,drawGun,drawSonar} from '../src/page-canvas.js';
import {createGame} from './elm-sim.mjs';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';
import {exactJson} from '../src/play-recording.js';
import {renderMath} from '../src/render-math-elm.js';

test('scope, sonar and gun preserve the earlier native drawing commands',t=>{
  const pixelRatio=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio');
  t.after(()=>{
    if(pixelRatio)Object.defineProperty(globalThis,'devicePixelRatio',pixelRatio);
    else delete globalThis.devicePixelRatio;
  });
  const traces=[];
  let rotations=0;
  for(let i=0;i<384;i++){
    const method=['scope','sonar','gun'][i%3],variant=Math.floor(i/3),commands=[];
    const time=variant*17.3-5;
    globalThis.devicePixelRatio=[1,1.25,2,3][variant%4];
    const width=[0,393,591,600,1280][variant%5],height=[0,282,419,420,700][Math.floor(variant/5)%5];
    let id=0;
    const ctx=new Proxy({}, {
      get(target,key){
        if(Object.hasOwn(target,key))return target[key];
        return (...args)=>{
          if(key==='transform'){
            assert.equal(method,'sonar');
            const angle=(time*0.18)%(Math.PI*2);
            const sine=Math.sin(angle),cosine=Math.cos(angle);
            assert.deepEqual(args,[cosine,sine,-sine,cosine,0,0]);
            // The archive describes this same matrix with the earlier Canvas call.
            commands.push(['rotate',angle]);
            rotations++;
            return;
          }
          commands.push([key,...args]);
          if(key==='createRadialGradient'||key==='createConicGradient'){
            const label=++id;
            return {label,addColorStop:(...stop)=>commands.push(['stop',label,...stop])};
          }
        };
      },
      set(target,key,value){target[key]=value;commands.push(['set',key,value]);return true;},
    });
    const canvas={width:0,height:0,getBoundingClientRect:()=>({width,height}),getContext:()=>ctx};
    const state=createGame('recon',variant+21),readings=readingsOf(state);
    state.heading=[0,4,355,270,180][variant%5];state.scopeAngle=[0,1,180][variant%3];
    state.scope=variant%7!==0;state.depth=[0,15,15.00001,4,12][Math.floor(variant/3)%5];
    state.pingAge=[0,.35,7.99,8,40][Math.floor(variant/2)%5];
    state.systems.sonar=[0,10,20,48,100][Math.floor(variant/4)%5];state.torpedoTracks=[];
    const bearingRotate=state.heading+state.scopeAngle;
    state.contacts=Array.from({length:12},(_,n)=>({id:'scope-'+n,
      name:(n+variant)%7===0?undefined:['Málaga','CONTACT','FIREFLY'][n%3],label:'Contact '+n,
      kind:(n+variant)%9===0?'sub':'merchant',identified:(n+variant)%3!==0,age:[0,2.5,3,3.0001][(n+variant)%4],
      confidence:.55+n*.03,bearing:bearingRotate+[0,-.1,.1,-.1,2,-2,18,19,19.0001,90,180,0][n],
      range:n*310+150,side:n%2?'friendly':undefined,probableSide:n%2?undefined:'hostile',
    }));
    rememberReadings(state,{...readings,equipment:{...readings.equipment,outputs:{...readings.equipment.outputs,sonar:state.systems.sonar>=20?1:0}},
      optics:{scopeWashed:variant%11===0},contactDisplay:{...readings.contactDisplay,
        affiliations:state.contacts.map((q,n)=>({id:q.id,label:n%2?'FRIENDLY':'PROBABLE HOSTILE',estimate:null,
          sonar:{bearing:q.bearing,range:n%3?q.range:null}})),
      },
    });
    const scene={state,instrument:'bearings',sonarRange:3000,selected:state.contacts[variant%12].id,
      presentationSeconds:variant*1.35,reducedMotion:variant%2===0,zoom:[1,1.1,1.5,2,5,8][variant%6]};
    if(method==='scope')drawScope(canvas,scene);
    else if(method==='sonar')drawSonar(canvas,variant%2===0,time,scene);
    else drawGun(canvas);
    traces.push([method,width,height,canvas.width,canvas.height,commands]);
  }
  assert.equal(traces.length,384);
  assert.ok(rotations>0,'the sonar sweep applies rotation matrices');
  assert.equal(createHash('sha256').update(exactJson(traces)).digest('hex'),
    '81d1f4d81bb159aa1c1049533fd81db6a5978f2ba020f3802c92f23b1ebbcb9c');
});

test('the chart grid keeps its pixels at every spacing threshold',()=>{
  for(const zoom of [.25,.5999,.6,5.9999,6,23.9999,24,79.9999,80,128]){
    for(const offset of [-129000.45,0,97324.53]){
      const topLeft={x:offset-201.5,y:offset+100.25},bottomRight={x:offset+340.29,y:offset-200.1};
      const center={x:480.5,y:200.25},scale=zoom*.03;
      const step=zoom<.6?5000:zoom<6?1000:zoom<24?250:zoom<80?100:25;
      const vertical=[],horizontal=[];
      for(let x=Math.floor(topLeft.x/step)*step;x<bottomRight.x;x+=step)vertical.push(center.x+x*scale);
      for(let y=Math.floor(bottomRight.y/step)*step;y<topLeft.y;y+=step)horizontal.push(center.y-y*scale);
      assert.deepEqual(renderMath({operation:'canvasPresentation',kind:'chartGrid',zoom,topLeft,bottomRight,center,scale}),
        {vertical,horizontal,step});
    }
  }
});
