import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contact,createGame,fire,fireDeckGun,restore,save,step} from './elm-sim.mjs';
import {environment,patrolReports} from './elm-modules.mjs';
import {renderMath,sceneVessels} from '../src/render-math-elm.js';

const kinds=['tanker','sailboat','motorboat','speedboat'];
const civilians=s=>s.ships.filter(v=>kinds.includes(v.kind));
const options=weather=>({timeOfDay:'night',weather,changing:false});

test('civilian routes reproduce by seed and mostly clear out for war or rough weather',()=>{
 const count=(mission,weather)=>{
  const clear={tanker:0,sailboat:0,motorboat:0,speedboat:0};
  for(let seed=1;seed<=80;seed++){
   for(const ship of civilians(createGame(mission,seed,options(weather)))){
    assert.equal(ship.military,false);
    assert.equal(ship.side,undefined);
    clear[ship.kind]++;
   }
  }
  return clear;
 };
 const peace=count('survey','clear'),war=count('seek-and-destroy','clear'),weather=count('survey','storm');
 assert.ok(peace.tanker>70&&peace.sailboat>60&&peace.motorboat>55,peace);
 assert.ok(peace.speedboat>8&&peace.speedboat<40,peace);
 for(const kind of kinds)assert.ok(war[kind]<peace[kind]*.35,{kind,peace,war});
 assert.ok(0<weather.sailboat&&weather.sailboat<peace.sailboat*.72,{peace,weather});
 assert.ok(weather.motorboat<peace.motorboat*.65,{peace,weather});
 const seeded=Array.from({length:40},(_,i)=>createGame('survey',i+1,options('clear')))
  .find(s=>civilians(s).some(v=>v.kind==='speedboat'));
 assert.ok(seeded);
 assert.deepEqual(civilians(seeded),civilians(createGame('survey',seeded.patrol.seed,options('clear'))));
 const boat=civilians(seeded).find(v=>v.kind==='speedboat'),before={...boat};
 step(seeded,1);
 const meters=Math.hypot(boat.x-before.x,boat.y-before.y);
 assert.ok(meters>21.5&&meters<23,meters);
 assert.deepEqual(restore(save(seeded)),seeded);
});

test('a civilian sinking follows the established neutral-hit and discipline path',()=>{
 for(const kind of kinds){
  const s=createGame('survey',19,options('clear'));
  Object.assign(s,{x:0,y:0,heading:0,targetHeading:0,depth:0,targetDepth:0,speed:0,targetSpeed:0,scope:false,contacts:[]});
  const target={id:'neutral',name:'Civilian test vessel',kind,x:0,y:180,heading:0,speed:0,hull:10,attack:0,alert:0,military:false};
  s.ships=[target];
  contact(s,target,'visual');
  assert.equal(fire(s,target.id),false,kind+' is protected once identified');
  assert.ok(fireDeckGun(s,{bearing:0,elevation:Math.atan2(.6-6,180-16)*180/Math.PI}));
  for(let i=0;i<8&&target.hull>0;i++)step(s,1);
  assert.equal(target.hull,0,kind);
  assert.ok(Number.isFinite(target.neutralHitAt));
  const disciplinary=patrolReports.disciplinaryFinding(s);
  assert.match(disciplinary.reason,/Civilian casualties/);
 }
});

test('an underway sailboat carries directional running lights and all-round red over green',()=>{
 const design=renderMath({operation:'surfaceShipModel',kind:'model',class:'sailboat'});
 assert.deepEqual(design.parts.filter(p=>p.name.endsWith('sail')||p.name==='jib').map(p=>p.name),['mainsail','jib']);
 const mast=design.navigation.filter(l=>l.sector==='all');
 assert.equal(mast.length,2);
 assert.ok(mast[0].position[1]>mast[1].position[1]);
 assert.ok((mast[0].color>>16&255)>(mast[0].color>>8&255));
 assert.ok((mast[1].color>>8&255)>(mast[1].color>>16&255));

 const s=createGame('survey',19,options('clear'));
 const ship={id:'lit-sailboat',kind:'sailboat',x:0,y:0,heading:0,speed:5,hull:100};
 const sea={...environment.environmentAt(s),navigationLights:true};
 const view=(x,y,night=true,underwater=false)=>sceneVessels({time:1,ships:[ship],origin:{x,y},
  underwater,seeSubs:false,sea:{...sea,navigationLights:night},support:s.airSupport,sender:null,lampRange:0})[0];
 assert.deepEqual(view(-70,20).lightSectors,['all','forward','port']);
 assert.deepEqual(view(70,20).lightSectors,['all','forward','starboard']);
 assert.deepEqual(view(0,-80).lightSectors,['all','stern']);
 assert.equal(view(0,80).navigation,true);
 assert.equal(view(0,80,false).navigation,false);
 assert.equal(view(0,80,true,true).navigation,false);
});
