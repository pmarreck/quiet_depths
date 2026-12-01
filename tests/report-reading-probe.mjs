// Count optimized ship tallies, debrief entries and photo-list structure reads
// only inside the report projection. Other readings and decoding are excluded.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts} from './elm-sim.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./patrol-report-readings.json.gz',import.meta.url))));
const base=fixtures.cases.find(f=>f.name==='recon patrol ordinary');assert.ok(base);
function rewrite(source,name,change){const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);assert.ok(start>=0&&end>start,name);assert.equal(source.indexOf(declaration,start+1),-1);return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);}
function once(source,needle,replacement){assert.equal(source.split(needle).length,2,needle);return source.replace(needle,()=>replacement);}
export function createReportReadingProbe({quadraticControl=false}={}){
 const transform=js=>{
  let source=rewrite(js,'$author$project$Sim$ReportReadings$encode',block=>{
   const fields=[...block.matchAll(/\$elm\$core\$List\$length\(s\.([A-Za-z_$][\w$]*)\)/g)];assert.equal(fields.length,1,'one report photo count');const field=fields[0][1];
   const measured=once(block,'function (finding, s) {',`function (finding, s) {
    const measured={ships:0,debrief:0,photos:0,active:true};scope.Elm.__reportWork=measured;
    const memo=new WeakMap();function wrap(list){if(memo.has(list))return memo.get(list);const proxy=new Proxy(list,{get(target,key,receiver){if(key==='b'||key==='$')measured.photos++;const value=Reflect.get(target,key,receiver);return key==='b'&&value?wrap(value):value;}});memo.set(list,proxy);return proxy;}
    s={...s,${field}:wrap(s.${field})};try {`);
   assert.match(measured,/\n\s*\}\);\s*$/);return measured.replace(/\n\s*\}\);\s*$/,'\n} finally {measured.active=false;}\n});\n');
  });
  for(const [helper,args,axis] of [['tally','ship, before','ships'],['entryText','entry','debrief']]){
   const name='$author$project$Sim$ReportReadings$'+helper;
   source=rewrite(source,name,block=>once(block,'function ('+args+') {','function ('+args+') {\nif(scope.Elm?.__reportWork?.active)scope.Elm.__reportWork.'+axis+'++;'));
   if(quadraticControl)source=rewrite(source,name,block=>block+`\nvar originalReport_${helper}=${name};\n${name}=${args.includes(',')?'F2(':''}function(${args}){
    if(scope.Elm?.__reportWork?.active&&scope.Elm.__reportAxis==='${axis}')for(let i=1;i<scope.Elm.__reportSize;i++)${args.includes(',')?'A2(originalReport_'+helper+', '+args+')':'originalReport_'+helper+'('+args+')'};
    return ${args.includes(',')?'A2(originalReport_'+helper+', '+args+')':'originalReport_'+helper+'('+args+')'};
   }${args.includes(',')?')':''};\n`);
  }
  if(quadraticControl)source=rewrite(source,'$elm$core$List$length',block=>block+`
   var originalReportLengthForControl=$elm$core$List$length;
   $elm$core$List$length=function(values){
    if(scope.Elm?.__reportWork?.active&&scope.Elm.__reportAxis==='photos')for(let i=1;i<scope.Elm.__reportSize;i++)originalReportLengthForControl(values);
    return originalReportLengthForControl(values);
   };\n`);
  return synchronousPorts(source);
 };
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;app.ports.results.subscribe(reply=>answer=reply);
 return(size,seed,axis)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=2&&size<=4096);assert.ok(['ships','debrief','photos'].includes(axis));const s=structuredClone(base.world);s.patrol.seed=seed;
  if(axis==='ships')s.ships=Array.from({length:size},(_,i)=>({...s.ships[0],id:'hostile-'+i,military:true,side:'hostile',playerDamaged:false,hull:100}));
  if(axis==='debrief')s.debrief=Array.from({length:size},(_,i)=>({time:i%61,text:'Debrief '+i+' Ω'}));
  if(axis==='photos')s.photos=Array.from({length:size},(_,i)=>'probe-photo-'+i);
  elm.__reportSize=size;elm.__reportAxis=axis;answer=null;const id=nextId++;app.ports.calls.send({id,fn:'sim.readings',batch:[[s]]});assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'synchronous reply');const report=answer.results[0].report;
  if(axis==='ships'){assert.deepEqual(report.kills,{ships:0,submarines:0});assert.deepEqual(report.afloat,{friendly:0,hostile:size});}
  if(axis==='debrief')assert.deepEqual(report.details.debrief,s.debrief.map(e=>Math.floor(e.time/60)+'m '+Math.floor(e.time%60)+'s · '+e.text));
  if(axis==='photos')assert.equal(report.details.stats.find(s=>s.label==='PHOTOS').value,String(size));
  const operations=elm.__reportWork[axis];assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [axis,sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createReportReadingProbe();const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed,axis))}}));console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));}
