import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,elm,mobile,torpedo]=await Promise.all([read('src/index.html'),pageSource(),read('elm/GunControl.elm'),read('src/mobile.css'),read('elm/TorpedoControl.elm')]);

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
 assert.ok(app.includes("aim:{enabled:()=>page.view==='gun'&&feedActive(page.state,'gun')&&!!page.gunTarget,run:()=>{const id=page.gunTarget,"));
 assert.match(app,new RegExp("contactsPanel\\.ports\\.contactOrder\\.subscribe\\(\\(\\{id,seq\\}\\)=>\\{page\\.contactsHandled=Math\\.max\\(page\\.contactsHandled,seq\\);page\\.selected=id;page\\.gunTarget=page\\.selected;",""));
 assert.ok(app.includes("const wanted=page.gunTarget||page.selected||'';page.gunTarget=options.some(o=>o.id===wanted)?wanted:'';"));
 // A chosen target is held until handled; opening the sight and deploying claim no new sequence number.
 assert.match(elm,/if reading\.handled >= model\.seq then/);
 assert.match(elm,/gunOrder \{ kind = "target", target = chosen, seq = model\.seq \+ 1 \}/);
 assert.match(elm,/gunOrder \{ kind = "open", target = "", seq = model\.seq \}/);
 assert.match(elm,/gunOrder \{ kind = "decoy", target = "", seq = model\.seq \}/);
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
