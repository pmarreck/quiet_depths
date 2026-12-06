import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame, restore, save, step} from './elm-sim.mjs';
import {environment} from './elm-modules.mjs';
import {sceneLighting, sceneVessels} from '../src/render-math-elm.js';
import {hash01, surfaceHeight, WAVE_COMPONENTS} from '../src/surface-motion.js';

const create = (seed, weather) => createGame('survey', seed, {weather, changing:false, timeOfDay:'day'});
const seaAt = environment.environmentAt;

test('clear skies can carry a strong sea and storm height varies with wind', () => {
  const samples = weather => Array.from({length:80}, (_, i) => seaAt(create(i + 1, weather)));
  const clear = samples('clear').sort((a,b) => a.wind - b.wind);
  const storm = samples('storm').sort((a,b) => a.wind - b.wind);
  assert.ok(clear.every(sea => sea.rain === 0 && sea.storm === 0));
  assert.ok(clear[0].wind < 12 && clear.at(-1).wind > 45);
  assert.ok(clear.at(-1).waveScale > 2 * clear[0].waveScale);
  assert.ok(storm.at(-1).waveScale > 1.6 * storm[0].waveScale);
});

test('rough seas occasionally produce a localized large crest and a deep trough', () => {
  const sea = {waveScale:3.4,waveSpeed:1};
  const ordinary = (x,y,time) => sea.waveScale * WAVE_COMPONENTS.reduce((sum,wave) =>
    sum + wave.amplitude * Math.sin(x*wave.kx + y*wave.ky + time*wave.omega), 0);
  const packet = (x,y,time) => surfaceHeight(x,y,time,sea) - ordinary(x,y,time);
  for (const time of [0,16,38]) {
    const center = 700 - 4.4*time;
    const extra = Array.from({length:161}, (_,i) => packet(center+i-80,420,time));
    assert.ok(Math.max(...extra)>3.9 && Math.min(...extra)<-3.9);
    assert.ok(Math.abs(packet(center,610,time)) < 1e-12, 'outside the group across the crests');
    assert.ok(Math.abs(packet(center-140,420,time)) < 1e-12, 'outside the group in the direction of travel');
  }
  for (const x of [595.999,596,596.001,803.999,804,804.001]) {
    assert.ok(Math.abs(packet(x,420,0)) < 2e-9, 'no seam where the group ends');
  }
});

test('the scope switches underwater as an actual crest overtakes the camera', () => {
  const s = create(2,'storm'), sea = {...seaAt(s),waveScale:3.4,waveSpeed:1};
  const height = surfaceHeight(712,420,0,sea);
  const view = y => sceneLighting({view:'scope',camera:{x:712,y,z:-420},depth:14,sea,time:0});
  assert.equal(view(height-.2).underwater,true);
  assert.equal(view(height+.2).underwater,false);
});

function ship(fields) {
  return {id:'trial',name:'Trial Craft',kind:'motorboat',x:690,y:420,heading:0,speed:8,patrolSpeed:8,
    hull:100,alert:0,attack:0,military:false,...fields};
}

test('small craft respond to the local sea more than a freighter and deep subs lose the wave response', () => {
  const s = create(2,'storm'), sea = {...seaAt(s),waveScale:3.4,waveSpeed:1};
  const ships = ['motorboat','merchant','sub'].map(kind => ship({id:kind,kind,depth:kind==='sub'?45:0}));
  let small = 0,big = 0;
  for(let time=0;time<30;time+=.25){
    const [launch,freighter,sub] = sceneVessels({time,ships,origin:{x:690,y:420},sea,underwater:false,
      seeSubs:true,support:s.airSupport,sender:null,lampRange:0});
    small+=Math.abs(launch.rotation[2]);
    big+=Math.abs(freighter.rotation[2]);
    assert.equal(sub.position[1],-45);
    assert.equal(sub.rotation[2],0);
  }
  assert.ok(small > big*1.45 && big > 0);
});

test('a working helm turns into the sea and resumes course after a save, while a disabled boat drifts', () => {
  const s = create(2,'storm');
  Object.assign(s,{ships:[ship({x:2800,y:1900}),ship({id:'disabled',x:3000,y:1900,disabled:true,speed:0})],
    depth:45,targetDepth:45,speed:0,targetSpeed:0});
  for(let i=0;i<12;i++)step(s,1);
  const [working,disabled] = s.ships;
  assert.ok(working.heading>20 && working.heading<=90);
  assert.equal(working.weatherCourse,0);
  assert.equal(disabled.heading,0);
  assert.equal(disabled.speed,0);
  assert.ok(disabled.x<2998&&disabled.x>2985);
  const resumed=restore(save(s));
  assert.ok(resumed);
  assert.deepEqual(resumed.ships,s.ships);
  for(const world of [s,resumed]){
    world.environment.startWeather='clear';
    for(let i=0;i<32;i++)step(world,1);
    assert.equal(world.ships[0].weatherCourse,undefined);
    assert.equal(world.ships[0].heading,0);
  }
  assert.deepEqual(s.ships,resumed.ships);
});

test('small civilian bilges empty at finite rates and the hulls rise as water leaves', () => {
  const s=create(2,'clear');
  const kinds=['sailboat','motorboat','speedboat'];
  Object.assign(s,{
    ships:kinds.map((kind,index)=>ship({id:kind,kind,x:2800+index*100,y:1900,heading:90,flood:2,sinkDepth:.16})),
    depth:45,targetDepth:45,speed:0,targetSpeed:0,
  });
  step(s,1);
  const received=s.ships.map(boat=>boat.flood);
  assert.ok(received.every(flood=>flood>1.5&&flood<2),'pumps remove some water per second');
  assert.ok(received[1]<received[0]&&received[0]<received[2],'boats clear their bilges at different rates');
  assert.ok(s.ships.every(boat=>boat.sinkDepth<.16));
  const resumed=restore(save(s));
  assert.ok(resumed);
  for(const world of [s,resumed]){
    step(world,15);
    assert.ok(world.ships.every(boat=>boat.flood===0&&boat.sinkDepth===0&&boat.hull>95));
  }
  assert.deepEqual(resumed.ships,s.ships);
});

test('a flooded small craft can capsize broadside, stays overturned and takes on enough water to sink', () => {
  const prepare=(weather,heading)=>Object.assign(create(10,weather),{
    ships:[ship({x:640,heading,disabled:true,speed:0,flood:2.4})],depth:45,targetDepth:45,speed:0,targetSpeed:0,
  });
  const broadside=prepare('storm',0), bowOn=prepare('storm',90), fair=prepare('clear',0);
  for(const world of [broadside,bowOn,fair])for(let i=0;i<8;i++)step(world,1);
  const capsized=broadside.ships[0];
  assert.ok(Math.abs(capsized.roll)>Math.PI/2 && capsized.flood>=12);
  assert.equal(capsized.neutralHitAt,undefined);
  assert.ok(broadside.debrief.some(entry=>JSON.stringify(entry).includes('capsized in heavy seas')));
  assert.equal(bowOn.ships[0].roll,undefined);
  assert.equal(fair.ships[0].roll,undefined);
  const resumed=restore(save(broadside));
  assert.ok(resumed);
  assert.equal(resumed.ships[0].roll,capsized.roll);
  let lastDepth=resumed.ships[0].sinkDepth;
  for(let i=0;i<23;i++)step(resumed,8);
  assert.ok(resumed.ships[0].hull===0 && resumed.ships[0].sinkDepth>lastDepth);
  assert.equal(resumed.ships[0].roll,capsized.roll);
});

test('small open boats founder quietly while a deep freighter can suffer hull collapse', () => {
  const s=create(2,'clear');
  const sunkAt=Array.from({length:16},(_,age)=>age).find(age=>hash01(s.patrol.seed,age)>.45);
  assert.notEqual(sunkAt,undefined);
  const kinds=['sailboat','motorboat','speedboat','merchant'];
  Object.assign(s,{time:100,depth:60,targetDepth:60,speed:0,targetSpeed:0,
    ships:kinds.map((kind,index)=>ship({id:kind,kind,x:2800+index*40,y:1900,hull:0,
      disabled:true,speed:0,sunkAt,sinkDepth:80,nextCreak:200})),
  });
  step(s,.25);
  assert.deepEqual(s.acoustics.filter(sound=>sound.type==='collapse').map(sound=>sound.vessel),['merchant']);
  assert.deepEqual(s.ships.map(boat=>Boolean(boat.collapsed)),[false,false,false,true]);
  assert.ok(s.ships.every(boat=>boat.sinkDepth>80),'all four wrecks keep descending');
});
