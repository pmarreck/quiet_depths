// Actual string-key comparisons inside the optimized contact projection,
// including set construction and membership. Other readings are excluded.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts} from './elm-sim.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./contact-display-readings.json.gz',import.meta.url))));
const base=fixtures.worlds[0].world,search=fixtures.worlds.find(f=>f.world.search).world.search;
function rewrite(source,name,change){const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);assert.ok(start>=0&&end>start,name);assert.equal(source.indexOf(declaration,start+1),-1);return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);}
function once(source,needle,replacement){assert.equal(source.split(needle).length,2,needle);return source.replace(needle,()=>replacement);}
export function createContactDisplayProbe({quadraticControl=false}={}){
 const transform=js=>{
  let source=rewrite(js,'$author$project$Sim$ContactDisplay$encode',block=>{
   const measured=once(block,'function (s) {','function (s) {\nconst measured={keys:0,active:true};scope.Elm.__displayWork=measured;try {');assert.match(measured,/\n};\s*$/);return measured.replace(/\n};\s*$/,'\n}finally{measured.active=false;}\n};\n');
  });
  for(const header of ['function _Utils_eq(x, y)\n{','function _Utils_cmp(x, y, ord)\n{'])source=once(source,header,header+"\nif(scope.Elm?.__displayWork?.active&&typeof x==='string'&&typeof y==='string')scope.Elm.__displayWork.keys++;");
  if(quadraticControl)source=rewrite(source,'$elm$core$Set$member',block=>block+`
   var originalDisplayMemberForControl=$elm$core$Set$member;
   $elm$core$Set$member=F2(function(key,values){
    if(scope.Elm?.__displayWork?.active)for(let i=1;i<scope.Elm.__displaySize;i++)A2(originalDisplayMemberForControl,key,values);
    return A2(originalDisplayMemberForControl,key,values);
   });\n`);
  return synchronousPorts(source);
 };
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;app.ports.results.subscribe(reply=>answer=reply);
 return(size,seed,axis)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=2&&size<=4096);assert.ok(['contacts','ships','joint'].includes(axis));const s=structuredClone(base);s.patrol.seed=seed;
  const shipCount=axis==='contacts'?1:size,contactCount=axis==='ships'?1:size,prototype=s.ships[0];
  s.ships=Array.from({length:shipCount},(_,i)=>({...prototype,id:'v'+String(i).padStart(6,'0'),military:true,side:'hostile',hull:100}));
  s.contacts=Array.from({length:contactCount},(_,i)=>({id:axis==='ships'?'heard-only':'v'+String(i).padStart(6,'0'),label:'A'+i,x:0,y:100,range:100,bearing:0,confidence:.5,age:0,kind:'escort',identified:true}));
  if(axis==='ships')delete s.search;else s.search=structuredClone(search);
  elm.__displaySize=size;answer=null;const id=nextId++;app.ports.calls.send({id,fn:'sim.readings',batch:[[s]]});assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'synchronous reply');const display=answer.results[0].contactDisplay;
  assert.deepEqual(display.affiliations.map(c=>c.id),s.contacts.map(c=>c.id));assert.deepEqual(display.chart.exact.map(r=>r.contact.id),s.ships.map(v=>v.id));
  assert.deepEqual(display.chart.observed,axis==='joint'?[]:axis==='contacts'?s.contacts.slice(1).map(c=>c.id):['heard-only']);
  const operations=elm.__displayWork.keys;assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [axis,sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createContactDisplayProbe();const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed,axis))}}));console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));}
