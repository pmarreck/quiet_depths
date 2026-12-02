import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkStation} from '../src/patrol-transfer.js';
import {call} from './elm-sim.mjs';
import {ImagerPaper} from '../src/sonar-imager.js';
import {makeWreckPlates} from '../scripts/wreck-plates.mjs';
const plates=makeWreckPlates(),decode=sheet=>ImagerPaper.fromSnapshot(sheet,plates);
const validate = v => checkStation(v,decode,snapshot=>call('stationSave.problem',snapshot));
const station=()=>({view:'sonar',previousView:'scope',rate:1,paused:false,sound:true,selected:null,
 chart:{x:0,y:0,zoom:1,follow:true,reconArea:null},zooms:{scope:1,tower:48,gun:5},orbit:null,
 instrument:'bearings',sonarRange:6000,profiles:{scribbler:'survey',painter:'detail'},papers:[]});

test('station restore accepts each supported view, range, instrument and paper profile without changing the snapshot',async()=>{
 for(const view of ['scope','tower','gun','drone','chart','sonar','photos','orbit'])for(const range of [1500,3000,6000])for(const instrument of ['bearings','scribbler','painter']){
  const v=station();Object.assign(v,{view,sonarRange:range,instrument,selected:'contact-1'});
  v.chart.reconArea={x:100,y:200,size:10000};v.orbit={yaw:2,pitch:-.8,distance:50};
  v.papers=['scribbler','painter'].flatMap(mode=>['survey','detail'].map(profile=>new ImagerPaper(mode,profile,plates).snapshot()));
  const before=structuredClone(v);assert.equal(await validate(v),v);assert.deepEqual(v,before);
  for(const sheet of v.papers)assert.deepEqual(decode(sheet).snapshot(),sheet);
 }
});

test('station restore rejects coerced names before a malformed imported setting reaches the page',async()=>{
 for(const path of [['view'],['previousView'],['instrument'],['profiles','scribbler'],['profiles','painter']]){
  const v=station(),parent=path.length===1?v:v[path[0]],key=path.at(-1),original=parent[key];
  for(const replacement of [[original],{toString:()=>original},null,7]){
   parent[key]=replacement;await assert.rejects(()=>validate(v),/Invalid station settings/,'reject '+path.join('.')+'='+String(replacement));
  }
 }
});

test('station restore retains numeric, duplicate sheet, paper and camera rejection',async()=>{
 const cases=[v=>v.rate=2,v=>v.paused=0,v=>v.chart.zoom=129,v=>v.chart.x=Infinity,v=>v.zooms.scope=5,
 v=>v.sonarRange='6000',v=>v.orbit={yaw:0,pitch:0,distance:7.999},v=>v.view='orbit',v=>v.chart.reconArea={},v=>v.papers=[{}],
 v=>v.papers=Array(2).fill(new ImagerPaper('scribbler','survey',plates).snapshot())];
 for(const change of cases){const v=station();change(v);await assert.rejects(()=>validate(v),/Invalid/);}
});

test('sonar paper restore accepts unknown input only after checking its fields',()=>{
 const original=new ImagerPaper('scribbler','survey',plates).snapshot();
 for(const change of [v=>v.profile=['survey'],v=>v.mode=['scribbler'],v=>v.x='0',v=>v.y='0',v=>v.completedLines='0',v=>v.fraction='0',v=>v.anchor=false,
 v=>v.pixels[0]=256,v=>v.pixels.pop(),v=>v.line=[],v=>v.archive=[{}]]){
  const v=structuredClone(original);change(v);assert.throws(()=>decode(v),/Invalid sonar recording/);
 }
 for(const v of [null,undefined,[],1,'snapshot'])assert.throws(()=>decode(v),/Invalid sonar recording/);
 assert.deepEqual(decode(original).snapshot(),original);
});
