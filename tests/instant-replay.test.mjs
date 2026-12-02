import {call,createGame,save,restore,step,ping,refreshReadings} from './elm-sim.mjs';
import * as elmModules from './elm-modules.mjs';
const {observeTorpedo,gameEcho}=elmModules.torpedoWatch;
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ReplayRecorder,ReplayPlayback,replayCamera,replayLabels,replayPicture} from '../src/instant-replay.js';
import {createHash} from 'node:crypto';
import {seeded} from './sim-harness.mjs';
import {exactJson} from '../src/play-recording.js';
import {boatPoint} from '../src/surface-motion.js';
import {rememberEnvironment} from '../src/environment-readings.js';
import {markReplay} from '../src/replay-events.js';
import {readingsOf} from '../src/worker-readings.js';
import {patrolNotices} from './notice-reading-fixture.mjs';
import {bottom} from '../src/mechanics.js';
import {sceneVessels} from '../src/render-math-elm.js';
const {seriousRepairs}=elmModules.repairAlert;

function passFixture(side,{enemy=true,enabled=true}={}){
 const s=createGame('recon',31,{difficulty:{instantReplay:enabled,orbitCamera:false}});
 Object.assign(s,{x:0,y:0,depth:55,targetDepth:55,speed:0,targetSpeed:0,heading:0,targetHeading:0});
 const p={id:999,owner:enemy?'enemy':'player',launcher:null,x:side,y:-200,depth:55,age:5,heading:0,
  orderedHeading:0,orderedDepth:55,pitch:0,aim:{x:side,y:1500},pingAge:2,path:[]};
 s.projectiles.push(p);
 // Use the normal legacy-save defaults for fields unrelated to the fixture.
 s.weaponSequence=1000;
 const world=restore(save(s));assert.ok(world);
 let wall=0;
 const recorder=enabled?new ReplayRecorder(world,()=>wall):null;
 const tick=(seconds)=>{wall+=seconds;step(world,seconds,{afterTick:s=>recorder?.capture(s)});};
 return {world,recorder,tick};
}

test('a torpedo passing 19 m from the hull yields one complete near-miss replay with orbit disabled',()=>{
 const {world,recorder,tick}=passFixture(24);
 tick(8);assert.equal(recorder.pending.length,0);
 tick(4);assert.equal(world.impacts.length,0);assert.equal(world.hull,100);
 tick(2);
 const clip=recorder.take(world.time,false,()=>false);
 assert.equal(clip?.event.kind,'near-miss');assert.ok(clip.event.shot===999);
 assert.equal(recorder.pending.length,0);
 const playback=new ReplayPlayback(clip),live=save(world);
 assert.ok(Math.abs(clip.event.time-playback.cursor-5)<1e-8);
 const initial=playback.camera();
 playback.press(1,10,10);playback.move(1,50,20);assert.notEqual(playback.camera().yaw,initial.yaw);
 playback.press(2,60,20);playback.move(2,80,20);assert.ok(playback.camera().distance<initial.distance);
 playback.release(2);playback.release(1);
 const previousY=playback.world.projectiles[0].y;
 assert.equal(playback.advance(.5),true);assert.ok(playback.world.projectiles[0].y>previousY);
 assert.equal(save(world),live);assert.ok(!playback.advance(10));
 tick(25);assert.equal(recorder.pending.length,0);
});

test('shots outside the band, friendly shots, expiry and hits never count as close passes',()=>{
 for(const [side,opts] of [[26,{}],[24,{enemy:false}],[0,{}],[24,{expires:true}]]){
  const {world,recorder,tick}=passFixture(side,opts);
  if(opts.expires)world.projectiles[0].runLimit=192;
  for(let i=0;i<64;i++)tick(.25);
  assert.equal(recorder.pending.some(c=>c.event.kind==='near-miss'),false);
  if(side===0)assert.ok(recorder.pending.some(c=>c.event.kind==='torpedo'));
 }
});

test('master and enemy-event switches apply independently of orbit and wait for live effects',()=>{
 for(const [master,extra] of [[false,true],[true,false],[true,true]]){
  const s=createGame('recon',1,{difficulty:{instantReplay:master,enemyReplay:extra,orbitCamera:false}});
  let wall=0;const rec=new ReplayRecorder(s,()=>wall);
  const mark=(kind,enemy)=>markReplay(s,s.time,{kind,enemy,point:{x:0,y:0,depth:30}});
  mark('collapse',true);mark('ground',false);
  assert.equal(rec.pending.length,master?extra?2:1:0);
  if(!master)continue;
  assert.equal(rec.take(1,false,()=>false),null);
  wall=10;assert.equal(rec.take(10,false,()=>true),null);
  assert.ok(rec.take(10,false,()=>false));
 }
});

function replayCameraCases(random) {
  const result = [];
  const point = () => ({x:(random()-.5)*4000,y:(random()-.5)*4000,depth:random()*130});
  for (const kind of ['ground','collision','blast','torpedo','near-miss','collapse','sinking']) {
    for (const target of [undefined,'','vessel','missing']) {
      for (const follow of ['missing','projectile','volley','surface-volley']) {
        for (let i=0;i<20;i++) {
          const boat=point(),where=point(),from=point(),to=point();
          const launched=60,arrives=92,time=[57,60,75,92,97][i%5];
          const vessel={id:'vessel',kind:['merchant','carrier','sub'][i%3],
            x:from.x,y:from.y,heading:i%4===0?undefined:random()*360,
            depth:i%6===0?undefined:12,sinkDepth:i%7===0?undefined:i%4*32};
          const projectile={...point(),id:7,heading:i%5===0?undefined:random()*360};
          const volley={id:7,underwater:follow==='volley',from:{x:from.x,y:from.y,altitude:-from.depth},
            to:{x:to.x,y:to.y,altitude:-to.depth},source:'fleet-a',target:'vessel',launched,arrives,damage:18};
          const frame={...boat,time,heading:random()*360,ships:[vessel],
            projectiles:follow==='missing'?[]:[projectile],
            battle:follow.endsWith('volley')?{volleys:[volley]}:undefined};
          const event={kind,target,point:i%8===0?{...boat}:where,time:75,shot:i%7===0?undefined:7,
            heading:i%4===0?undefined:random()*360};
          const rotation={yaw:(random()-.5)*Math.PI*2,pitch:(random()-.5)*2.56,zoom:[.45,.8,1,1.5,2.4][i%5]};
          result.push([frame,event,rotation]);
        }
      }
    }
  }
  return result;
}

test('the replay camera preserves its positions and captions for shots, sinks and grounding',()=>{
 const cases=replayCameraCases(seeded(193));
 assert.equal(cases.length,2240);
 const views=cases.map(args=>replayCamera(...args));
 assert.equal(createHash('sha256').update(exactJson(views)).digest('hex'),'b12a028566311849281214b631f780872dd987c26676f30f432a80e25231eaaf');
 assert.deepEqual(replayLabels,{
  ground:'Seafloor contact',collision:'Hull collision',blast:'Underwater blast',torpedo:'Torpedo impact',
  'near-miss':'Torpedo near miss',collapse:'Hull implosion',sinking:'Ship slipping below the surface'
 });
});

function replayPassCases(random, boatPoint) {
  return Array.from({length:500},(_,i)=>{
    const boat={x:(random()-.5)*3000,y:(random()-.5)*3000,depth:20+random()*90,heading:random()*360,
      pitch:(random()-.5)*.6,...(i%3?{roll:(random()-.5)*.5}:{})};
    return [-72,-34,-18,-4,1,15,29,45,70,100].map((forward,j)=>({
      ...boat,time:i*10+j,
      projectiles:Array.from({length:3},(_,k)=>{
        const id=i*3+k,side=[0,13,18,24,25,26,30][(i+k)%7],down=(k-1)*3;
        const offset={side:side+(k===2&&j%2?j/3:0),forward:forward*(k+1)*.7,down};
        return {id,owner:(i+k)%5===0?'player':'enemy',...boatPoint(boat,offset),path:[]};
      }).filter(p=>i%13!==0||j<5||p.id%2===0)
    }));
  });
}
function replayPassAnswers(Recorder,cases) {
  let confirmed=0;
  const answers=cases.map(frames=>{
    const recorder=new Recorder({difficulty:{instantReplay:false}},()=>0),events=[];
    recorder.mark=(time,event)=>{events.push({time,event});confirmed++;};
    return frames.map(frame=>{
      recorder.nearMisses(frame);
      return {events:events.splice(0),passes:Array.from(recorder.passes)};
    });
  });
  return {answers,confirmed};
}

test('the compiled miss recorder preserves passing, hitting and departing torpedo cases',()=>{
  const {answers,confirmed}=replayPassAnswers(ReplayRecorder,replayPassCases(seeded(315),boatPoint));
  assert.equal(answers.flat().length,5000);
  assert.equal(confirmed,709);
  assert.equal(createHash('sha256').update(exactJson(answers)).digest('hex'),'09db235636f51e366a4e7dae17534fd3d6f85e671b7d1ef4917abd500e7ccebc');
});

const kinds=['ground','collision','blast','torpedo','near-miss','collapse','sinking'];
const environment={sunDirection:{x:1,y:0,z:0},moonDirection:{x:-1,y:0,z:0}};
function replayTimelineTrace(Recorder,rememberEnvironment,random) {
  return Array.from({length:150},(_,set)=>{
    let wall=0,tails=0;
    const world={x:5,y:0,depth:30,time:0,heading:0,pitch:0,scope:false,difficulty:{instantReplay:set%3!==0,enemyReplay:set%4!==0},
      drone:{},gun:{},systems:{},site:null,operation:null,airSupport:{},ships:[],aircraft:[],projectiles:[],
      impacts:[],lightning:[],blasts:[],shells:[],gunRounds:[]};
    rememberEnvironment(world,environment);
    const recorder=new Recorder(world,()=>wall),baseTime=set%9+.3;
    return Array.from({length:108},(_,i)=>{
      const time=baseTime+Math.floor(i/3)*.13+[0,.06,.10][i%3];
      world.time=time;world.x=(i%5)*.2;
      if(i===12||i===44)world.difficulty={instantReplay:i===12||set%9===0,enemyReplay:set%6>1};
      wall+=.026+(i%17===0?1.1:0);
      const kind=kinds[(set+i*5)%kinds.length],point={x:Math.floor(random()*8)/4,y:Math.floor(random()*8)/4,depth:20};
      const event={kind,point,...(i%3===0?{shot:i%5}:{}) ,...(i%4===0?{target:'escort-'+i%3}:{}) ,...(i%5===0?{enemy:true}:{})};
      if(i%7!==0)recorder.mark(time,event);
      if(i%11===0)recorder.mark(time,{...event,point:{...point}});
      recorder.capture(world);
      const got=i%4===0?recorder.take(time,i%8===0,()=>{tails++;return i%5===0;}):null;
      return {history:recorder.history.map(f=>f.time),pending:recorder.pending.map(c=>[c.event,c.wall,c.frames.map(f=>f.time)]),
        shown:got&&[got.event,got.wall,got.frames.map(f=>f.time)],tails};
    });
  });
}

test('the replay timeline preserves snapshot windows, queue limits and delayed playback',()=>{
  const trace=replayTimelineTrace(ReplayRecorder,rememberEnvironment,seeded(601));
  const frames=trace.flat();
  assert.equal(frames.length,16200);
  assert.equal(Math.max(...frames.map(frame=>frame.pending.length)),8);
  assert.equal(frames.filter(frame=>frame.shown).length,1133);
  assert.equal(createHash('sha256').update(exactJson(trace)).digest('hex'),'a4eb7a152543edd969d9f9f7d61fe934e3e9b0c1db2ead0c1a3b3de498883c2b');
});

function replayPictureCases(random) {
  const fields=['wavePhase','scopeTravel','depth','pitch','altitude','age','sinkDepth','propAngle','pingAge','bank'];
  const actor=(id,seq)=>{
    const value={id,x:(random()-.5)*4000,y:(random()-.5)*4000,heading:[0,179,359,-0][seq%4],extra:{label:'sample-'+seq}};
    for(const [i,key] of fields.entries())if((seq+i)%3!==0)value[key]=seq%5===0&&i%3===0?-0:(random()-.5)*130;
    return value;
  };
  return Array.from({length:350},(_,i)=>{
    const times=[.3,1.4,6.9],types=['ships','aircraft','projectiles'];
    const frames=times.map((time,j)=>{
      const value={...actor('our-boat',i+j),time};
      for(const [k,name] of types.entries())value[name]=[j===1?'a':1,0,-0,'1','a'].slice(0,2+(i+k+j)%4).map((id,n)=>actor(id,i+j+n+7*k));
      value.drone=actor('camera',i+j+2);
      return value;
    });
    return [-1,.3,.6,1.4,3.7,6.9,20].map(time=>[{frames},time]);
  }).flat();
}

function replayControlTrace(Playback,rememberEnvironment,random) {
  return Array.from({length:180},(_,i)=>{
    const frame={time:i%15+2},point={x:0,y:0,depth:10};
    rememberEnvironment(frame,{sunDirection:{x:1,y:0,z:0},moonDirection:{x:-1,y:0,z:0}});
    const replay=new Playback({frames:[frame],event:{kind:'ground',time:frame.time+(i%7),point},wall:0});
    const held=replay.rotation;
    const states=[];
    const remember=running=>states.push({cursor:replay.cursor,rotation:{...replay.rotation},running,sameRotation:held===replay.rotation});
    remember(null);
    for(let j=0;j<18;j++){
      const x=(random()-.5)*1000,y=(random()-.5)*1000;
      replay.press(3,x,y);
      replay.move(3, x+j%2*9+1, y-j*3);
      if(j%3===0)replay.press(5,x+1,y+1);
      if(j%3===1)replay.press(5,x+(j+3)*4,y+(j+3)*5);
      replay.move(3, x+(j%4)*8, y+(j%5)*9);
      if(j%4===0)replay.zoomBy([.01,1,.8,2,12][(i+j)%5]);
      if(j%8===0)replay.resetPointers();else replay.release(5);
      replay.move(9,x,y);
      remember(replay.advance([0,.13,.6,1.4][j%4]));
    }
    return states;
  });
}

test('replay interpolation and playback controls preserve recorded positions and endpoints',()=>{
  const inputs=replayPictureCases(seeded(651));
  const pictures=inputs.map(([clip,time])=>{
    const picture=replayPicture(clip,time);
    if(time<.3)assert.equal(picture,clip.frames[0]);
    if(time>=6.9)assert.equal(picture,clip.frames.at(-1));
    return picture;
  });
  assert.equal(pictures.length,2450);
  assert.equal(createHash('sha256').update(exactJson(pictures)).digest('hex'),'7d373497e9ef12c815b4ed85fea47b25eeae5cda87843dbc1b96cb71ebc38c8a');
  const controls=replayControlTrace(ReplayPlayback,rememberEnvironment,seeded(357));
  assert.equal(controls.flat().length,3420);
  assert.equal(createHash('sha256').update(exactJson(controls)).digest('hex'),'dd7f4d3ca0de4a79dca5f553dc0874e06319e61b26dffa35f86a14248698220e');
});

test('active contacts keep separate fixes through passive pulses and lose stale ETA warnings',()=>{
 const s=createGame('recon',22);Object.assign(s,{x:0,y:0,depth:55,time:1});
 const shot={id:1,x:0,y:600,depth:55,orderedDepth:55,aim:{x:s.x,y:s.y},owner:'enemy',diverted:false};
 const emit=(time,x,y,active,id=1)=>{s.time=time;observeTorpedo(s,gameEcho(s,{...shot,id,x,y},time,24),active);refreshReadings(s);};
 emit(1,0,600,false);assert.equal(s.torpedoTracks.length,0);
 emit(1,0,600,true);emit(1,0,600,true);assert.equal(s.torpedoTracks[0].fixes,1);
 emit(2,12,400,false);emit(3,0,300,false);assert.equal(s.torpedoTracks[0].course,null);
 emit(3,0,300,true);assert.equal(s.torpedoTracks[0].course,180);assert.equal(readingsOf(s).watch.threats.length,1);
 assert.equal(s.torpedoTracks[0].arrival,5); // Halving the measured range took two patrol seconds.
 assert.match(patrolNotices(s,false,false,'sonar',5)[0].text,/likely targeting us! ETA .* ship · 2 patrol s \(1 real s\)/);
 emit(3,50,300,true,2);assert.equal(s.torpedoTracks.length,2);
 assert.equal(call('statusTicker.etaText',33,3,5,false),'30 patrol s (6 real s)');assert.equal(call('statusTicker.etaText',33,3,1,true),'30 patrol s (paused)');
 assert.deepEqual(restore(save(s)).torpedoTracks,s.torpedoTracks);
 emit(4,0,310,false);assert.equal(readingsOf(s).watch.threats.length,0);
 emit(5,0,270,false);s.time+=9;refreshReadings(s);assert.equal(readingsOf(s).watch.threats.length,0);
 const old=JSON.parse(save(s));delete old.torpedoTracks;delete old.difficulty.instantReplay;
 assert.deepEqual(restore(JSON.stringify(old)).torpedoTracks,[]);assert.equal(restore(JSON.stringify(old)).difficulty.instantReplay,false);
 s.torpedoTracks[0].activeAt=1e10;assert.equal(restore(save(s)),null);
});

test('active ping labels both owners and a failed or repeated ping cannot supply a second fix',()=>{
 const {world}=passFixture(24);
 world.projectiles.push({...world.projectiles[0],id:1000,owner:'player',x:35});
 assert.equal(ping(world),true);assert.deepEqual(world.torpedoTracks.map(t=>t.id),[999,1000]);
 assert.equal(ping(world),false);assert.ok(world.torpedoTracks.every(t=>t.fixes===1));
});

test('a repair alert starts at the hit and stays until the new repair ceiling',()=>{
 const s=createGame();s.systems.sonar=96;s.repairLimits.sonar=99.4;
 assert.equal(seriousRepairs(s),true);
 s.systems.sonar=30;
 s.repair=10;assert.equal(seriousRepairs(s),true);s.repairLimits.sonar=30;assert.equal(seriousRepairs(s),false);
 s.systems.sonar=0;assert.equal(seriousRepairs(s),false);s.flood=.5;assert.equal(seriousRepairs(s),true);
 s.flood=0;s.repair=0;s.drone.camera=28;assert.equal(seriousRepairs(s),true);
 s.drone.mode='remote';assert.equal(seriousRepairs(s),false);
});

test('a sunken enemy submarine only shows a crushed hull after excess pressure',()=>{
 const s=createGame('recon',31),original=s.ships.find(ship=>ship.kind==='sub');
 const cap=elmModules.pressure.depthLimit({outerHull:100,hull:0});
 const point=[800,1200,1600,2000,2400,2800,3200].map(delta=>({x:s.x+delta,y:s.y+delta}))
  .find(p=>bottom(p.x,p.y,s.environment.chartSeed)>cap+50);
 assert.ok(original&&point);
 const sunk={...original,...point,hull:0,depth:60,sinkDepth:20,sunkAt:0,collapsed:false};
 s.ships=[sunk];s.time=20;step(s,.25);
 let ship=s.ships.find(next=>next.id===sunk.id);
 assert.equal(ship.collapsed,false,'a shallow flooded hull has not imploded');
 const pose=target=>sceneVessels({
  time:s.time+.25,origin:point,underwater:true,seeSubs:true,
  sea:elmModules.environment.environmentAt(s),ships:[target], support:s.airSupport,
  sender:null,lampRange:0,
 })[0];
 const settled=pose({...ship,settled:true});
 assert.equal(settled.wreck,false,'an intact hull on the seabed keeps its shape in replay');
 assert.deepEqual(settled.scale,[1,1,1]);
 ship.depth=cap+1;step(s,.25);
 ship=s.ships.find(next=>next.id===sunk.id);
 assert.equal(ship.collapsed,true);
 assert.ok(ship.collapsedAt>0);
 assert.equal(pose(ship).wreck,true);
 assert.ok(pose(ship).scale.every(axis=>axis<1));
});

test('saved patrols keep the two replay settings separately and normalize old slider values',()=>{
 const original=JSON.parse(save(createGame('recon',31)));
 original.difficulty={...original.difficulty,instantReplay:false,enemyReplay:true,damage:2,pursuit:'2'};
 const canonical=restore(JSON.stringify(original)).difficulty;
 assert.deepEqual([canonical.instantReplay,canonical.enemyReplay,canonical.damage,canonical.pursuit],[false,true,1,1]);
});
