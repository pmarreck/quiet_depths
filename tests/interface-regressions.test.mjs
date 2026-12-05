import {pageSource} from './page-source.mjs';
import {call,createGame,save,restore,freshShip,heardContact,refreshReadings} from './elm-sim.mjs';
import * as elmModules from './elm-modules.mjs';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';
const {launchTorpedo}=elmModules.combat;
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as controls from '../src/controls.js';
import * as environment from '../src/environment.js';
import * as uiGeometry from '../src/ui.js';
import {patrolNotices} from './notice-reading-fixture.mjs';
import {sonarReading} from './contact-display-fixture.mjs';
import {countContactRowReads} from './contact-row-probe.mjs';
import {readFile} from 'node:fs/promises';

test('every mission picker port has a browser adapter in the declared direction',async()=>{
 const elm=await readFile(new URL('../elm/MissionPicker.elm',import.meta.url),'utf8');
 const js=await pageSource();
 const declared=[...elm.matchAll(/^port (\w+)\s*:\s*(.+)$/gm)].map(([,name,signature])=>{
  const type=/\b(Cmd|Sub) msg$/.exec(signature);
  assert.ok(type,'unrecognized port signature for '+name);
  return name+'.'+(type[1]==='Cmd'?'subscribe':'send');
 });
 // The page uses some ports itself, and hands the rest to src/page-saves.js (slots and
 // transfers) and src/page-keys.js (the pause key).
 const saves=(await Promise.all(['page-saves.js','page-keys.js'].map(file=>readFile(new URL('../src/'+file,import.meta.url),'utf8')))).join('\n');
 const handed=[...js.matchAll(/\b(\w+):missionPicker\.ports\.(\w+)\b/g)].flatMap(([,key,name])=>{
  assert.equal(key,name,'handed under its own name');
  const actions=[...saves.matchAll(new RegExp('\\bports\\.'+name+'\\.(\\w+)\\(','g'))].map(m=>name+'.'+m[1]);
  assert.ok(actions.length>0,name+' is used where it is handed');
  return actions;
 });
 const used=[...[...js.matchAll(/\bmissionPicker\.ports\.(\w+)\.(\w+)\(/g)].map(([,name,action])=>name+'.'+action),...handed];
 assert.ok(declared.length>0);
 assert.deepEqual(new Set(used),new Set(declared));
});

test('refreshing stable contact rows takes linear key reads',async()=>{
 const config=JSON.parse(await readFile(new URL('../profiling.json',import.meta.url)));
 const {sizes,bounds}=config.cases.find(c=>c.name==='contact_rows');
 const samples=sizes.map(size=>countContactRowReads(size,1972));
 assert.ok(samples[0]>0&&sizes.length>=3);
 for(let i=1;i<sizes.length;i++){
  assert.equal(sizes[i],2*sizes[i-1]);
  const growth=samples[i]/samples[i-1];assert.ok(growth>=bounds[0]&&growth<=bounds[1]);
 }
});

test('sonar circles leave room for headers and bearing labels on short and tall screens',()=>{
 assert.equal(typeof uiGeometry.sonarLayout,'function');
 for(const [w,h] of [[320,242],[393,524],[662,221],[600,480],[800,650]]){
  const p=uiGeometry.sonarLayout(w,h,false);assert.ok(p.radius>=40);assert.ok(p.cx-p.radius-20>=0&&p.cx+p.radius+20<=w);assert.ok(p.cy-p.radius-20>=55);assert.ok(p.cy+p.radius+20<=h);
 }
 const tall=uiGeometry.sonarLayout(479,648);
 assert.ok(tall.radius*2>=400,'use the width available beside the unfolded portrait helm');
 assert.ok(tall.cx-tall.radius>=32,'reserve room for three-digit bearings');
});

test('hydrophone peaks wrap across the bow and stay inside the trace',()=>{
 const level=uiGeometry.hydrophoneStrength;
 assert.equal(level([],90),0);
 assert.equal(level([90],90),1);
 assert.ok(level([90],0)<.01);
 assert.equal(level([359],0),level([359],360));
 assert.equal(level([90,90],90),1);
});

test('compiled hydrophone traces preserve the native peaks and every canvas sample',()=>{
 const wraps=(angle,bearing)=>(angle-bearing+540)%360-180;
 const original=(angles,bearing)=>Math.min(1,angles.reduce((sum,angle)=>
  sum+Math.exp(-((wraps(angle,bearing)/4.5)**2)),0));
 const angles=Array.from({length:46},(_,i)=>i*63.157%360-180);
 angles.push(-540,-360,-180,-1e-12,0,360-1e-12,360,540,720);
 for(const contacts of [[],angles.slice(0,1),angles.slice(0,12),angles,[NaN],[Infinity,-Infinity]]){
  for(const bearing of [-180,0,1e-12,90,359.99,360])
   assert.equal(uiGeometry.hydrophoneStrength(contacts,bearing),original(contacts,bearing));
  for(const [width,height,time] of [[2,2,0],[169.5,34,138.2],[393,107,-1],[800,290.5,371],[1920,100,0]]){
   const expect=[];
   for(let x=0;x<=width;x+=2){
    const noise=Math.sin(x*1.53+time*3)*Math.sin(x*.31+time*1.4);
    expect.push(height*(.78+.1*noise-.68*original(contacts,x/width*360)));
   }
   assert.deepEqual(uiGeometry.hydrophoneTrace(contacts,width,height,time),expect);
  }
 }
 for(const angle of [-123-1e-12,-123,-123+1e-12,123-1e-12,123,123+1e-12])
  assert.equal(uiGeometry.hydrophoneStrength([angle],0),original([angle],0));
});

test('patrol notices reflect simultaneous current conditions and retire individually',()=>{
 const s=createGame('recon',341);
 Object.assign(s,{time:60,depth:270,alert:70,repair:5,flood:2,lightning:[{x:s.x,y:s.y+1000,time:57}]});
 s.airSupport.status='arming';s.airSupport.launchAt=65;
 // The fixture edits pressure inputs directly and later uses partial aircraft.
 // Refresh that reading through Elm without decoding an unrelated fake aircraft.
 const notices=()=>{
  rememberReadings(s,{...readingsOf(s),pressure:{depthLimit:elmModules.pressure.depthLimit(s),level:elmModules.pressure.pressureLevel(s)}});
  return patrolNotices(s,true,false);
 },ids=()=>notices().map(n=>n.id);
 assert.deepEqual(ids(),['pressure','flood','repair','detection','air','lightning']);
 assert.equal(notices()[0].critical,true);assert.match(notices()[4].text,/5 s/);
 s.airSupport.status='airborne';s.aircraft=[{hull:100,phase:'search'}];assert.equal(notices()[4].text,'Aircraft airborne');
 s.aircraft[0].phase='return';s.time=63;assert.deepEqual(ids(),['pressure','flood','repair','detection']);
 s.depth=30;s.alert=0;s.repair=0;s.flood=0;assert.deepEqual(ids(),[]);
 s.status='lost';s.flood=2;assert.deepEqual(ids(),[]);
});

test('a slider stop detent preserves slow orders beyond half a knot and leaves actual motion alone',()=>{
 const s=createGame('recon',4);s.drone.mode='remote';
 for(const view of ['scope','drone']){
  const vehicle=controls.helmFor(s,view);vehicle.speed=2;
  for(const value of [-.6,-.5,-.1,0,.1,.5,.6]){
   assert.ok(controls.setHelmOrder(s,{view},'speed',call('powerPlant.throttleDetent',value)));
   assert.equal(vehicle.targetSpeed,Math.abs(value)<=.5?0:value);assert.equal(vehicle.speed,2);
  }
  assert.ok(controls.setHelmOrder(s,{view},'speed',.1));assert.equal(vehicle.targetSpeed,.1);
 }
});

test('a torpedo uses the aged observed track from the current boat position without reading live target truth',()=>{
 const s=createGame('recon',1972);Object.assign(s,{x:1000,y:2000,time:120,depth:12});
 const contact=heardContact({id:'satellite-track',bearing:0,x:0,y:0,fix:{x:4000,y:1000,time:20,vx:10,vy:10,positionSigma:0,velocitySigma:.2,maneuverSigma:.01}});
 s.contacts=[contact];s.ships=[freshShip({id:contact.id,x:-99999,y:-99999,kind:'merchant'})];
 assert.equal(launchTorpedo(s,contact.id),true);assert.ok(Math.abs(s.projectiles.at(-1).orderedHeading-90)<1e-8);
 assert.equal(s.projectiles.at(-1).heading,s.heading,'a shot exits straight through the bow tube');
 const passive={...createGame(),contacts:[heardContact({id:'bearing-only',bearing:237})],ships:[]};assert.equal(launchTorpedo(passive,'bearing-only'),true);assert.equal(passive.projectiles.at(-1).orderedHeading,237);
});

test('closing the sonar range magnifies fixed contacts while leaving bearing-only spokes in place',()=>{
 assert.deepEqual(uiGeometry.SONAR_RANGES,[1500,3000,6000]);
 const radius=uiGeometry.sonarRangeFraction;
 assert.equal(radius(750,1500),.5);assert.equal(radius(750,3000),.25);
 assert.equal(radius(3100,3000),null);
 assert.equal(radius(null,1500),.78);assert.equal(radius(null,6000),.78);
 assert.equal(radius(0,1500),0);
});

test('sonar range and bearing use the same recorded point as the chart, including after own-boat movement',()=>{
 const boat={x:300,y:400,time:20};
 const passive={bearing:224,x:0,y:0,range:0};
 assert.deepEqual(sonarReading(boat,passive),{range:null,bearing:224});
 const legacy={...passive,x:300,y:500,range:350};
 assert.deepEqual(sonarReading(boat,legacy),{bearing:0,range:100});
 const ranged={...legacy,fix:{x:380,y:400,time:10,vx:2,vy:0,positionSigma:0,velocitySigma:.2,maneuverSigma:.01}};
 assert.deepEqual(sonarReading(boat,ranged),{bearing:90,range:100});
 assert.deepEqual(sonarReading({...boat,x:450},ranged),{bearing:270,range:50});
 assert.deepEqual(sonarReading({...boat,x:400},ranged),{bearing:224,range:0});
});

test('dragging right in orbit increases yaw, dragging up lowers the viewing angle',()=>{
 const orbit={yaw:0,pitch:0};
 controls.orbitDrag(orbit,50,-10);
 assert.ok(orbit.yaw>0);
 assert.ok(orbit.pitch<0);
});

test('heavy seas increase bounded optical motion while a paused observation stays repeatable',()=>{
 assert.equal(typeof environment.boatSurfacePose,'function');
 const calm=createGame('recon',2,{timeOfDay:'day',weather:'clear',changing:false}),storm=createGame('recon',2,{timeOfDay:'day',weather:'storm',changing:false});
 assert.ok(environment.environmentAt(calm).wind<12&&environment.environmentAt(storm).wind>50);
 let calmPower=0,stormPower=0;
 for(let t=0;t<60;t+=.25){
  calm.time=storm.time=t;refreshReadings(calm);refreshReadings(storm);
  const a=environment.boatSurfacePose(calm),b=environment.boatSurfacePose(storm);
  for(const key of ['pitch','roll']){assert.ok(Number.isFinite(a[key])&&Number.isFinite(b[key]));assert.ok(Math.abs(b[key])<.1);calmPower+=a[key]**2;stormPower+=b[key]**2;}
  assert.deepEqual(environment.boatSurfacePose(storm),b);
 }
 assert.ok(stormPower>calmPower*2);
});
test('corrupted persisted image sources are rejected before gallery rendering',()=>{
 const s=createGame();s.photoArchive=[{id:1,source:'scope',image:'https://example.invalid/tracker',takenAt:0,caption:'corrupt'}];assert.equal(restore(save(s)),null);
});

test('chart can inspect a 100 m recovery area while keeping the zoom anchor invariant',()=>{
 const s=createGame(),chart={x:0,y:0,zoom:1,follow:true},w=393,h=480,anchor={x:113,y:170};
 const before=controls.chartWorldAt(chart,anchor.x,anchor.y,w,h,s);
 controls.zoomChart(chart,10000,anchor.x,anchor.y,w,h,s);
 const after=controls.chartWorldAt(chart,anchor.x,anchor.y,w,h,s);
 assert.ok(chart.zoom>=100);assert.ok(Math.hypot(before.x-after.x,before.y-after.y)<1e-8);
 const scale=controls.chartTransform(chart,w,h,s).scale;assert.ok(100*scale>=300,'100 m occupies most of a phone view');
});
test('scope and binoculars have explicit larger zoom ceilings and shared bounded controls',()=>{
 assert.equal(typeof controls.opticalZoomLimit,'function');
 assert.ok(controls.opticalZoomLimit('scope')>=4);assert.ok(controls.opticalZoomLimit('tower')>=10);
 assert.equal(controls.opticalZoomLimit('drone'),1);
});
test('keyed contact updates retain a pressed target and its listener across changing telemetry',async()=>{
 let ui;try{ui=await import('../src/ui.js');}catch{}assert.ok(ui,'keyed UI updater must exist');
 const container={children:[],insertBefore(node,before){if(node.parentNode){const old=node.parentNode.children;old.splice(old.indexOf(node),1);}const i=before?this.children.indexOf(before):this.children.length;this.children.splice(i,0,node);node.parentNode=this;}};
 let created=0,clicks=0;
 const create=()=>{const node=new EventTarget();node.dataset={};node.serial=++created;node.remove=()=>{if(node.parentNode){const list=node.parentNode.children;list.splice(list.indexOf(node),1);node.parentNode=null;}};return node;};
 const update=(node,item)=>{node.range=item.range;};
 const items=[{id:'a',range:1000},{id:'b',range:2000}];
 ui.reconcileKeyedChildren(container,items,v=>v.id,create,update);
 const pressed=container.children[0];pressed.addEventListener('click',()=>clicks++);
 for(let i=0;i<100;i++)ui.reconcileKeyedChildren(container,items.map(v=>({...v,range:v.range+i})),v=>v.id,create,update);
 assert.equal(container.children[0],pressed);assert.equal(created,2);pressed.dispatchEvent(new Event('click'));assert.equal(clicks,1);
 ui.reconcileKeyedChildren(container,[items[1],items[0]],v=>v.id,create,update);assert.equal(container.children[1],pressed);assert.equal(created,2);
 ui.reconcileKeyedChildren(container,[items[0]],v=>v.id,create,update);assert.equal(container.children.length,1);assert.equal(container.children[0],pressed);
});
test('photo archive preserves captured evidence and bounds persistence without inventing legacy images',async()=>{
 let photos;try{photos=await import('../src/photos.js');}catch{}assert.ok(photos,'photo archive must exist');
 const s=createGame();assert.deepEqual(photos.photoArchive(s),[]);
 const writer=photos.photoArchiveWriter(async input=>call('photoArchive.insertion',input));
 const original={source:'scope',image:'data:image/jpeg;base64,QUJD',takenAt:12,caption:'Unknown contact A1',bearing:42};
 const pending=writer.record(s,original);original.caption='changed after shutter';const p=await pending;assert.ok(p);assert.equal(p.caption,'Unknown contact A1');
 const shots=Array.from({length:100},(_,i)=>writer.record(s,{...original,takenAt:i}));await writer.settled();
 assert.deepEqual((await Promise.all(shots)).map(photo=>photo.id),Array.from({length:100},(_,i)=>i+2));
 const archive=photos.photoArchive(s);assert.deepEqual(archive.map(photo=>photo.id),Array.from({length:24},(_,i)=>i+78));
 const before=JSON.stringify(archive);assert.equal(await writer.record(s,{...original,image:'javascript:alert(1)'}),null);assert.equal(JSON.stringify(archive),before);
 const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(photos.photoArchive(restored),archive);
});
test('an exposure freezes pixels synchronously before a station switch can replace the camera frame',async()=>{
 const photos=await import('../src/photos.js');const writer=photos.photoArchiveWriter(async input=>call('photoArchive.insertion',input));const s=createGame();let frame='data:image/jpeg;base64,QUJD',reads=0;
 const pending=writer.expose(s,{source:'scope',takenAt:12,caption:'Shutter frame'},()=>{reads++;return frame;});frame='data:image/jpeg;base64,REVG';
 assert.equal(reads,1);const photograph=await pending;assert.equal(photograph.image,'data:image/jpeg;base64,QUJD');assert.equal(photograph.takenAt,12);assert.equal(photos.photoArchive(s).length,1);
 assert.equal(await writer.expose(s,{source:'scope',takenAt:13},()=>null),null);assert.equal(photos.photoArchive(s).length,1);
});
test('an archive encoding failure preserves the sequence and lets the next exposure write',async()=>{
 const {photoArchiveWriter}=await import('../src/photos.js');
 const writer=photoArchiveWriter(async({sequence})=>({id:sequence,next:sequence+1,discarded:0}));
 const old={id:3,source:'scope',image:'data:image/jpeg;base64,QUJD',takenAt:3},archive=[old];
 const world={photoArchive:archive,photoSequence:4};
 await assert.rejects(writer.record(world,{...old,extra:1n}),TypeError);
 assert.equal(world.photoArchive,archive);assert.deepEqual(archive,[old]);
 assert.equal(world.photoSequence,4);
 assert.equal((await writer.record(world,{...old,caption:''})).id,4);
 assert.equal(archive[1].caption,'Photograph');assert.equal(world.photoSequence,5);
});
test('the loss overlay follows hull failure regardless of station and preserves its bubble layout',async()=>{
 assert.equal(call('lossLayer.visible','lost'),true);
 for(const status of ['patrol','won','expired','compromised'])assert.equal(call('lossLayer.visible',status),false);
 for(let i=0;i<36;i++){
  const bubble=call('lossLayer.bubble',i);
  assert.deepEqual(bubble,{x:(i*61.803)%100,size:7+i%8*4,duration:5+i%7*.7,delay:-i%13*.47});
 }
 const css=await readFile(new URL('../src/interface.css',import.meta.url),'utf8');
 assert.match(css,/\.loss-layer\{[^}]*background:radial-gradient\(ellipse at 50% 35%,#8e16161a,#b0252459\);animation:loss-red/);
 assert.match(css,/\.loss-cracks\{[^}]*conic-gradient/);
});

test('the desktop helm can grow to its orders and keeps station navigation pinned',async()=>{
 const css=await readFile(new URL('../src/interface.css',import.meta.url),'utf8');
 const desktop=css.match(/@media\s*\(min-width:\s*1101px\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g)?.join('\n')??'';
 assert.match(desktop,/\.helm\s*\{[^}]*\bheight:\s*auto\b/);
 assert.match(desktop,/\.stations\s*\{[^}]*position:\s*sticky\b[^}]*\btop:\s*0\b/);
 assert.match(css,/@container\s*\([^{}]+\)\s*\{\s*#speed-helm-presets\s+\.telegraph-buttons\s*\{[^}]*grid-template-columns:\s*repeat\(4\s*,/);
});
