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
    const {gameMath,mathUncertified,preparePatrolMath}=await import('./game-math.js');
    const patrol=await preparePatrolMath();
    const {bearingFrom,bearingOfPoints,turnDelta,wrapHeading,hullLimit,pressureAt,leakOccurs,implosionOccurs}=patrol;
    const {project,projectContact,distance,separation,rudderYaw,planeFlow,combinedPropulsionSpeed}=patrol;
    const {diveTravel,propellerSample,energyRates,waveDisplacedPose}=patrol;
    const {randomUnit,innerShelfDepth,checkedRatio}=patrol;
    const min=2.2250738585072014e-308, max=Number.MAX_VALUE;
    const inputs=[0,-0,NaN,Infinity,-Infinity];
    for(const x of [Number.MIN_VALUE,min-Number.MIN_VALUE,min,min+Number.MIN_VALUE,0.5,1,3,180,1e307,max-2**971,max])inputs.push(x,-x);
    function reference(a,b){
      if(!b||!(Math.abs(b)<max))return max;
      const divisor=Math.abs(b)<min?Math.sign(b)*min:b;
      const q=a/divisor;
      if(!(Math.abs(q)<max))return max;
      if(a===0)return 0;
      if(Math.abs(q)<min)return (a<0)===(b<0)?min:-min;
      return q;
    }
    for(const a of inputs)for(const b of inputs){
      if(!Object.is(checkedRatio(a,b),reference(a,b)))return ['ratio',String(a),String(b),checkedRatio(a,b),reference(a,b)];
    }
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
    const floor = 2 ** -1022;
    const settled = n => Math.abs(n) <= floor ? 0 : n;
    for(const v of [-Infinity,-4,-2*floor,-floor,-Number.MIN_VALUE,-0,0,Number.MIN_VALUE,floor,2*floor,3.3,Infinity,NaN]){
      for(const depth of [-0,0,Number.MIN_VALUE,floor,2*floor,0.01,30,329.99,330]){
        for(const [speed,pitch,buoyancy,dt] of [[0,-0,0,-0],[0,0,0,0.25],[-4,-0.2,0.8,0.25],[9,0.4,-0.3,0.5],[1,NaN,0,0.25]]){
          const vertical=settled(Math.max(-2.8,Math.min(3.2,v+(buoyancy+(-speed*gameMath.sin(pitch)-v)*0.8)*dt)));
          const expected=[vertical,settled(Math.max(0,Math.min(330,depth+vertical*dt))),speed*gameMath.cos(pitch)];
          if(diveTravel(v,depth,speed,pitch,buoyancy,dt).some((value,i)=>!Object.is(value,expected[i])))
            return ['dive travel',String(v),depth,speed,pitch];
        }
      }
    }
    for(const speed of [-Infinity,-18,-1e-160,-0,0,1e-160,12,20,Infinity,NaN]){
      for(const depth of [-0,1.9,30,220,330,NaN]){
        for(const fraction of [0,0.2,0.7,1,NaN]){
          const radius=1.9, rpm=speed*13*fraction, omega=rpm*Math.PI/30;
          const q=0.5*1025*(gameMath.pow(speed*0.514444,2)+gameMath.pow(omega*radius,2));
          const pressure=q>0?(101325+1025*9.81*Math.max(0,depth-radius)-2300)/q:0;
          const sigma=pressure>0&&pressure<Number.MAX_VALUE?pressure:0;
          const cavitation=rpm!==0&&sigma>0?Math.max(0,Math.min(1,(1.25-sigma)/1.25)):0;
          const expected=[rpm,sigma,cavitation];
          if(propellerSample(speed,depth,fraction,radius).some((value,i)=>!Object.is(value,expected[i])))
            return ['propeller sample',String(speed),depth,fraction];
        }
      }
    }
    for(let i=0;i<=1024;i++){
      const diesel=i/50, battery=(1024-i)/1024, electricRating=16;
      const expected=gameMath.cbrt(gameMath.pow(diesel,3)+gameMath.pow(battery*electricRating,3));
      if(!Object.is(combinedPropulsionSpeed(diesel,battery,electricRating),expected)) return ['combined propulsion',i];
      const speed=(i-512)/25, chargeRate=(i%128)/127, assistDrain=i/1024, surfaceRating=20.5;
      const knots=Math.abs(speed);
      const electric=0.009+0.18*gameMath.pow(knots/electricRating,3);
      const fuel=0.004+0.032*Math.max(0,gameMath.pow(knots/surfaceRating,3)-
        assistDrain/0.2*gameMath.pow(electricRating/surfaceRating,3))+0.1*chargeRate;
      const [actualElectric,actualFuel]=energyRates(speed,chargeRate,assistDrain,electricRating,surfaceRating);
      if(!Object.is(actualElectric,electric)||!Object.is(actualFuel,fuel)) return ['propulsion energy',i];
      const depth=i/80,pitch=(i%64-32)/48,response=(i%128)/127,radius=1.4;
      const heave=(i%256-128)/20,pitchSlope=(i%111-55)/700,rollSlope=(i%201-100)/128;
      const [d,p,r]=waveDisplacedPose(depth,pitch,response,radius,heave,pitchSlope,rollSlope);
      if(!Object.is(d,depth+response*(radius/2-heave))||
         !Object.is(p,pitch+response*gameMath.atan(pitchSlope))||
         !Object.is(r,response*0.45*gameMath.atan(rollSlope))) return ['wave-displaced pose',i];
    }
    const angles=[-Infinity,-1e308,-540.5,-360,-0,0,Number.MIN_VALUE,180,360,1e308,Infinity,NaN];
    const compass=(east,north)=>(gameMath.atan2(east,north)*180/Math.PI+360)%360;
    for(const a of angles){
      if(!Object.is(wrapHeading(a),(a%360+360)%360)) return ['heading wrap',String(a)];
      for(const b of angles){
        if(!Object.is(turnDelta(a,b),(a-b+540)%360-180)) return ['turn delta',String(a),String(b)];
        if(!Object.is(bearingFrom(a,b),compass(a,b))) return ['displacement bearing',String(a),String(b)];
        if(!Object.is(bearingOfPoints(1,-2,a,b),compass(a-1,b+2))) return ['point bearing',String(a),String(b)];
      }
    }
    if(mathUncertified()) return ['ordinary nonfinite inputs poisoned certification'];
    for(const word of [0,1,2147483647,2147483648,4294967295]){
      if(!Object.is(randomUnit(BigInt(word)),word/4294967296)) return ['unsigned patrol draw',word];
    }
    for(let i=-1024;i<=1024;i++){
      const x=i*7.5,y=(i%47)*182.25;
      const reef=155*gameMath.exp(-(gameMath.pow(x-1900,2)+gameMath.pow(y-700,2))/470000);
      const greybank=460*gameMath.exp(-(gameMath.pow(x+3800,2)+gameMath.pow(y-4000,2))/1900000);
      const depth=230+30*gameMath.sin(x/1100)*gameMath.cos(y/900)-reef-greybank;
      if(!Object.is(innerShelfDepth(x,y),depth)) return ['inner shelf depth',i];
    }
    for(const [outer,hull] of [[100,100],[95,82],[12,32],[0,0],[-40,-5],[NaN,60]]){
      const expected=Math.round(220*(0.15+0.35*outer/100+0.5*hull/100));
      if(!Object.is(hullLimit(outer,hull),expected)) return ['hull depth limit',outer,hull];
      for(const depth of [expected,expected+0.1,expected*1.12,expected*1.12+0.1,NaN]){
        const level=expected*1.12<depth?2n:expected<depth?1n:0n;
        if(pressureAt(outer,hull,depth)!==level) return ['pressure level',outer,hull,depth];
      }
    }
    for(const dt of [-0,0,0.125,0.25,1]){
      for(const excess of [-0,0,0.12,0.125,0.5,2,NaN]){
        const leak=-gameMath.expm1(-dt*(0.012+0.075*excess));
        const collapse=-gameMath.expm1(-dt*(excess-0.12)*0.035);
        for(const roll of [0,leak,collapse,0.01,0.99,NaN]){
          if((leakOccurs(dt,excess,roll)!==0n)!==(roll<leak)) return ['leak threshold',dt,excess,roll];
          if((implosionOccurs(dt,excess,roll)!==0n)!==(roll<collapse)) return ['collapse threshold',dt,excess,roll];
        }
      }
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
