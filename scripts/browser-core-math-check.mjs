import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {beginSeededPatrol, heardSince, openPage} from './cdp.mjs';

const [cdp,site]=process.argv.slice(2);
const directory=process.env.BROWSER_CHECK_SITE;
if(!directory)throw new Error('The launcher must supply the packaged site directory');
const provenance=JSON.parse(await readFile(join(directory,'core-math-provenance.json')));
const bytes=await readFile(join(directory,'core-math.wasm'));
assert.equal(provenance.provider,'core-math-wasm/sha256:'+createHash('sha256').update(bytes).digest('hex'));

function exactReply(value){
  return JSON.stringify(value,(_,item)=>{
    const marker='\u0000';
    if(typeof item==='string'&&item.startsWith(marker))return marker+item;
    if(Object.is(item,-0))return marker+'-0';
    return typeof item==='number'&&!Number.isFinite(item)?marker+String(item):item;
  });
}

const calls=[{kind:'orderFields'},{kind:'create',mission:'recon',seed:1972,options:{timeOfDay:'day',weather:'storm',changing:false}}];
for(let i=0;i<40;i++){
  calls.push({kind:'step',orders:{targetHeading:47+i,targetSpeed:9,targetDepth:38},dt:.25,input:{timeRate:1}});
  if(i%9===0)calls.push({kind:'act',orders:{},action:{kind:'ping'}});
}
async function trace(request,calls,encode){
  let fields,world={};
  const answers=[];
  const pick=(from,keys)=>Object.fromEntries(keys.filter(key=>from[key]!==undefined).map(key=>[key,from[key]]));
  for(const call of calls){
    const command=call.orders?{...call,orders:{
      ...pick(world,fields.boat),gun:pick(world.gun,fields.gun),drone:pick(world.drone,fields.drone),...call.orders,
    }}:call;
    const reply=await request(command);
    if(reply.error)throw new Error(reply.error);
    if(call.kind==='orderFields')fields=reply;
    for(const delta of [reply.changes,...(reply.ticks??[]).map(tick=>tick.changes)]){
      if(!delta)continue;
      if(delta.whole)world={};
      Object.assign(world,delta.set);
      for(const key of delta.unset)delete world[key];
    }
    answers.push(encode(reply));
  }
  return answers;
}
const packagedWorker=pathToFileURL(join(directory,'sim-worker-core-math.js')).href;
const node=new Worker(`
  import {parentPort,workerData} from 'node:worker_threads';
  import {readFile} from 'node:fs/promises';
  const fetchNetwork=globalThis.fetch;
  globalThis.fetch=(url, ...args)=>url.protocol==='file:'
    ?readFile(url).then(data=>new Response(data))
    :fetchNetwork(url,...args);
  globalThis.self=globalThis;
  globalThis.postMessage=reply=>parentPort.postMessage(reply);
  await import(workerData);
  parentPort.on('message',data=>globalThis.onmessage({data}));
`,{eval:true,workerData:packagedWorker});
let answers;
try{
  answers=await trace(command=>new Promise((resolve,reject)=>{
      const failed=err=>{node.off('message',answered);reject(err);};
      const answered=value=>{node.off('error',failed);resolve(value);};
      node.once('error',failed);node.once('message',answered);node.postMessage(command);
  }),calls,exactReply);
}finally{await node.terminate();}

const page=await openPage(cdp);
try{
  await page.load(site);
  const browser=await page.evaluate(`(async()=>{
    const exactReply=${exactReply.toString()}, trace=${trace.toString()};
    const worker=new Worker('sim-worker-core-math.js');
    try{
      return await trace(order=>new Promise((ok,fail)=>{
          worker.onmessage=e=>ok(e.data);
          worker.onerror=e=>fail(new Error(e.message));
          worker.postMessage(order);
      }),${JSON.stringify(calls)},exactReply);
    }finally{worker.terminate();}
  })()`);
  assert.equal(answers.length,browser.length);
  assert.equal(JSON.parse(answers[0]).mathProvider,provenance.provider);
  for(const [i,actual] of browser.entries())assert.equal(actual,answers[i],'worker reply '+i);
  console.log('matching Node and Chromium worker replies',answers.length);

  await beginSeededPatrol(page,site,'recon',1770);
  await page.until(`JSON.parse(localStorage.getItem('quiet-depths-v1'))?.mathProvider===${JSON.stringify(provenance.provider)}`);
  await page.until('!!navigator.serviceWorker.controller',60000);
  await page.send('Network.enable');
  await page.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await page.load(site);
  await page.until("document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')");
  await page.evaluate("document.getElementById('resume').click()");
  await page.until("!document.getElementById('briefing').open");
  assert.equal(await page.evaluate("JSON.parse(localStorage.getItem('quiet-depths-v1')).mathProvider"),provenance.provider);
  console.log('resumed the tagged patrol offline',provenance.provider);
  assert.equal(heardSince(page.heard),'quiet');
}finally{await page.close();}
