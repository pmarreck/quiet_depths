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

  const projectionMatches=await page.evaluate(`(async()=>{
    const {gameMath,preparePatrolMath}=await import('./game-math.js');
    const {project,projectContact,distance,separation,rudderYaw,planeFlow,combinedPropulsionSpeed}=await preparePatrolMath();
    for(let i=-1024;i<=1024;i++){
      const x=i*1.25,y=i/7,heading=i*0.75,speed=(i%23)*0.875,dt=(i%11)*0.125;
      const angle=heading*Math.PI/180;
      const [east,north]=project(x,y,heading,speed,dt);
      if(!Object.is(east,x+gameMath.sin(angle)*speed*dt) ||
         !Object.is(north,y+gameMath.cos(angle)*speed*dt)) return ['movement',i];
      const [contactEast,contactNorth]=projectContact(x,y,speed,heading,dt);
      if(!Object.is(contactEast,x+speed*dt) || !Object.is(contactNorth,y+heading*dt)) return ['contact',i];
      if(!Object.is(distance(x,y,speed,heading),gameMath.hypot(x-speed,y-heading))) return ['distance',i];
      if(!Object.is(separation(x,y,dt,speed,heading,0.125),gameMath.hypot(x-speed,y-heading,dt-0.125))) return ['separation',i];
    }
    for(const speed of [-Infinity,-20,-0,0,Number.MIN_VALUE,4.75,20,Infinity,NaN]){
      const flow=gameMath.tanh(speed/5);
      for(const rudder of [-1,-0,0,0.43,1]){
        if(!Object.is(rudderYaw(speed,rudder,0.25),3*flow*rudder*0.25)) return ['rudder yaw',String(speed),String(rudder)];
      }
      if(!Object.is(planeFlow(speed),flow*flow)) return ['dive-plane flow',String(speed)];
    }
    for(let i=0;i<=1024;i++){
      const diesel=i/50, battery=(1024-i)/1024, electricRating=16;
      const expected=gameMath.cbrt(gameMath.pow(diesel,3)+gameMath.pow(battery*electricRating,3));
      if(!Object.is(combinedPropulsionSpeed(diesel,battery,electricRating),expected)) return ['combined propulsion',i];
    }
    return null;
  })()`);
  assert.equal(projectionMatches,null,'compiled patrol math matches separately evaluated scalar operations');

  await beginSeededPatrol(page,site,'recon',1770);
  await page.until(`JSON.parse(localStorage.getItem('quiet-depths-v1'))?.mathProvider===${JSON.stringify(provenance.provider)}`);
  await page.until('!!navigator.serviceWorker.controller',60000);
  const saved=JSON.parse(await page.evaluate("localStorage.getItem('quiet-depths-v1')"));
  const previousProvider='core-math-wasm/sha256:545cf90905125a282b7e13385ecfebbf450d8e5e90474d65f8d4e1de2578a060';
  saved.mathProvider=previousProvider;
  // The game saves before navigating away. Install the fixture after leaving
  // the running patrol so its autosave cannot overwrite the previous tag.
  await page.setStorage(site,{'quiet-depths-v1':JSON.stringify(saved)});
  await page.send('Network.enable');
  await page.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await page.load(site);
  await page.until("document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')");
  assert.equal(await page.evaluate("JSON.parse(localStorage.getItem('quiet-depths-v1')).mathProvider"),previousProvider,
    'the persisted snapshot still carries the previous provider at the briefing');
  await page.evaluate("document.getElementById('resume').click()");
  await page.until("!document.getElementById('briefing').open");
  await page.until(`JSON.parse(localStorage.getItem('quiet-depths-v1'))?.mathProvider===${JSON.stringify(provenance.provider)}`);
  console.log('resumed a patrol from the previous CoreMath digest offline',provenance.provider);
  assert.equal(heardSince(page.heard),'quiet');
}finally{await page.close();}
