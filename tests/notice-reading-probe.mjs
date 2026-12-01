// Count the actual optimized freshness, sender and aircraft predicates while
// projecting notices. Decoding and every other reading remain outside the scope.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts} from './elm-sim.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./patrol-notice-readings.json.gz',import.meta.url))));
const base=fixtures.cases[0],pinFixture=fixtures.cases.find(f=>f.world.convoy?.pin&&f.expected[0].some(n=>n.id.startsWith('telegram-')&&n.text.startsWith('TELEGRAM ')));
assert.ok(pinFixture,'the independent corpus includes an unsuppressed telegram');
function rewrite(source,name,change){const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);assert.ok(start>=0&&end>start,name);assert.equal(source.indexOf(declaration,start+1),-1);return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);}
function once(source,needle,replacement){assert.equal(source.split(needle).length,2,needle);return source.replace(needle,()=>replacement);}
export function createNoticeReadingProbe({quadraticControl=false}={}){
 const transform=js=>{
  let source=rewrite(js,'$author$project$Sim$NoticeReadings$encode',block=>{
   const measured=once(block,'function (s) {','function (s) {\nconst measured={reports:0,ships:0,aircraft:0,active:true};scope.Elm.__noticeWork=measured;try {');
   assert.match(measured,/\n};\s*$/);return measured.replace(/\n};\s*$/,'\n} finally {measured.active=false;}\n};\n');
  });
  for(const [helper,args,axis] of [['fresh','now, report','reports'],['fromSender','sender, ship','ships'],['flying','plane','aircraft']]){
   const name='$author$project$Sim$NoticeReadings$'+helper;
   source=rewrite(source,name,block=>once(block,'function ('+args+') {','function ('+args+') {\nif(scope.Elm?.__noticeWork?.active)scope.Elm.__noticeWork.'+axis+'++;'));
   if(quadraticControl)source=rewrite(source,name,block=>block+`\nvar originalNotice_${helper}=${name};\n${name}=${args.includes(',')?'F2(':''}function(${args}){
    if(scope.Elm?.__noticeWork?.active&&scope.Elm.__noticeAxis==='${axis}')for(let i=1;i<scope.Elm.__noticeSize;i++)${args.includes(',')?'A2(originalNotice_'+helper+', '+args+')':'originalNotice_'+helper+'('+args+')'};
    return ${args.includes(',')?'A2(originalNotice_'+helper+', '+args+')':'originalNotice_'+helper+'('+args+')'};
   }${args.includes(',')?')':''};\n`);
  }
  return synchronousPorts(source);
 };
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;app.ports.results.subscribe(reply=>answer=reply);
 return(size,seed,axis)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=2&&size<=4096);assert.ok(['reports','ships','aircraft'].includes(axis));
  const f=axis==='ships'?pinFixture:base,s=structuredClone(f.world);s.patrol.seed=seed;
  if(axis==='reports')s.reports=Array.from({length:size},(_,i)=>({id:'expired-'+i,text:'Expired probe report',time:s.time-18}));
  if(axis==='ships'){
   const sender=s.ships.find(v=>v.id===s.convoy.pin.sender);assert.ok(sender);
   s.ships=Array.from({length:size},(_,i)=>({...sender,id:i===size-1?sender.id:'unrelated-'+i}));
  }
  if(axis==='aircraft'){
   s.airSupport.status='airborne';s.aircraft=Array.from({length:size},(_,i)=>({id:'returning-'+i,name:'Returning aircraft',x:s.x+4000+i,y:s.y,altitude:50,heading:0,speed:70,hull:100,phase:'return',takeoffUntil:0,attack:0,bank:0,bombDropped:false}));
  }
  elm.__noticeSize=size;elm.__noticeAxis=axis;answer=null;const id=nextId++;app.ports.calls.send({id,fn:'sim.readings',batch:[[s]]});
  assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'synchronous reply');const notes=answer.results[0].notices;
  if(axis==='reports')assert.deepEqual(notes.reports,[]);
  if(axis==='aircraft')assert.equal(notes.air,null);
  if(axis==='ships')assert.deepEqual(notes.telegram,f.expected[0].find(n=>n.id.startsWith('telegram-')&&n.text.startsWith('TELEGRAM ')));
  const operations=elm.__noticeWork[axis];assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [axis,sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createNoticeReadingProbe();const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed,axis))}}));console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));}
