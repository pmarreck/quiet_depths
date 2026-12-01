// Count actual distance checks inside the optimized crew projection. The
// fixed system checks, construction, decoding and other readings are excluded.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts} from './elm-sim.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./crew-readings.json.gz',import.meta.url))));
const base=fixtures.worlds[0];assert.deepEqual(base.expected,{onAlert:false,offDutyAlert:false});
function rewrite(source,name,change){
 const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);
 assert.ok(start>=0&&end>start,'compiled function: '+name);assert.equal(source.indexOf(declaration,start+1),-1);
 return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);
}
function once(source,needle,replacement){assert.equal(source.split(needle).length,2,'one instrumentation point: '+needle);return source.replace(needle,()=>replacement);}
export function createCrewReadingProbe({quadraticControl=false}={}){
 const transform=js=>{
  let source=rewrite(js,'$author$project$Sim$CrewReadings$encode',block=>{
   const measured=once(block,'function (s) {',`function (s) {
    const measured={distance:0,active:true};scope.Elm.__crewWork=measured;
    try {`);
   assert.match(measured,/\n};\s*$/,'the unary projection has its expected end');
   return measured.replace(/\n};\s*$/,'\n} finally {measured.active=false;}\n};\n');
  });
  source=rewrite(source,'$author$project$Sim$MessWatch$nearby',block=>once(block,'function (a, b) {','function (a, b) {\nif(scope.Elm?.__crewWork?.active)scope.Elm.__crewWork.distance++;'));
  if(quadraticControl)source=rewrite(source,'$elm$core$List$any',block=>block+`
   var originalCrewAnyForControl=$elm$core$List$any;
   $elm$core$List$any=F2(function(predicate,values){
    if(scope.Elm?.__crewWork?.active)
     for(let i=1;i<scope.Elm.__crewSize;i++)A2(originalCrewAnyForControl,predicate,values);
    return A2(originalCrewAnyForControl,predicate,values);
   });\n`);
  return synchronousPorts(source);
 };
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;
 app.ports.results.subscribe(reply=>answer=reply);
 return (size,seed,axis)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=2&&size<=4096);assert.ok(['projectiles','volleys','ships','aircraft'].includes(axis));
  const s=structuredClone(base.world);s.patrol.seed=seed;
  if(axis==='volleys')s.traffic.volleys=Array.from({length:size},(_,i)=>({id:i+1,underwater:true,
   from:{x:s.x+4000+i,y:s.y,altitude:-20},to:{x:s.x+4100+i,y:s.y,altitude:-20},
   source:'probe-source',target:'probe-target',launched:s.time-10,arrives:s.time+10,damage:10}));
  else{
   const prototype=fixtures.worlds.find(f=>f.world[axis].length).world[axis][0];
   s[axis]=Array.from({length:size},(_,i)=>({...prototype,id:axis==='projectiles'?i+1:'probe-'+i,x:s.x+4000+i,y:s.y,
    ...(axis==='ships'?{military:true,side:'hostile',hull:100,tracking:null}:axis==='aircraft'?{phase:'approach',hull:100}:{})}));
  }
  elm.__crewSize=size;answer=null;const id=nextId++;
  app.ports.calls.send({id,fn:'sim.readings',batch:[[s]]});
  assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'a synchronous reply');assert.deepEqual(answer.results[0].crew,base.expected);
  const operations=elm.__crewWork.distance;assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [axis,sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createCrewReadingProbe();
 const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed,axis))}}));
 console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));
}
