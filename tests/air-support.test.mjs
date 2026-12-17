import {call,createGame,step} from './elm-sim.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

// A recon patrol cleared to open water at the origin, and an aircraft placed
// directly, as in the combat acceptance tests.
function ocean(mission = 'recon', seed = 31) {
  const s = createGame(mission, seed);
  Object.assign(s, {x: 0, y: 0, heading: 0, targetHeading: 0, speed: 0, targetSpeed: 0, depth: 0, targetDepth: 0, verticalSpeed: 0, scope: false, site: null, operation: null, ships: [], contacts: []});
  return s;
}
const plane = (id, x, y, altitude, extra = {}) => ({id, name: id, x, y, altitude, heading: 0, speed: 0, hull: 100, phase: 'approach', attack: 999, bank: 0,
  // As a launch makes one; this test's planes are past takeoff, which alone reads takeoffUntil.
  takeoffUntil: 0, bombDropped: false, ...extra});

function sighting({depth=12, range=140, seed=2, weather='clear', hour=12, scope=false,
  sensitivity=1, convoy=false, periscope=100}={}) {
  const s = ocean('recon',seed);
  Object.assign(s.environment,{startHour:hour,startWeather:weather,changing:false});
  Object.assign(s,{depth,targetDepth:depth,scope,scopeTravel:scope?1:0,time:10});
  s.systems.periscope=periscope;
  s.difficulty.detection=sensitivity;
  const old={x:700,y:0,time:1};
  Object.assign(s.airSupport,{status:'airborne',launchAt:1,lastKnown:convoy?null:old});
  if(convoy)s.airSupport.convoySearch={x:700,y:0};
  s.aircraft=[plane('observer',0,-range,130,{phase:'search',speed:70,attack:0})];
  const sky=call('environment.environmentAt',s);
  const flight=call('airSupport.updateAircraft',s,.25);
  const report=flight.airSupport.lastKnown;
  if(depth>2)assert.equal(flight.gunRounds.length,0,'seeing a shadow cannot authorize strafing');
  if(report?.time===s.time){
    assert.deepEqual([report.x,report.y,report.depth],[s.x,s.y,s.depth]);
    return {seen:true,sky};
  }
  assert.deepEqual(report,convoy?null:old,'a missed sighting must not disclose a new position');
  return {seen:false,sky};
}

test('aircraft can follow a submerged hull at close range without a raised scope',()=>{
  assert.equal(sighting().seen,true);
  assert.equal(sighting({convoy:true}).seen,true);
  assert.equal(sighting({depth:15.5,range:20}).seen,true);
  assert.equal(sighting({depth:16.1,range:1}).seen,false);
  assert.equal(sighting({range:500}).seen,false);
  assert.equal(sighting({depth:6,range:500}).seen,true);
  assert.equal(sighting({range:140,sensitivity:.25}).seen,false);
  assert.equal(sighting({depth:16.1,range:1,sensitivity:2}).seen,false);
});

test('light, atmospheric visibility and waves independently reduce hull sightings',()=>{
  const calm=sighting(), rough=sighting({seed:10});
  assert.equal(calm.sky.visibility,rough.sky.visibility);
  assert.equal(calm.sky.daylight,rough.sky.daylight);
  assert.ok(rough.sky.waveScale>calm.sky.waveScale);
  assert.equal(calm.seen,true);
  assert.equal(rough.seen,false);
  assert.equal(sighting({weather:'fog',range:10}).seen,false);
  assert.equal(sighting({hour:0,range:10}).seen,false);
  assert.equal(sighting({hour:0,depth:2,range:500}).seen,true);
  assert.equal(sighting({hour:0,scope:true,range:390}).seen,true);
  assert.equal(sighting({hour:0,scope:true,periscope:0,range:390}).seen,false);
  assert.equal(sighting({hour:0,scope:true,range:410}).seen,false);
});

test('a convoy scout with no usable speed stops searching without reversing its return leg', () => {
  const s = ocean();
  Object.assign(s.airSupport,{status:'airborne',launchAt:0,convoySearch:{x:0,y:0}});
  const {x,y}=s.airSupport.base;
  s.aircraft=[plane('landed',x,y,130,{phase:'search'}),
    plane('stalled',x+100,y,130,{phase:'search',speed:-1})];
  const result=call('airSupport.updateAircraft',s,.25);
  assert.equal(result.airSupport.status,'spent');
  assert.deepEqual(result.aircraft.map(p=>[p.id,p.phase,p.x,p.y]),[['stalled','return',x+100,y]]);
});

test('a bomb aimed at a surfaced boat is set for the shallowest depth; only a report without a depth falls back to 40 m', () => {
  const bombDepth = lastKnown => {
    const s = ocean(); s.depth = s.targetDepth = 80;
    s.airSupport.status = 'airborne'; s.airSupport.lastKnown = {...lastKnown, time: s.time};
    s.aircraft = [plane('alpha', 0, -100, 70, {phase: 'search'})];
    step(s, .25);
    const bomb = s.blasts.find(b => b.kind === 'bomb');
    assert.ok(bomb, 'the aircraft drops its bomb over the report');
    return bomb.depth;
  };
  assert.equal(bombDepth({x: 0, y: 0, depth: 0, heading: 0, speed: 0}), 15, 'a report of a boat on the surface');
  assert.equal(bombDepth({x: 0, y: 0, depth: 60, heading: 0, speed: 0}), 60);
  assert.equal(bombDepth({x: 0, y: 0}), 40, 'a legacy report saved without a depth');
});
