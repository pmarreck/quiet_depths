// Exercise outgoing Elm orders against live host state, including a replaced patrol.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pageControls} from '../src/page-controls.js';
import {createGame} from './elm-sim.mjs';

test('station orders read the current patrol and retain command, name and sequence guards',async t=>{
 const callbacks=new Map(),sent=[];
 class Element{constructor(id){this.id=id;}addEventListener(){}getBoundingClientRect(){return {width:800,height:600};}}
 const replacements={document:{getElementById:id=>new Element(id)},HTMLDialogElement:Element,Elm:new Proxy({},{get:(_,module)=>({init:({flags})=>({ports:new Proxy({},{get:(_,port)=>({subscribe(fn){
  const key=module+'.'+port+(module==='HelmAxis'?'.'+flags.axis:'');if(!callbacks.has(key))callbacks.set(key,[]);callbacks.get(key).push(fn);
 },send:value=>sent.push([module,port,value])})})})})})};
 for(const [key,value]of Object.entries(replacements)){const prior=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key]);}
 const original=createGame('recon',31),commands=[],orders=[],tools=[];
 let enabled=true;
 const command={enabled:()=>enabled,run:()=>commands.push('photo')};
 const page={state:original,view:'scope',context:()=>({view:page.view,paused:page.paused,modal:false}),paused:false,pilotEnabled:()=>true,
 hasScene:()=>true,canOrbit:()=>false,stationChanged:change=>{page.view=change.view;},
 shortcuts:{label:()=> 'Esc'},updateUI(){},
 currentPaper:()=>({clear:()=>tools.push('clear'),showLive:()=>tools.push('live')}),
 pointer:{resetSonarZoom:()=>tools.push('resetZoom')},chart:{x:0,y:0,zoom:1,follow:false},rate:1,
 periscopeOrders:{photo:command},selectedProfiles:{scribbler:'survey',painter:'survey'},instrument:'bearings',sonarRange:6000,
 order:(axis,value)=>{orders.push([axis,value]);return true;},orderSheetHandled:0,gunHandled:0,contactsHandled:0,torpedoHandled:0,timeHandled:0,
 assignDamageControl(){},beginReconArea(){},start(){},setRate(value){page.rate=value;},openBriefing(){},openOrder(){},sendTime(){},sound:{update(){}},
 sonarCommands:{},rovOrders:{},chartOrders:{},boatOrders:{},propulsionOrders:{},gunToolOrders:{},gunOrders:{},torpedoOrders:{},operationOrders:{},reconRequest:{}};
 const mounted=pageControls(page),send=(key,value)=>{const handlers=callbacks.get(key);assert.ok(handlers?.length,key+' is wired');for(const fn of handlers)fn(value);};
 send('PeriscopeTools.periscopeOrder','photo');assert.equal(commands.length,3,'all three tool groups use the same command guard');
 enabled=false;send('PeriscopeTools.periscopeOrder','photo');assert.equal(commands.length,3);
 enabled=true;page.paused=true;send('PeriscopeTools.periscopeOrder','photo');assert.equal(commands.length,3);
 page.paused=false;page.view='orbit';send('PeriscopeTools.periscopeOrder','photo');assert.equal(commands.length,3);
 page.view='scope';send('PeriscopeTools.periscopeOrder','toString');assert.equal(commands.length,3,'inherited names are not commands');
 const current=createGame('survey',44);current.engine='diesel';current.silent=false;current.imagers.painter='survey';page.state=current;
 send('EngineTelegraph.ringTelegraph',{lever:3,quiet:true});assert.deepEqual(orders,[['speed',3]]);assert.equal(current.engine,'electric');assert.equal(current.silent,true);
 assert.equal(original.silent,false,'the replaced patrol is untouched');
 send('SonarTabs.chooseSonar','painter');assert.equal(page.instrument,'painter');send('SonarTabs.chooseSonar','toString');assert.equal(page.instrument,'painter');
 send('SonarTools.sonarToolsOrder',{kind:'profile',value:'detail'});assert.equal(current.imagers.painter,'detail');assert.equal(original.imagers.painter,null);
 send('SonarTools.sonarToolsOrder',{kind:'profile',value:'unknown'});assert.equal(current.imagers.painter,'detail');
 send('SonarTools.sonarToolsOrder',{kind:'clear',value:''});assert.deepEqual(tools,[]);
 send('SonarTabs.chooseSonar','scribbler');
 send('SonarTools.sonarToolsOrder',{kind:'clear',value:''});
 send('SonarTools.sonarToolsOrder',{kind:'live',value:''});
 send('SonarTools.sonarToolsOrder',{kind:'range',value:'3000'});assert.equal(page.sonarRange,3000);
 send('SonarTools.sonarToolsOrder',{kind:'range',value:'2999'});assert.equal(page.sonarRange,3000);
 assert.deepEqual(tools,['clear','live','resetZoom']);
 send('ChartTools.chartToolsOrder','center');assert.equal(page.chart.follow,true);
 page.paused=true;
 send('ChartTools.chartToolsOrder','zoomIn');assert.equal(page.chart.zoom,1.4);
 send('ChartTools.chartToolsOrder','zoomOut');assert.equal(page.chart.zoom,1);
 page.paused=false;
 for(const step of [5,20,1]){
  send('MobileFooter.mobileTimeStep',null);
  assert.equal(page.rate,step);
 }
 page.paused=true;
 send('MobileFooter.mobileTimeStep',null);assert.equal(page.rate,1);
 page.paused=false;
 send('HelmAxis.axisOrder.heading',{kind:'set',value:45,seq:7});page.paused=true;
 send('HelmAxis.axisOrder.heading',{kind:'set',value:90,seq:8});assert.deepEqual(orders.at(-1),['heading',45]);
 const reading={helm:{heading:0,targetHeading:45,depth:10,targetDepth:10,speed:2,targetSpeed:2},drone:false,noise:20,enabled:false};
 mounted.headingAxis.send(reading);assert.deepEqual(sent.at(-1),['HelmAxis','axisReading',{...reading,handled:8}],'a refused order is still acknowledged');
 const switching=mounted.requestStation({action:'select',view:'chart'});
 const [module,port,request]=sent.at(-1);
 assert.deepEqual([module,port,request.view],['StationNav','stationRequested','chart']);
 assert.equal(page.view,'scope','the host waits for the Elm decision');
 send('StationNav.stationChanged',{id:request.id,view:'chart',previous:'scope',paused:false,effect:'switch',zoom:'chart'});
 await switching;
 assert.equal(page.view,'chart');
 page.paused=false;page.orderAxis='speed';
 const beforeSheet=orders.length;
 send('OrderSheet.orderSheetOrder',{kind:'set',axis:'depth',drone:false,value:8.5,seq:9});
 send('OrderSheet.orderSheetOrder',{kind:'set',axis:'speed',drone:true,value:8.5,seq:10});
 assert.equal(orders.length,beforeSheet,'a stale axis or vehicle cannot turn a converted speed into another order');
 assert.equal(page.orderSheetHandled,10,'rejected sheet orders are acknowledged');
 send('OrderSheet.orderSheetOrder',{kind:'set',axis:'speed',drone:false,value:8.5,seq:11});
 assert.deepEqual(orders.slice(beforeSheet),[['speed',8.5]],'the matching order reaches the current helm as sent');
});
