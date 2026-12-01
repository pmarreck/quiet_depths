// Count structural list-node reads in the optimized rest-clearance query.
// Lazy proxies capture traversal as well as constant emptiness checks, without
// counting construction or decoding. Controls use their own VM instance.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts} from './elm-sim.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./audio-eligibility.json.gz',import.meta.url))));
const reference=fixtures.cases.find(f=>!f.input.silent&&f.input.alert===0&&f.input.group==='impacts');
const clock=fixtures.periods.find(f=>f.hour===6);assert.ok(reference&&clock);
function rewrite(source,name,change){
 const declaration='var '+name+' =',start=source.indexOf(declaration),end=source.indexOf('\nvar ',start+1);
 assert.ok(start>=0&&end>start,'compiled function: '+name);assert.equal(source.indexOf(declaration,start+1),-1);
 return source.slice(0,start)+change(source.slice(start,end))+source.slice(end);
}
export function createAudioReadingProbe({linearControl=false}={}){
 const transform=js=>synchronousPorts(rewrite(js,'$author$project$Sim$AudioReadings$restClear',block=>{
  assert.equal(block.split('function (s) {').length,2,'one unary query');
  let measured=block.replace('function (s) {',()=>`function (s) {
   const work={reads:0,active:true};scope.Elm.__audioWork=work;
   const cache=new WeakMap();
   const wrap=node=>{
    if(cache.has(node))return cache.get(node);
    const proxy=new Proxy(node,{get(target,key){
     if(work.active&&(key==='b'||key==='$'))work.reads++;
     const value=Reflect.get(target,key);
     return key==='b'&&value&&typeof value==='object'&&Object.hasOwn(value,'$')?wrap(value):value;
    }});cache.set(node,proxy);return proxy;
   };
   const copy={...s},lists=[];
   for(const [key,value] of Object.entries(s))if(value&&typeof value==='object'&&Object.hasOwn(value,'$')){
    copy[key]=wrap(value);lists.push(copy[key]);
   }
   if(lists.length!==5)throw Error('Exactly five list fields must be observed');
   s=copy;
   try {
   ${linearControl?'for(const values of lists){let cursor=values;while(cursor.b)cursor=cursor.b;}':''}`);
  assert.match(measured,/\n};\s*$/,'the unary query has its expected end');
  return measured.replace(/\n};\s*$/,'\n} finally {work.active=false;}\n};\n');
 }));
 const elm=compiledElm('elm/SimHarness.elm',transform),app=elm.SimHarness.init();let answer,nextId=0;
 app.ports.results.subscribe(reply=>answer=reply);
 return (size,seed)=>{
  assert.ok(Number.isSafeInteger(size)&&size>=1&&size<=4096);
  const s={silent:false,alert:0,projectiles:[],shells:[],gunRounds:[],blasts:[],impacts:Array.from({length:size},(_,i)=>({id:i,seed})),airSupport:{status:'idle'}};
  answer=null;const id=nextId++;app.ports.calls.send({id,fn:'messWatch.audioReadings',batch:[[s,clock.hour]]});
  assert.ok(answer&&answer.id===id&&!answer.error,answer?.error??'a synchronous reply');
  assert.deepEqual(answer.results[0],{hushed:reference.hushed,restClear:reference.whenCalm,period:clock.expected});
  const operations=elm.__audioWork.reads;assert.ok(Number.isSafeInteger(operations)&&operations>0);return operations;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),measure=createAudioReadingProbe();
 const rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>measure(size,seed))}}));
 console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));
}
