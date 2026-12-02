import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {batteryCalls, bottomCall} from './watch-warning-messages.mjs';
import {SUB_DESIGN} from '../src/page-catalog.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

// The leaf checks use literal boundaries and recorded answers.

test('watch call text matches the canonical warning messages', async () => {
  sameResults(await elm('watchWarnings.batteryCall', [[1], [2], [0]]), [batteryCalls[1], batteryCalls[2], batteryCalls[0]], 'a charged battery calls nothing');
  sameResults(await elm('watchWarnings.bottomCall'), [bottomCall]);
});

test('the browser hull design carries the complete Elm dimensions and colors', async () => {
  sameResults(await elm('hullDesign.design'), [SUB_DESIGN]);
});

test('Elm keeps the 390 recorded difficulty readings, including defaults, finite limits and signed zero', async () => {
  const settings = [
    ['damage', -1, 1, .1], ['detection', .4, 1.8, .1], ['pingDetection', 0, 1, .05], ['showSuspicion'],
    ['depthStealth', 0, 2, .1], ['pursuit', .4, 2, .1], ['airSupport'], ['longPatrol'], ['satellite'], ['drone'],
    ['omniscientChart'], ['orbitCamera'], ['instantReplay'], ['enemyReplay'], ['torpedoCam'],
  ];
  const random = seeded(15), inputs = [undefined, null, 7, 'hard', [], {}, {damage: '1'}, {damage: NaN}, {damage: Infinity}, {detection: -Infinity}];
  for (const [id, min, max, step] of settings) {
    if (min !== undefined) for (const v of [min - 1, min, min + step, max, max + 5, -0]) inputs.push({[id]: v});
    else for (const v of [true, false, 1, 'yes', null]) inputs.push({[id]: v});
  }
  for (let i = 0; i < 300; i++) {
    inputs.push(Object.fromEntries(settings.filter(() => random() < .5).map(([id, min]) => [id, min === undefined ? random() < .5 : (random() - .3) * 4])));
  }
  const readings = await elm('difficulty.patrolDifficulty', inputs.map(v => [v ?? null]));
  const ordered = readings.map(output => Object.entries(output).sort(([a], [b]) => a < b ? -1 : Number(a > b)));
  const bytes = JSON.stringify(ordered, (_key, value) => Object.is(value, -0) ? '-0' : value);
  assert.equal(readings.length, 390);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'e613ba6ade2df87e4c84fce4a50c5325b11e00e480f0ec9079b7d52220d69473');
});

test('Elm sonar keeps renderer profiles and strict beam edges', async () => {
  const {transmitterProfiles} = await import('../src/page-catalog.js');
  assert.deepEqual((await elm('sonarTransmitters.transmitterProfiles'))[0], transmitterProfiles);
  assert.deepEqual(transmitterProfiles, {survey:{range:1600,exposure:.24},detail:{range:650,exposure:.56}});
  const eye={x:0,y:0,depth:0,heading:0},scans=[],expected=[];
  // Literal boundary answers, derived from the forward cone and abeam strip.
  // Every row gives Painter and Scribbler answers in that order.
  const edges=[
    [0,1600,0,true,false],[0,1600.001,0,false,false],
    [12,10,0,false,true],[11.99,10,0,true,true],
    [0,20,13,false,false],[0,20,12.99,true,false],
    [0,0,5,false,true],[0,-1,0,false,true],
    [200,20,0,false,false],[200,19.99,0,false,true],
    [5,14,0,true,false],[5,13.99,0,true,true],
    [5,3,-.01,false,false],[5,3,0,false,true],[5,3,undefined,false,true],
  ];
  for(const [x,y,depth,painter,scribbler] of edges)for(const [mode,answer]of [['painter',painter],['scribbler',scribbler]]){
    scans.push([eye,depth===undefined?{x,y}:{x,y,depth},mode,1600]);expected.push(answer);
  }
  for(const [depth,painter,scribbler]of [[.5,false,false],[-.5,false,true]])for(const [mode,answer]of [['painter',painter],['scribbler',scribbler]]){
    scans.push([{...eye,depth},{x:5,y:3},mode,1600]);expected.push(answer);
  }
  for(const [x,y]of [[.001,0],[-3,-.001],[0,-5]]){scans.push([eye,{x,y,depth:0},'painter',1600]);expected.push(false);}
  assert.deepEqual(await elm('sonarTransmitters.scanSector',scans),expected);
});
