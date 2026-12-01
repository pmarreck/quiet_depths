// Captured TypeScript answers qualify the worker's new disciplinary reading.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {disciplinaryFinding} from '../src/patrol-reports.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(readFileSync(new URL('./finding-readings.json',import.meta.url),'utf8')).cases;
function equivalent(actual,expected) {
 if(expected===null){assert.equal(actual,null);return;}
 assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort());
 assert.equal(actual.title,expected.title);assert.equal(actual.reason,expected.reason);
 assert.ok(Math.abs(actual.angle-expected.angle)<=1e-10);
}

test('the page reads a disciplinary finding without ships or a seed and isolates returned stamps',()=>{
 const page={},expected={title:'Independent stamp',angle:7,reason:'Independent explanation'};
 rememberReadings(page,fixtureReadings({finding:expected}));
 assert.deepEqual(disciplinaryFinding(page),expected);
 disciplinaryFinding(page).angle=999;
 assert.deepEqual(disciplinaryFinding(page),expected);
 assert.throws(()=>rememberReadings(page,fixtureReadings({finding:{title:'Broken',reason:'Missing angle'}})),/finding.angle/);
 assert.deepEqual(disciplinaryFinding(page),expected);
 rememberReadings(page,fixtureReadings({finding:null}));assert.equal(disciplinaryFinding(page),null);
});

for(const [how,via] of SOURCES)test('worker findings preserve 120 captured civilian, allied and clear patrol answers, '+how,async()=>{
 assert.equal(fixtures.length,120);assert.equal(fixtures.filter(f=>f.expected===null).length,45);
 assert.deepEqual(new Set(fixtures.filter(f=>f.expected).map(f=>f.expected.title)),new Set(['COURT MARTIALED','RANK DEMOTION']));
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures){
  const world=Object.assign(createGame(f.mission,f.seed),structuredClone(f.patch));
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});
  assert.ok(!reply.error,reply.error);equivalent(reply.readings.finding,f.expected);
 }
});

for(const [how,via] of SOURCES)test('findings follow held restores and every worker tick without entering the saved world, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31),restoring=sim.restore(JSON.stringify(base));await tr.release();const clean=await restoring;
 assert.ok(clean);assert.equal(disciplinaryFinding(clean),null);
 const bad=structuredClone(base);bad.ships[0].military=false;bad.ships[0].neutralHitAt=0;
 const replacing=sim.restore(JSON.stringify(bad));assert.equal(disciplinaryFinding(clean),null);
 await tr.release();const world=await replacing;assert.ok(world);
 equivalent(disciplinaryFinding(world),call('patrolReports.disciplinaryFinding',world));
 assert.ok(disciplinaryFinding(world));assert.equal(Object.hasOwn(world,'finding'),false);assert.equal(Object.hasOwn(world,'readings'),false);
 const stepping=sim.step(world,.5,{timeRate:1,afterTick:s=>equivalent(disciplinaryFinding(s),call('patrolReports.disciplinaryFinding',s))});
 await tr.release();await stepping;
});
