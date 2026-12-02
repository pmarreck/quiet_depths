import {test} from 'node:test';
import assert from 'node:assert/strict';
import {batteryCalls, bottomCall} from './watch-warning-messages.mjs';
import {SUB_DESIGN} from '../src/hull-design.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

// Each Elm leaf module is compared with the TypeScript it replaces, on its
// boundary values and on seeded inputs between them.

test('watch call text matches the canonical warning messages', async () => {
  sameResults(await elm('watchWarnings.batteryCall', [[1], [2], [0]]), [batteryCalls[1], batteryCalls[2], batteryCalls[0]], 'a charged battery calls nothing');
  sameResults(await elm('watchWarnings.bottomCall'), [bottomCall]);
});

test('the Elm hull design carries the TypeScript dimensions', async () => {
  const {hullColor, propellerColor, ...dimensions} = SUB_DESIGN;
  sameResults(await elm('hullDesign.design'), [dimensions]);
});

test('Elm reads difficulty settings as leniently as the TypeScript, with the same defaults and ranges', async () => {
  const {difficultyControls, patrolDifficulty} = await import('../src/difficulty.js');
  const random = seeded(15), inputs = [undefined, null, 7, 'hard', [], {}, {damage: '1'}, {damage: NaN}, {damage: Infinity}, {detection: -Infinity}];
  for (const c of difficultyControls) {
    if ('min' in c) for (const v of [c.min - 1, c.min, c.min + c.step, c.max, c.max + 5, -0]) inputs.push({[c.id]: v});
    else for (const v of [true, false, 1, 'yes', null]) inputs.push({[c.id]: v});
  }
  for (let i = 0; i < 300; i++) inputs.push(Object.fromEntries(difficultyControls.filter(() => random() < .5).map(c => [c.id, 'min' in c ? (random() - .3) * 4 : random() < .5])));
  // Ports carry no undefined; null stands for it, and the TypeScript treats both as no settings.
  sameResults(await elm('difficulty.patrolDifficulty', inputs.map(v => [v ?? null])), inputs.map(v => patrolDifficulty(v)));
});

test('Elm sonar keeps renderer profiles and strict beam edges', async () => {
  const sonar = await import('../src/sonar-transmitters.js');
  assert.deepEqual((await elm('sonarTransmitters.transmitterProfiles'))[0], sonar.transmitterProfiles);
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
