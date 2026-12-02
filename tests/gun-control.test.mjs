import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call,createGame,heardContact,refreshReadings} from './elm-sim.mjs';
import {readingsOf} from '../src/worker-readings.js';
import {contactPanelInput} from '../src/page-panels.js';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,elm,mobile,torpedo,loop]=await Promise.all([read('src/index.html'),pageSource(),read('elm/GunControl.elm'),read('src/mobile.css'),read('elm/TorpedoControl.elm'),read('src/page-loop.js')]);

test('the deck gun and noisemaker are drawn only by their Elm view, beside torpedo control',()=>{
 assert.match(page,/<section class="weapons"><div id="torpedo-control-root"><\/div><div id="gun-control-root"><\/div><\/section>/);
 for(const id of ['gun-ammo','gun-target','open-gun','decoy','decoy-count'])
  assert.doesNotMatch(page,new RegExp(`id="${id}"`),'index.html must not keep a static #'+id);
 for(const id of ['gun-ammo','gun-target','open-gun','decoy','decoy-count'])assert.match(elm,new RegExp(`id "${id}"`),'the Elm view renders #'+id);
 assert.doesNotMatch(app,/(\$|bindCommand)\('(gun-ammo|gun-target|open-gun|decoy|decoy-count)'/);
 assert.match(app,/globalThis\.Elm\.GunControl\.init\(\{node:\$\('gun-control-root'\)\}\)/);
 // The classes the stylesheets select keep their places.
 assert.match(elm,/div \[ class "gun-control" \]\n\s+\[ div \[ class "section-heading" \]/);
 assert.match(elm,/button \[ id "decoy", class "text-button"/);
});

test('every deck gun order has the rule its control had, and the target is the page\'s own choice',()=>{
 assert.deepEqual([...new Set([...elm.matchAll(/gunOrder \{ kind = "(\w+)"/g)].map(m=>m[1]))].sort(),['decoy','open','target']);
 const table=app.match(/const gunOrders=\{([\s\S]*?)\n\};/)[1];
 const rules=Object.fromEntries([...table.matchAll(/^ (\w+):\{enabled:(.*?),run:(.*)\},?$/gm)].map(m=>[m[1],[m[2],m[3]]]));
 assert.deepEqual(rules,{
  open:['()=>true',"()=>page.setView('gun')"],
  decoy:["()=>page.state.decoys>0","()=>decoy(page.state).then(away=>{if(away){page.sound.tone('fire');page.toast('Noisemaker deployed. Turn away and go quiet.');}})"],
 });
 const handler=app.match(/gunControl\.ports\.gunOrder\.subscribe\(\(\{kind,target,seq\}\)=>\{\n([\s\S]*?)\n\}\);/)[1].split('\n');
 assert.deepEqual(handler,[" page.gunHandled=Math.max(page.gunHandled,seq);"," if(kind==='target')page.gunTarget=target;"," const command=ownKey(page.gunOrders,kind)?page.gunOrders[kind]:undefined;",
  " if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();",' page.updateUI();']);
 assert.ok(app.includes("openEnabled:able(page.gunOrders.open.enabled),decoyEnabled:able(page.gunOrders.decoy.enabled),handled:page.gunHandled"));
 // The aim command and a contact's selection read and set the same choice.
 assert.ok(app.includes("aim:{enabled:()=>page.view==='gun'&&feedActive(page.state,'gun')&&sightedGunTarget(),run:aimSelected}"));
 assert.match(app,/function aimSelected\(\)\{\n if\(sightedGunTarget\(\)\)aimGunAt\(page.state,\{target:page.gunTarget\}\);/);
 assert.match(app,/page\.gunTarget=readingsOf\(page\.state\)\.gunTargets\.some\(target=>target.id===id\)\?id:'';/);
 assert.match(loop,/fireDeckGun\(s, \{\.\.\.fire,target:page.gunTarget\|\|null\}\)/);
 // A chosen target is held until handled; opening the sight and deploying claim no new sequence number.
 assert.match(elm,/if reading\.handled >= model\.seq then/);
 assert.match(elm,/gunOrder \{ kind = "target", target = chosen, seq = model\.seq \+ 1 \}/);
 assert.match(elm,/gunOrder \{ kind = "open", target = "", seq = model\.seq \}/);
 assert.match(elm,/gunOrder \{ kind = "decoy", target = "", seq = model\.seq \}/);
});

test('the worker lists visible surface hulls and living aircraft, and Contacts adds only unplotted sightings',()=>{
 const world=createGame('recon',7,{timeOfDay:'dusk',weather:'rain',changing:false});
 const target=(id,overrides={})=>heardContact({id,name:id,bearing:90,range:950,kind:'merchant',identified:true,...overrides});
 const plane=(id,x,altitude,hull=100)=>({id,name:id,x,y:0,altitude,hull,heading:0,speed:70,phase:'search',takeoffUntil:0,attack:0,bank:0,bombDropped:false});
 Object.assign(world,{x:0,y:0,depth:1});
 const range=Math.min(2200,readingsOf(world).environment.opticalRange);
 const hull=(id,x,overrides={})=>({id,name:'Hidden vessel name',kind:'merchant',x,y:0,hull:100,heading:0,
  speed:0,alert:0,attack:999,...overrides});
 world.contacts=[target('first'),target('old',{age:10}),target('sub',{kind:'sub'})];
 world.ships=[hull('first',range/2),hull('silhouette',range*.75),hull('friendly',range/3,{side:'friendly'}),
  hull('sub',range/2,{kind:'sub'}),hull('out-of-sight',range+1),hull('destroyed',range/2,{hull:0})];
 world.aircraft=[plane('Visible',range-.01,85.5),plane('At cutoff',range,24),plane('Beyond cutoff',range+1,22),plane('Destroyed',200,88,0)];
 refreshReadings(world);
 const targets=readingsOf(world).gunTargets;
 assert.deepEqual(targets,[
  {id:'first',name:'first',meters:range/2,aircraft:false,bearing:90,range:range/2},
  {id:'silhouette',name:'Surface vessel',meters:range*.75,aircraft:false,bearing:90,range:range*.75},
  {id:'Visible',name:'Visible',meters:85.5,aircraft:true,bearing:90,range:range-.01},
 ]);
 assert.deepEqual(targets.map(target=>call('gunControl.targetLabel',target)),[
  'first · '+(range/2000).toFixed(1)+' KM','Surface vessel · '+(range*.75/1000).toFixed(1)+' KM','Visible · 86 M ALT']);
 const contacts=contactPanelInput(world,'Visible',2).contacts;
 assert.deepEqual(contacts.map(c=>c.id),['first','old','sub','silhouette','Visible']);
 assert.equal(contacts.at(-1).affiliation,'AIRCRAFT');
 world.depth=1.0001;
 refreshReadings(world);
 assert.deepEqual(readingsOf(world).gunTargets,[]);
 assert.deepEqual(contactPanelInput(world,null,2).contacts.map(c=>c.id),['first','old','sub']);
});

// On a phone, the gun station's contacts drawer shows the deck gun and hides
// torpedo control's heading and tubes, which its Elm view nests in its root.
test('the gun station\'s contacts drawer hides torpedo control\'s heading and tubes',()=>{
 const rule=mobile.match(/([^}]*)\{display:none\}/g).find(r=>r.includes('#torpedo-status'));
 for(const part of ['.torpedo-control>.section-heading','.torpedo-control>.tubes','#fire','#weapon-hint','#torpedo-status'])
  assert.ok(rule.includes('body[data-station=gun][data-drawer=contacts] '+part),part);
 assert.match(torpedo,/div \[ class "torpedo-control" \]\n\s+\[ div \[ class "section-heading" \]/);
 assert.match(torpedo,/, div \[ class "tubes", attribute "aria-label" "Bow tubes"/);
});
