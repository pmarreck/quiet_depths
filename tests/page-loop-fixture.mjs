// Disposable browser clock and held simulation replies, with real patrol snapshots.
import {createGame} from './elm-sim.mjs';
import {useElmSimulation} from '../src/simulation.js';
import {pageLoop} from '../src/page-loop.js';
export function loopFixture(factory=pageLoop){
 const saved=new Map(['performance','requestAnimationFrame','cancelAnimationFrame','devicePixelRatio'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 let now=0,sequence=0;const frames=new Map(),jobs=[],trace=[],calls=[],listeners=new Map();
 const context=new Proxy({},{get:(_,key)=>String(key).endsWith('Gradient')?()=>({addColorStop(){}}):()=>{}});
 const node={width:0,height:0,hidden:true,dataset:{online:'false'},getContext:()=>context,getBoundingClientRect:()=>({width:0,height:0}),style:{setProperty:(...a)=>trace.push(['style',...a])}};
 const nodes=Object.fromEntries(['viewport','world','scope-overlay','tactical','hydrophones','hydrophone-trace','mini-sonar'].map(id=>[id,{...node,dataset:{...node.dataset}}]));
 nodes['chart-relief']={hidden:true,style:{setProperty(){}},replaceChildren(){}};
 nodes.briefing={open:true,addEventListener:(kind,fn)=>listeners.set(kind,fn)};
 for(const [key,value]of Object.entries({performance:{now:()=>now},requestAnimationFrame:fn=>{const id=++sequence;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),devicePixelRatio:1}))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 const patrol=createGame('recon',31);patrol.imagers={scribbler:'survey',painter:'detail'};
 const page={state:patrol,patrolStarted:true,scene:{lampView:'scope',lampSource:null,resize:(...a)=>trace.push(['resize',...a]),render:(s,view,zoom,time,orbit,seconds)=>trace.push(['render',s.patrol.seed,view,time,seconds])},replay:null,paused:false,rate:1,view:'photos',keys:new Set(),recorder:{pending:[],capture:s=>trace.push(['capture',s.patrol.seed,s.time]),take:()=>null},follow:{follow:null,last:null,lostAt:null},orbit:null,zoom:1,instrument:'bearings',lossSoundPlayed:false,resultShown:false,nodes,
 sound:{update:()=>trace.push(['sound']),loss:()=>trace.push(['loss']),replayTailActive:()=>false},
 context:()=>({view:page.view,paused:page.paused,modal:false}),setRate:rate=>{page.rate=rate;trace.push(['rate',rate]);},
 currentPaper:(mode,profile)=>({advance:(s,dt,quality)=>trace.push(['paper',mode,profile,s.patrol.seed,s.time,dt,quality])}),
 stepNotices:prior=>trace.push(['notices',prior.pressure,prior.alert]),exitReplay:()=>{page.replay=null;trace.push(['exitReplay']);},beginReplay:()=>trace.push(['beginReplay']),showResult:()=>{page.resultShown=true;trace.push(['result']);},updateUI:()=>trace.push(['ui']),
 canvasScene:()=>({state:page.state,instrument:'bearings',sonarRange:4000,selected:null,presentationSeconds:loop.presentationSeconds,reducedMotion:false,chart:{x:0,y:0,zoom:1,follow:true},zoom:1,recon:{phase:'idle',progress:0,area:null},reconPlacement:false}),captureEvidence:()=>trace.push(['evidence']),persist:()=>trace.push(['persist']),orbitMinimum:()=>72,
 };
 const step=(s,dt,input)=>{
  calls.push({seed:s.patrol.seed,dt,timeRate:input.timeRate,observation:input.observation,look:input.look,lampInView:input.lampInView});
  trace.push(['step',s.patrol.seed,dt]);
  return new Promise(resolve=>jobs.push(()=>{input.beforeTicks?.(s);for(let i=0;i<2;i++){s.time+=dt/2;input.afterTick?.(s);}resolve();}));
 };
 useElmSimulation({step,act:async(s,action)=>{trace.push(['act',action.kind]);return false;}});
 const loop=factory(page,{step,trace});
 return {page,loop,trace,calls,jobs,frames,
  begin(at=0){now=at;nodes.briefing.open=false;listeners.get('close')();},
  frame(at){now=at;const entry=frames.entries().next().value;if(!entry)throw new Error('No scheduled frame');frames.delete(entry[0]);entry[1](at);},
  async finish(held=loop.testClock.hold()){const finish=jobs.shift();if(!finish)throw new Error('No held reply');finish();const time=await held;return time;},
  dispose(){useElmSimulation(null);for(const [key,descriptor]of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}},
 };
}
