// Count the two actual ship-filter predicates in the optimized Elm projection.
// Fixture construction, decoding, record mapping and string work are excluded.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts,createGame} from './elm-sim.mjs';
const cases=JSON.parse(readFileSync(new URL('./finding-readings.json',import.meta.url),'utf8')).cases;
const oracle=cases.find(f=>f.seed===31&&f.patch.ships.length===2&&f.patch.ships[0].military===false&&f.patch.ships[0].playerDamaged===true&&f.patch.ships[1].military===true&&f.patch.ships[1].playerDamaged===true);
assert.ok(oracle?.expected,'an independent mixed-fleet answer');
function rewrite(source,name,change){
 const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);
 assert.ok(start>=0&&end>start,'compiled function: '+name);assert.equal(source.indexOf(declaration,start+1),-1);
 return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);
}
function once(source,needle,replacement){assert.equal(source.split(needle).length,2,'one instrumentation point: '+needle);return source.replace(needle,()=>replacement);}
export function createFindingReadingProbe({quadraticControl=false}={}){
 const transform=js=>{
  let source=rewrite(js,'$author$project$Sim$FindingReadings$resolve',block=>{
   let measured=once(block,'function (s) {',`function (s) {
    const measured={predicates:0,active:true};scope.Elm.__findingWork=measured;
    try {`);
   assert.match(measured,/\n};\s*$/,'the unary projection has its expected end');
   return measured.replace(/\n};\s*$/,'\n} finally {measured.active=false;}\n};\n');
  });
  source=rewrite(source,'$author$project$Sim$PatrolReports$disciplinaryFinding',block=>{
   const callback=/(\$elm\$core\$List\$filter,\s*function \(v\) \{)/g;
   assert.equal([...block.matchAll(callback)].length,2,'both ship predicates');
   return block.replace(callback,(_,prefix)=>prefix+'\nif(scope.Elm?.__findingWork?.active)scope.Elm.__findingWork.predicates++;');
  });
  if(quadraticControl)source=rewrite(source,'$elm$core$List$filter',block=>block+`
   var originalFindingFilterForControl=$elm$core$List$filter;
   $elm$core$List$filter=F2(function(predicate,values){
    if(scope.Elm?.__findingWork?.active)
     for(let i=1;i<scope.Elm.__findingSize;i++)A2(originalFindingFilterForControl,predicate,values);
    return A2(originalFindingFilterForControl,predicate,values);
   });\n`);
  return synchronousPorts(source);
 };
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;
 app.ports.results.subscribe(reply=>answer=reply);
 return (size,seed)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=2&&size<=4096);
  const s=createGame('tiebreaker',seed),filler={...s.ships[0],military:true,side:'hostile',playerDamaged:false};
  delete filler.neutralHitAt;
  s.ships=Array.from({length:size},(_,i)=>i===0?{...oracle.patch.ships[0]}:i===size-1?{...oracle.patch.ships[1]}:{...filler,id:'other-'+seed+'-'+i});
  // Keep the captured disciplinary seed while varying the world's seeded setup.
  s.patrol.seed=oracle.seed;elm.__findingSize=size;answer=null;const id=nextId++;
  app.ports.calls.send({id,fn:'sim.readings',batch:[[s]]});
  assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'a synchronous reply');
  assert.deepEqual(answer.results[0].finding,oracle.expected);
  const operations=elm.__findingWork.predicates;assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createFindingReadingProbe();
 const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed))}}));
 console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));
}
