import {controls as elmControls} from './elm-modules.mjs';
const {feedActive}=elmControls;
import {call,createGame,step,deployDrone,save,restore} from './elm-sim.mjs';
import {bearing} from '../src/mechanics.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {seeded} from './sim-harness.mjs';
import {exactJson} from '../src/play-recording.js';
import * as stationGeometry from '../src/station-geometry.js';
import * as helm from '../src/controls.js';
import {rememberReadings} from '../src/worker-readings.js';
import * as THREE from '../vendor/three.module.js';
import {relativeBearing,scopeBearing,setHelmOrder,applyHelmKeys,steerDrone,droneCameraPitch,cameraEuler,chartTransform,chartWorldAt,panChart,zoomChart} from '../src/controls.js';
const shortcutTable=input=>call('shortcuts.settings',input??null).active;
const actionForKey=(table,code,view)=>(view==='drone'?table.rov:table.sub)[code];
const live={view:'scope',paused:false,modal:false};
test('submarine keyboard orders change requests, never teleport actual controls',()=>{
 const s=createGame(),before={heading:s.heading,depth:s.depth,speed:s.speed};
 applyHelmKeys(s,live,new Set(['KeyW','KeyD','KeyC']),.2);
 assert.ok(s.targetSpeed>before.speed);assert.ok(s.targetHeading>before.heading);assert.ok(s.targetDepth>before.depth);
 assert.deepEqual({heading:s.heading,depth:s.depth,speed:s.speed},before);
 s.scope=false;step(s,1);assert.ok(s.heading>before.heading&&s.heading<=before.heading+1.7+1e-9);assert.ok(s.depth>before.depth&&s.depth<=before.depth+.7+1e-9);assert.ok(s.speed>before.speed&&s.speed<=before.speed+.35+1e-9);
});
test('paused, modal and terminal controls cannot change orders',()=>{
 for(const context of [{...live,paused:true},{...live,modal:true}]){const s=createGame(),before=save(s);applyHelmKeys(s,context,new Set(['KeyW','KeyD','Space','KeyC']),.2);for(const axis of ['heading','depth','speed'])assert.equal(setHelmOrder(s,context,axis,90),false);assert.equal(save(s),before);}
 const s=createGame();s.status='won';assert.equal(setHelmOrder(s,live,'heading',90),false);
});
test('space requests shallower water; C requests deeper; limits hold',()=>{
 const s=createGame();applyHelmKeys(s,live,new Set(['Space']),.2);assert.ok(s.targetDepth<12);applyHelmKeys(s,live,new Set(['KeyC']),.4);assert.ok(s.targetDepth>12);
 for(let i=0;i<1000;i++)applyHelmKeys(s,live,new Set(['Space','KeyS']),.2);assert.equal(s.targetDepth,0);assert.equal(s.targetSpeed,-4);
});
test('inactive optics and drone cannot provide feeds; drone helm cannot change the sub',()=>{
 const s=createGame();s.scope=false;assert.equal(feedActive(s,'scope'),false);s.scope=true;s.depth=30;assert.equal(feedActive(s,'scope'),false);assert.equal(feedActive(s,'drone'),false);
 const ctx={...live,view:'drone'};assert.equal(setHelmOrder(s,ctx,'heading',90),false);s.speed=s.targetSpeed=0;assert.ok(deployDrone(s));assert.equal(feedActive(s,'drone'),true);
 const h=s.heading,v=s.speed,d=s.depth;applyHelmKeys(s,ctx,new Set(['rovPitchDown','rovRight','rovFaster']),.2);assert.equal(s.heading,h);assert.equal(s.speed,v);assert.equal(s.depth,d);assert.ok(s.drone.targetSpeed>0);assert.notEqual(s.drone.targetHeading,s.drone.heading);assert.ok(s.drone.nosePitch<0);
 const heading=s.drone.heading;step(s,.25);assert.ok(Math.abs(relativeBearing(s.drone.heading,heading))<=3.01);assert.notEqual(s.drone.speed,s.drone.targetSpeed);
});
test('dragging the ROV feed steers only the ROV and keeps its separate speed order',()=>{
 const s=createGame();
 s.speed=s.targetSpeed=0;
 assert.ok(deployDrone(s));
 const context={...live,view:'drone'},d=s.drone;
 d.heading=d.targetHeading=358;
 const boatOrders=[s.targetHeading,s.targetDepth,s.targetSpeed],startDepth=d.depth;
 assert.equal(setHelmOrder(s,context,'speed',2.5),true);
 steerDrone(s,context,50,40);
 assert.ok(d.targetHeading<90,'a right drag turns starboard through north');
 assert.ok(d.nosePitch<0,'a down drag pitches the nose toward the seabed');
 assert.deepEqual([d.heading,d.depth,d.speed],[358,startDepth,0]);
 assert.equal(d.targetSpeed,2.5);
 steerDrone(s,context,-50,-40);
 assert.ok(Math.abs(d.targetHeading-358)<1e-9);
 assert.ok(Math.abs(d.targetDepth-startDepth)<1e-9);
 assert.ok(Math.abs(d.nosePitch)<1e-9);
 steerDrone(s,context,0,-99999);
 assert.equal(d.nosePitch,60);
 assert.deepEqual([s.targetHeading,s.targetDepth,s.targetSpeed],boatOrders);
 for(const blocked of [live,{...context,paused:true},{...context,modal:true}]){
  const before=save(s);
  steerDrone(s,blocked,40,40);
  assert.equal(save(s),before);
 }
 d.mode='return';
 const before=save(s);
 steerDrone(s,context,40,40);
 assert.equal(save(s),before);
});
test('ROV keyboard and swipes use the same inversion, hover attitude, thrust and all-stop',()=>{
 for(const inverted of [false,true]){
  const s=createGame('survey',47);s.speed=s.targetSpeed=0;assert.ok(deployDrone(s));
  const d=s.drone,ctx={...live,view:'drone',invertRovPitch:inverted},keys=shortcutTable();
  const press=(...codes)=>applyHelmKeys(s,ctx,new Set(codes.map(code=>actionForKey(keys,code,'drone'))),.5);
  const depth=d.depth,heading=d.heading,subOrders=[s.targetDepth,s.targetHeading,s.targetSpeed];
  press('KeyW','KeyA');const up=d.nosePitch;assert.ok(inverted?up<0:up>0);assert.equal(d.targetHeading,(heading+350)%360);
  press('KeyS','KeyD');assert.ok(Math.abs(d.nosePitch)<1e-8);assert.ok(Math.abs(d.targetHeading-heading)<1e-8);
  steerDrone(s,ctx,0,-60);assert.ok(Math.abs(d.nosePitch-up)<1e-8);
  step(s,.5);assert.equal(d.depth,depth);assert.equal(d.speed,0);
  press('ArrowUp');step(s,2);assert.ok(inverted?d.depth>depth:d.depth<depth);
  press('Space','ArrowUp');assert.equal(d.targetSpeed,0);assert.equal(d.targetHeading,d.heading);assert.equal(d.targetDepth,d.depth);assert.equal(d.nosePitch,up);
  step(s,3);assert.equal(d.speed,0);press('ArrowDown');assert.ok(d.targetSpeed<0);
  assert.deepEqual([s.targetDepth,s.targetHeading,s.targetSpeed],subOrders);
  assert.equal(restore(save(s)).drone.nosePitch,up);
  const old=JSON.parse(save(s));delete old.drone.nosePitch;assert.equal(restore(JSON.stringify(old)).drone.nosePitch,null);
 }
});
test('ROV shortcuts can be remapped independently and legacy shared choices survive',()=>{
 const base=shortcutTable(),custom=shortcutTable({...base.bindings,rovPitchUp:'KeyI',rovLeft:'KeyQ'});
 assert.equal(actionForKey(custom,'KeyW','scope'),'KeyW');assert.equal(actionForKey(custom,'KeyW','drone'),undefined);
 assert.equal(actionForKey(custom,'KeyI','drone'),'rovPitchUp');assert.equal(actionForKey(custom,'KeyQ','drone'),'rovLeft');
 const bindings=Object.entries(base.bindings).map(([action,key])=>({action,key}));
 assert.ok(call('shortcuts.assignment',{bindings,action:'rovFaster',key:'KeyC'}).changed);
 assert.deepEqual(call('shortcuts.assignment',{bindings,action:'rovFaster',key:'KeyF'}),{changed:null,status:'F is already assigned to Photograph.'});
 const migrated=shortcutTable({KeyF:'ArrowUp',KeyW:'KeyI'});
 for(const view of ['scope','drone'])assert.equal(actionForKey(migrated,'ArrowUp',view),'KeyF');
 assert.equal(actionForKey(migrated,'KeyI','scope'),'KeyW');assert.equal(actionForKey(migrated,migrated.bindings.rovFaster,'drone'),'rovFaster');
 assert.deepEqual(shortcutTable(migrated.bindings),migrated);
});
test('the ROV feed tilts in the direction of vertical movement and levels out when stopped',()=>{
 const level=droneCameraPitch(0);
 assert.ok(droneCameraPitch(1)<level);
 assert.ok(droneCameraPitch(-1)>0);
 assert.ok(Math.abs(droneCameraPitch(5))<Math.PI/4);
});
test('periscope bearing follows the hull while preserving its relative angle',()=>{
 const s=createGame();s.scopeAngle=155;const a=scopeBearing(s);s.heading=(s.heading+37)%360;assert.equal(relativeBearing(scopeBearing(s),a),37);assert.equal(s.scopeAngle,155);
});
test('every azimuth retains upright camera orientation (external matrix oracle)',()=>{
 for(let h=0;h<720;h++){const p=cameraEuler(h,-.012,.004),camera=new THREE.PerspectiveCamera();camera.rotation.set(p.x,p.y,p.z,p.order);const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),forward=new THREE.Vector3();camera.getWorldDirection(forward);assert.ok(up.y>.99,`up at ${h}`);assert.ok(forward.y<0,`pitch at ${h}`);assert.ok(Math.abs(forward.x-Math.sin(h*Math.PI/180)*Math.cos(.012))<.0001);}
});
test('heading-up sonar bearings rotate with the boat and preserve relative geometry',()=>{
 for(let h=0;h<360;h++){assert.equal(relativeBearing(h,h),0);assert.equal(relativeBearing((h+90)%360,h),90);assert.equal(relativeBearing((h+180)%360,h),180);assert.equal(relativeBearing((h+270)%360,h),270);}
});
test('chart world/screen round trips, pan and cursor-anchored zoom (metamorphic)',()=>{
 const boat={x:140,y:-890},chart={x:0,y:0,zoom:1,follow:true},w=800,h=600;
 for(const zoom of [.25,1,3,6]){chart.zoom=zoom;const t=chartTransform(chart,w,h,boat);for(const p of [{x:0,y:0},{x:3000,y:-2400}]){const screen={x:t.cx+p.x*t.scale,y:t.cy-p.y*t.scale};const back=chartWorldAt(chart,screen.x,screen.y,w,h,boat);assert.ok(Math.hypot(back.x-p.x,back.y-p.y)<1e-8);}}
 const cursor={x:231,y:193},before=chartWorldAt(chart,cursor.x,cursor.y,w,h,boat);zoomChart(chart,.5,cursor.x,cursor.y,w,h,boat);const after=chartWorldAt(chart,cursor.x,cursor.y,w,h,boat);assert.ok(Math.hypot(before.x-after.x,before.y-after.y)<1e-8);assert.equal(chart.follow,false);
 const t=chartTransform(chart,w,h,boat);panChart(chart,50,-30,w,h,boat);const q=chartTransform(chart,w,h,boat);assert.ok(Math.abs(q.cx-t.cx-50)<1e-8);assert.ok(Math.abs(q.cy-t.cy+30)<1e-8);
});
test('extraction requires surfacing inside the pickup circle',()=>{
 const s=createGame();s.phase='extract';s.x=s.home.x;s.y=s.home.y;s.depth=s.targetDepth=12;s.speed=s.targetSpeed=0;step(s,.25);assert.equal(s.status,'patrol');s.depth=s.targetDepth=0;step(s,.25);assert.equal(s.status,'won');
});
test('legacy saves gain drone orders and a hull-relative scope without losing the patrol',()=>{
 const s=createGame();delete s.scopeAngle;for(const k of ['speed','targetSpeed','targetDepth','targetHeading'])delete s.drone[k];const old=JSON.stringify(s),r=restore(old);assert.ok(r);assert.equal(r.scopeAngle,0);assert.equal(r.drone.targetSpeed,0);assert.equal(r.drone.targetDepth,r.drone.depth);assert.equal(r.drone.targetHeading,r.drone.heading);
});
test('drone inertia and orders preserve time batching invariance',()=>{
 for(const dt of [1,5,20]){const a=createGame();a.scope=false;a.speed=a.targetSpeed=0;assert.ok(deployDrone(a));a.drone.targetHeading=20;a.drone.targetSpeed=8;a.drone.targetDepth=45;const b=structuredClone(a);step(a,dt);for(let i=0;i<dt*4;i++)step(b,.25);for(const k of ['x','y','speed','heading','depth','battery'])assert.ok(Math.abs(a.drone[k]-b.drone[k])<1e-8,k);}
});

function stationGeometryTrace(api, random) {
  const views=['scope','tower','gun','chart','orbit','drone','sonar','photos','unknown'];
  const special=[0,-0,360,-360,359.999,NaN,Infinity,-Infinity];
  const samples=Array.from({length:1600},(_,i)=>{
    const w=[320,800,1024,430,i%23===0?0:288][i%5],h=[640,600,768,932,675][i%5];
    const chart={x:(random()-.5)*9000,y:(random()-.5)*9000,zoom:[.25,1.2,4,64,128][i%5],follow:i%2===0,reconArea:{size:10000}};
    const boat={x:(random()-.5)*1500,y:(random()-.5)*1500,heading:i<8?special[i]:random()*360,towerPitch:.25,scopeAngle:(random()-.5)*1800};
    const x=w*(.12+random()*.75),y=h*(.2+random()*.62),dx=(random()-.5)*300,dy=(random()-.5)*300;
    const orbit={yaw:(random()-.5)*30,pitch:(random()-.5)*2.56,distance:[8,18,37,75,120][i%5],focus:{...boat}};
    const panned={...chart},zoomed={...chart},turned={...orbit};
    api.panChart(panned,dx,dy,w,h,boat);
    api.zoomChart(zoomed,[.02,.5,1,1.4,12][i%5],x,y,w,h,boat);
    api.orbitDrag(turned,dx,dy);
    return {
      heading:api.wrapHeading(boat.heading),
      scope:api.scopeBearing(boat),
      relative:api.relativeBearing(boat.heading+100,boat.heading),
      viewLimit:api.opticalZoomLimit(views[i%views.length]),
      fov:api.orbitVerticalFov(w/h),
      initial:api.initialOrbit(boat),
      stored:api.stationOrbit(i%13===0?null:orbit),
      camera:api.cameraEuler(boat.heading,orbit.pitch,-0),
      transformed:api.chartTransform(chart,w,h,boat),
      picked:api.chartWorldAt(chart,x,y,w,h,boat),
      panned,zoomed,turned,
      pointer:api.pointerHeading(x,y,w,h,boat.heading),
    };
  });
  return {samples,limits:api.orbitLimits};
}

test('station geometry preserves exact chart, optics, orbit and compass coordinates',()=>{
 const trace=stationGeometryTrace(stationGeometry,seeded(237));
 assert.equal(trace.samples.length,1600);
 // Only invalid input angles changed. Check both rotations directly, then
 // reconstruct the original trace so that every other value stays pinned.
 for (const [index, heading] of [[5, NaN], [6, Infinity], [7, -Infinity]]) {
   const {initial, camera} = trace.samples[index];
   assert.equal(initial.yaw, 0);
   assert.equal(camera.y, -0);
   initial.yaw = (heading + 146) * Math.PI / 180;
   camera.y = -(((heading % 360 + 360) % 360) * Math.PI / 180);
 }
 assert.equal(createHash('sha256').update(exactJson(trace)).digest('hex'),'1ab616bdd027bc938570191ae2ef15f6909e520f63faa59b0ff78c7450cf3492');
});

function helmOrderTrace(api, random, readings) {
  const keys=['KeyW','KeyS','KeyA','KeyD','KeyC','Space','rovPitchUp','rovPitchDown','rovLeft','rovRight','rovFaster','rovSlower','rovStop','Other'];
  const choose=values=>values[Math.floor(random()*values.length)];
  const range=(lo,hi)=>lo+(hi-lo)*random();
  const values=[NaN,-0,0,Infinity,-Infinity,280,360];
  return Array.from({length:1728},(_,i)=>{
    const signedOrder=()=>i%11===0?choose(values):range(-700,800);
    const status=i%17===0?'won':i%43===0?'lost':'patrol';
    const remote=i%13!==0, view=i%3===0?'drone':i%3===1?'scope':choose(['chart','orbit','tower','gun','photos','sonar',undefined]);
    const context={view,paused:i%19===0,modal:i%23===0,invertRovPitch:i%2===1};
    const s={
      status,heading:range(0,360),scopeAngle:range(-900,900),scopeSteerBearing:range(-180,540),
      targetHeading:range(-80,440),targetDepth:range(-3,280),targetSpeed:range(-4,17),
      route:i%3===0?null:{x:64,y:-14,radius:40},silent:i%2===1,
      drone:{
        mode:remote?'remote':choose(['return','stowed','lost']),nosePitch:i%5===0?null:range(-60,60),
        heading:range(0,360),depth:range(0,280),verticalSpeed:range(-2,2),
        targetHeading:range(-20,420),targetDepth:range(0,280),targetSpeed:range(-3,10),
      },
    };
    const electrical={blackout:i%7===0,critical:i%7===0,repairable:i%7===0};
    const feeds={orbit:i%2===0,scope:i%4!==0,tower:i%3!==0,gun:i%5!==0,drone:remote};
    api.rememberReadings(s,{...readings,electrical,feeds});
    const active=api.canIssue(s,context);
    const selected=api.helmFor(s,view)===s.drone;
    const visible=api.feedActive(s,view);
    const input=i%2===0?new Set(keys.filter(()=>random()<.3)):new Set([choose(keys),choose(keys)]);
    const before={
      set:api.setHelmOrder(s,context,choose(['heading','depth','speed','unknown']),signedOrder()),
      align:api.alignScope(s,context,choose(['center','helm-to-scope','unknown'])),
      nudge:api.nudgeHelm(s,context,signedOrder()),
    };
    api.applyHelmKeys(s,context,input,i%11===0?choose(values):range(0,.4));
    const afterKeys=structuredClone(s);
    api.steerDrone(s,context,signedOrder(),signedOrder());
    return {active,selected,visible,before,afterKeys,s};
  });
}

test('pilot requests preserve helm, scope and ROV orders across input and power states',()=>{
 const trace=helmOrderTrace({...helm,rememberReadings},seeded(267),call('sim.readings',createGame()));
 assert.equal(trace.length,1728);
 assert.equal(createHash('sha256').update(exactJson(trace)).digest('hex'),'de9732af54e8c48e23c33d46635d244e4ef9e34c856ae4219e52696a0ae79d7e');
});
