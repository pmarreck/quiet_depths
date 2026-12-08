import {aimGunAt,createGame,fireDeckGun,restore,save,step} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectInvalidNumbers} from '../src/invalid-numbers.js';
import {readingsOf} from '../src/worker-readings.js';

const surfaced = (weather = 'clear', timeOfDay = 'day') => Object.assign(
  createGame('recon', 31, {weather,timeOfDay,changing:false}), {
    x:0,y:0,depth:0,targetDepth:0,speed:0,targetSpeed:0,heading:0,targetHeading:0,
    ships:[],aircraft:[],contacts:[],
  });
const shot = {bearing:0,elevation:0,target:null};
const fighter = {id:'fighter',name:'Crossing fighter',x:0,y:710,altitude:90,heading:90,speed:110,
  hull:100,phase:'approach',takeoffUntil:0,attack:999,bank:0,bombDropped:false};
const freighter = {id:'freighter',name:'Freighter',kind:'merchant',x:0,y:360,heading:0,speed:0,
  hull:100,attack:999,alert:0,military:true};

test('a deck-gun aim that is not a finite number is refused and reported, never silently dropped', () => {
  for (const aim of [{bearing: NaN, elevation: 10}, {bearing: 90, elevation: Infinity}, {bearing: -Infinity, elevation: NaN}]) {
    const s = surfaced(), ammo = s.gun.ammo;
    const {result, reports} = collectInvalidNumbers(() => fireDeckGun(s, aim));
    assert.equal(result, false);
    assert.equal(s.gun.ammo, ammo, 'nothing fired');
    const expected = [['fireDeckGun bearing', aim.bearing], ['fireDeckGun elevation', aim.elevation]].filter(([, v]) => !Number.isFinite(v)).map(([where, value]) => ({where, value}));
    assert.deepStrictEqual(reports, expected);
  }
  assert.throws(() => fireDeckGun(surfaced(), {bearing: NaN, elevation: 0}), /Invalid number in fireDeckGun bearing/);
  assert.equal(fireDeckGun(surfaced(), {bearing: 90, elevation: 5}), true, 'a finite aim still fires');
});

test('the gun leads a crossing aircraft on every shot and damage eventually sends it down',()=>{
  const aimed=surfaced(),manual=surfaced();
  for(const s of [aimed,manual]){
    s.airSupport.status='airborne';
    s.airSupport.lastKnown=null;
    s.aircraft=[{...fighter}];
  }
  aimGunAt(aimed,{target:fighter.id});
  assert.ok(aimed.gun.angle>6&&aimed.gun.angle<16,'lead to starboard from a target due north');
  const oldAngle=aimed.gun.angle;
  step(aimed,.75);
  assert.equal(fireDeckGun(aimed,{...shot,target:fighter.id}),true);
  assert.ok(aimed.gun.angle>oldAngle,'firing retrains the gun on the aircraft’s newest position');
  assert.equal(fireDeckGun(manual,{...shot,elevation:7}),true);
  step(aimed,2);step(manual,2);
  assert.ok(aimed.aircraft[0].hull<100&&aimed.aircraft[0].hull>0,'the first hit damages the aircraft');
  assert.equal(manual.aircraft[0].hull,100,'a shot toward its old bearing misses');
  for(let hit=0;hit<2;hit++){
    assert.equal(fireDeckGun(aimed,{...shot,target:fighter.id}),true);
    step(aimed,2);
  }
  assert.equal(aimed.aircraft[0].hull,0);
  assert.equal(aimed.aircraftDowned,1);
  assert.equal(restore(save(aimed)).aircraftDowned,1);
  const altitude=aimed.aircraft[0].altitude;
  step(aimed,.25);
  assert.ok(['down','gone'].includes(aimed.aircraft[0].phase));
  assert.ok(aimed.aircraft[0].altitude<altitude);
  const ammo=aimed.gun.ammo;
  assert.equal(fireDeckGun(aimed,{...shot,target:fighter.id}),false);
  assert.equal(aimed.gun.ammo,ammo);
});

test('a selected boat takes a waterline hit while a free round slows and drops',()=>{
  const s=surfaced();
  s.ships=[{...freighter}];
  assert.equal(fireDeckGun(s,{...shot,target:freighter.id}),true);
  assert.equal(s.ships[0].hull,100,'the round has flight time');
  step(s,1);
  assert.ok(s.ships[0].hull<100&&s.ships[0].flood>0);
  const impact=s.impacts.find(point=>point.kind==='hit');
  assert.ok(impact.altitude>=0&&impact.altitude<3);

  const free=surfaced();
  assert.equal(fireDeckGun(free,shot),true);
  const initial={...free.gunRounds[0]};
  assert.equal(initial.ballistic,true);
  const reloaded=restore(save(free));
  assert.equal(reloaded.gunRounds[0].ballistic,true);
  step(reloaded,.25);
  step(free,.25);
  const round=free.gunRounds[0];
  assert.deepEqual(reloaded.gunRounds[0],round);
  assert.ok(round.y>initial.y&&round.y<initial.y+.25*initial.vy,'horizontal drag reduces travel');
  assert.ok(round.vy<initial.vy&&round.vz<0&&round.altitude<initial.altitude,'drag slows the round and gravity pulls it down');
});

test('older gun orders and saved rounds retain the recorded flat trajectory',()=>{
  const older=surfaced('storm','night');
  assert.equal(fireDeckGun(older,{bearing:0,elevation:0}),true);
  const loaded=restore(save(older)), start={...loaded.gunRounds[0]};
  assert.equal(start.ballistic,undefined);
  assert.equal(start.vx,0);
  assert.equal(start.vy,600);
  step(loaded,.25);
  assert.equal(loaded.gunRounds[0].altitude,start.altitude);
  assert.equal(loaded.gunRounds[0].y,start.y+150);
});

test('dark and stormy weather spreads shots deterministically while nominal aim stays fixed',()=>{
  const sample=(weather,timeOfDay)=>{
    const s=surfaced(weather,timeOfDay);
    s.ships=[{...freighter}];
    assert.equal(fireDeckGun(s,{...shot,target:freighter.id}),true);
    return {aim:[s.gun.angle,s.gun.elevation],velocity:[s.gunRounds[0].vx,s.gunRounds[0].vy,s.gunRounds[0].vz],
      weather:readingsOf(s).environment.weatherId};
  };
  const clear=sample('clear','day'),poor=sample('storm','night');
  assert.deepEqual(poor,sample('storm','night'));
  assert.notEqual(poor.weather,clear.weather);
  assert.deepEqual(poor.aim,clear.aim);
  assert.notDeepEqual(poor.velocity,clear.velocity);
});
