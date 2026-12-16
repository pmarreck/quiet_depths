import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from '../vendor/three.module.js';
import {createGame,restore,save,step} from './elm-sim.mjs';
import {environment} from './elm-modules.mjs';
import {NavigationScene} from '../src/navigation-scene.js';
import {navigationLayout} from '../src/navigation-layout.js';
import {floorSurface} from '../src/seafloor.js';
import {surfaceHeight} from '../src/surface-motion.js';
import {renderMath} from '../src/render-math-elm.js';
import {ReplayRecorder} from '../src/instant-replay.js';

const game=(weather='clear',seed=1972,mission='survey')=>
  createGame(mission,seed,{weather,changing:false,timeOfDay:'day'});
const race=world=>world.ships.filter(s=>s.id.startsWith('regatta-'));
const aircraftClear={x:0,y:0,depth:40,targetDepth:40,speed:0,targetSpeed:0};

test('the three yachts start a regatta on a calm peacetime patrol and make progress on both tacks',()=>{
  const world=Object.assign(game(),aircraftClear);
  assert.equal(race(world).length,3);
  assert.equal(race(game('storm')).length,0);
  assert.equal(race(game('clear',1972,'seek-and-destroy')).length,0);
  const winds=new Set(), legs=new Map();
  for(let i=0;i<270;i++){
    step(world,3);
    for(const ship of race(world)){
      if(ship.speed>1)winds.add(ship.sailing.tack);
      const completed=ship.sailing.leg;
      if(completed>(legs.get(ship.id)??0)){
        const {point:[x,y]}=navigationLayout.marks.filter(m=>m.kind==='safe-water')[completed-1];
        assert.ok(completed===1?ship.x>x:completed===2?ship.y>y:ship.x<x);
      }
      legs.set(ship.id,ship.sailing.leg);
    }
    if([...legs.values()].every(leg=>leg===3))break;
  }
  assert.deepEqual([...winds].sort(),[-1,1]);
  assert.deepEqual([...legs.values()],[3,3,3]);
  assert.deepEqual(race(restore(save(world))),race(world));
});

test('wind drives the sailboat and the ballast steadies its heel on opposite tacks',()=>{
  const trial=(seed,heading)=>{
    const world=Object.assign(game('clear',seed),aircraftClear);
    world.ships=[{id:'trial',name:'Trial',kind:'sailboat',x:-1930,y:2200,hull:100,alert:0,attack:0,
      military:false,heading,speed:0,sailing:{course:heading,tack:heading<90?1:-1,sheet:0}}];
    for(let i=0;i<22;i++)step(world,3);
    return world.ships.find(ship=>ship.id==='trial');
  };
  const north=trial(1972,42),south=trial(1972,138),lull=trial(2,42);
  assert.ok(north.speed>lull.speed*2);
  assert.ok(Math.abs(north.speed-south.speed)<.01);
  assert.ok(.03<north.roll&&north.roll<.6);
  assert.ok(Math.abs(north.roll+south.roll)<.001);
  assert.ok(north.sailing.sheet<0&&south.sailing.sheet>0);
});

test('a replay snapshot keeps the sail trim it recorded',()=>{
  const world=game(),ship=race(world)[0];
  world.difficulty.instantReplay=true;
  const recorder=new ReplayRecorder(world,()=>0);
  const record=recorder.history[0].ships.find(vessel=>vessel.id===ship.id);
  const original=ship.sailing.sheet;
  ship.sailing.sheet+=.6;
  assert.equal(record.sailing.sheet,original);
});

test('the fog preset holds dense daylight fog and round-trips through a patrol save',()=>{
  const world=game('fog');
  world.time=630;
  const fog=environment.environmentAt(world),clear=environment.environmentAt(game());
  assert.equal(fog.weatherId,'fog');
  assert.equal(fog.weather,'Dense fog');
  assert.ok(fog.daylight>.8&&fog.fog>.9);
  assert.ok(fog.opticalRange<300&&clear.opticalRange>4000);
  assert.equal(restore(save(world)).environment.startWeather,'fog');
});

test('the marked harbor has piers, warehouses and a reef light, and its moorings track the surface',()=>{
  const scene=new T.Scene(),landmarks=new NavigationScene(T,scene,new T.Texture());
  assert.equal(landmarks.harbor.children.filter(object=>object.name==='Pier deck').length,2);
  assert.equal(landmarks.harbor.children.filter(object=>object.name==='Warehouse').length,3);
  const {harbor:[,north],marks}=navigationLayout;
  assert.equal(marks.filter(m=>m.kind==='safe-water').length,3);
  for(const marker of marks.filter(m=>m.kind!=='safe-water')){
    assert.equal(marker.point[1]>north,marker.kind==='nun');
  }
  const sea={waveScale:1.4,waveSpeed:1,opticalRange:5700,lightRange:6200,navigationLights:true,daylight:0,fog:0};
  const buoy=landmarks.buoys[0],point=marks[0].point;
  const [x,y]=point;
  const camera=new T.Vector3(x,-4,-y);
  landmarks.update(camera,9,sea,true);
  assert.equal(buoy.ground.visible,true);
  assert.equal(buoy.ground.position.y,floorSurface(buoy.ground.position.x,-buoy.ground.position.z).height);
  assert.ok(buoy.ground.getObjectByName('Mushroom anchor'));
  assert.ok(buoy.ground.getObjectByName('Anchor chain').count>30);
  assert.ok(buoy.ground.getObjectByName('Mooring pennant'));
  const previous=buoy.hull.position.y;
  landmarks.update(camera,12,sea,true);
  const moved=buoy.hull.position;
  assert.notEqual(previous,moved.y);
  assert.equal(moved.y,surfaceHeight(moved.x,-moved.z,12,sea));
  // Switching from one submerged mark to a wide surface view changes
  // both the batch size and which marks occupy the first lanes.
  const rough={...sea,waveScale:3.2,wavePhase:12.5,sampledAt:12,opticalRange:50000,
    wake:[{x,y,time:11,heading:75,width:1.4,strength:.9}]};
  landmarks.update(camera,12.25,rough,false);
  for(const {hull} of landmarks.buoys){
    assert.ok(hull.visible);
    const {x:east,z}=hull.position,north=-z;
    const height=(dx,dy)=>surfaceHeight(east+dx,north+dy,12.25,rough);
    assert.equal(hull.position.y,height(0,0));
    assert.equal(hull.rotation.x,Math.atan2(height(0,1)-height(0,-1),2));
    assert.equal(hull.rotation.z,Math.atan2(height(1,0)-height(-1,0),2));
  }
  const light=landmarks.lighthouse;
  camera.copy(light.group.position).add(new T.Vector3(6500,5,0));
  landmarks.update(camera,0,sea,false);
  assert.equal(light.lens.visible,true,'beam is visible at a distance on approach');
  landmarks.update(camera,3.5,sea,false);
  assert.equal(light.lens.visible,false,'beam has turned away');
});

test('buoy bells need waves and proximity, while the periodic foghorn needs dense fog',()=>{
  const layout=navigationLayout,mark=layout.marks.find(m=>m.bell);
  const [x,y]=mark.point, [lx,ly]=layout.lighthouse;
  const sounds=(previous,time,observer={},weather={})=>renderMath({operation:'navigationAids',kind:'sounds',previous,time,
    observer:{x,y,depth:0,heading:0,...observer},sea:{waveScale:1.4,waveSpeed:1,fog:0,...weather}});
  const count=(observer,sea)=>Array.from({length:500},(_,i)=>sounds(i*.2,(i+1)*.2,observer,sea)).flat();
  assert.ok(count().some(sound=>sound.kind==='bell'));
  assert.equal(count({}, {waveScale:0}).length,0);
  assert.equal(count({x:x+2100,y:y+900}).length,0);
  const near={x:lx+400,y:ly};
  assert.equal(sounds(7.9,8,near,{fog:.96}).filter(s=>s.kind==='foghorn').length,1);
  assert.equal(sounds(8,8.1,near,{fog:.96}).filter(s=>s.kind==='foghorn').length,0);
  assert.equal(sounds(7.9,8,near).filter(s=>s.kind==='foghorn').length,0);
});
