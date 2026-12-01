// Count predicates only inside the optimized watch projection. Each growing
// input has its own sweep; decoding and other page readings are outside it.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts,createGame} from './elm-sim.mjs';
function rewrite(source,name,change){
 const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);
 assert.ok(start>=0&&end>start,'compiled function: '+name);assert.equal(source.indexOf(declaration,start+1),-1);
 return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);
}
function once(source,needle,replacement){assert.equal(source.split(needle).length,2,'one instrumentation point: '+needle);return source.replace(needle,()=>replacement);}
export function createWatchReadingProbe({quadraticControl=false}={}){
 const transform=js=>{
  let source=rewrite(js,'$author$project$Sim$WatchReadings$encode',block=>{
   let measured=once(block,'function (s) {',`function (s) {
    const measured={ships:0,tracks:0,active:true};scope.Elm.__watchWork=measured;
    try {`);
   measured=once(measured,'function (v) {','function (v) {\nif(scope.Elm?.__watchWork?.active)scope.Elm.__watchWork.ships++;');
   assert.match(measured,/\n};\s*$/,'the unary projection has its expected end');
   return measured.replace(/\n};\s*$/,'\n} finally {measured.active=false;}\n};\n');
  });
  for(const [name,param,axis] of [['TorpedoWatch$threats','t','tracks']])
   source=rewrite(source,'$author$project$Sim$'+name,block=>once(block,'function ('+param+') {','function ('+param+') {\nif(scope.Elm?.__watchWork?.active)scope.Elm.__watchWork.'+axis+'++;'));
  if(quadraticControl)for(const name of ['any','filter'])source=rewrite(source,'$elm$core$List$'+name,block=>block+`
   var originalWatch${name}ForControl=$elm$core$List$${name};
   $elm$core$List$${name}=F2(function(predicate,values){
    if(scope.Elm?.__watchWork?.active)
     for(let i=1;i<scope.Elm.__watchSize;i++)A2(originalWatch${name}ForControl,predicate,values);
    return A2(originalWatch${name}ForControl,predicate,values);
   });\n`);
  return synchronousPorts(source);
 };
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;
 app.ports.results.subscribe(reply=>answer=reply);
 return (size,seed,axis)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=2&&size<=4096);assert.ok(['ships','tracks'].includes(axis));
  const s=createGame('recon',seed);s.time=100;s.alert=60;s.ships=[];s.torpedoTracks=[];
  let expected;
  if(axis==='ships'){
   const ship=createGame('recon',seed).ships[0];
   s.ships=Array.from({length:size},(_,i)=>({...ship,id:'probe-'+i,tracking:i===size-1?'tracking':'searching'}));
   expected={suspicion:'Under pursuit',threats:[]};
  }else{
   const track={id:1,time:92,x:3,y:100,depth:50,speed:40,inboundRun:true,arrival:100,fixes:2,activeAt:92,activeX:3,activeY:100,course:180};
   s.torpedoTracks=Array.from({length:size},(_,i)=>({...track,id:i+1,arrival:i===size-1?100:null}));
   expected={suspicion:'Searching',threats:[{...track,id:size}]};
  }
  elm.__watchSize=size;answer=null;const id=nextId++;
  app.ports.calls.send({id,fn:'sim.readings',batch:[[s]]});
  assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'a synchronous reply');
  assert.deepEqual(answer.results[0].watch,expected);
  assert.equal(elm.__watchWork[axis==='ships'?'tracks':'ships'],0,'the independent axis stays fixed');
  const operations=elm.__watchWork[axis];assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [axis,sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createWatchReadingProbe();
 const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed,axis))}}));
 console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));
}
