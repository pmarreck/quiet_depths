import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,elm]=await Promise.all([read('src/index.html'),pageSource(),read('elm/OperationCard.elm')]);

test('the operation card is drawn only by its Elm view',()=>{
 assert.match(page,/<div id="operation-card-root"><\/div>/);
 for(const id of ['operation-card','operation-range','operation-advice','start-rescue','approach-site','hold-position']){
  assert.doesNotMatch(page,new RegExp(`id="${id}"`),'index.html must not keep a static #'+id);
  assert.match(elm,new RegExp(`id "${id}"`),'the Elm view renders #'+id);
  assert.doesNotMatch(app,new RegExp(`(\\$|bindCommand)\\('${id}'`),'app.js must not bind or write #'+id+' directly');
 }
});

test('every order the card sends has a guarded handler, and the buttons follow the same rules',()=>{
 const sent=new Set([...elm.matchAll(/Give "([\w-]+)"/g)].map(m=>m[1]));
 assert.deepEqual([...sent].sort(),['approach','hold','start-rescue']);
 const table=app.match(/const operationOrders=\{([\s\S]*?)\n\};/);
 assert.ok(table,'app.js keeps an operation order table');
 const handled=new Set([...table[1].matchAll(/^ '?([\w-]+)'?:\{enabled:/gm)].map(m=>m[1]));
 assert.deepEqual([...handled].sort(),[...sent].sort());
 assert.ok(app.includes("operationCard.ports.operationOrder.subscribe(kind=>{\n const command=ownKey(page.operationOrders,kind)?page.operationOrders[kind]:undefined;\n if(!command||page.view==='orbit'||!canIssue(page.state,page.context())||!command.enabled())return;\n command.run();page.updateUI();\n});"));
 for(const [flag,kind] of [['startEnabled',"operationOrders['start-rescue']"],['approachEnabled','operationOrders.approach'],['holdEnabled','operationOrders.hold']])
  assert.ok(app.includes(`${flag}:able(page.${kind}.enabled)`),flag);
});

test('the card shows the rescue start only while a rescue can still begin or is under way',()=>{
 assert.match(elm,/hidden \(not r\.operation \|\| r\.survey \|\| r\.completed\)/);
 assert.match(elm,/if r\.underway then\s+"RESCUE UNDERWAY"\s+else\s+"START RESCUE HERE"/);
 assert.match(elm,/if r\.survey then\s+"PLOT SURVEY APPROACH"\s+else\s+"PLOT RESCUE APPROACH"/);
 assert.match(elm,/classList \[ \( "operation-card", True \), \( "hidden", not r\.operation \) \]/);
});

test('each operation order keeps the enabling rule its button had',()=>{
 const table=app.match(/const operationOrders=\{([\s\S]*?)\n\};/)[1];
 const rules=Object.fromEntries([...table.matchAll(/^ '?([\w-]+)'?:\{enabled:(.*?),run:/gm)].map(m=>[m[1],m[2]]));
 assert.deepEqual(rules,{
  'start-rescue':"()=>!!page.state.operation&&!page.state.operation.completed&&page.state.mission!=='survey'&&!!operationConditions(page.state)?.onStation",
  approach:"()=>!!operationApproach(page.state)",
  hold:'()=>true',
 });
});
