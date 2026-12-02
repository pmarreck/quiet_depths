import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,elm]=await Promise.all([read('src/index.html'),pageSource(),read('elm/TorpedoControl.elm')]);
const fn=(name,next)=>elm.match(new RegExp(`\\n${name} [a-z]+ =\\n([\\s\\S]*?)\\n\\n\\n${next}`))[1].replace(/\s+/g,' ').trim();

test('torpedo control is drawn only by its Elm view, beside the deck gun panel',()=>{
 assert.match(page,/<section class="weapons"><div id="torpedo-control-root"><\/div><div id="gun-control-root"><\/div>/);
 for(const id of ['torp-count','tube-port','tube-starboard','run-limit','run-readout','fire','weapon-hint','torpedo-status'])
  assert.doesNotMatch(page,new RegExp(`id="${id}"`),'index.html must not keep a static #'+id);
 for(const id of ['torp-count','run-limit','run-readout','fire','weapon-hint','torpedo-status'])assert.match(elm,new RegExp(`id "${id}"`),'the Elm view renders #'+id);
 assert.match(elm,/b \[ id \("tube-" \+\+ tube\.key\), classList \[ \( "ready", state == Ready \) \] \]/);
 assert.doesNotMatch(app,/(\$|bindCommand)\('(torp-count|tube-port|tube-starboard|run-limit|run-readout|fire|weapon-hint|torpedo-status)'/);
 assert.match(app,new RegExp("globalThis\\.Elm\\.TorpedoControl\\.init\\(\\{node:\\$\\('torpedo-control-root'\\),flags:\\{maxRun:maxRun\\(page\\.state\\)\\}\\}\\)",""));
});

test('every torpedo order has a guarded handler with the rule its control had',()=>{
 assert.deepEqual([...new Set([...elm.matchAll(/torpedoOrder \{ kind = "(\w+)"/g)].map(m=>m[1]))].sort(),['fire','run']);
 const table=app.match(/const torpedoOrders=\{([\s\S]*?)\n\};/)[1];
 const rules=Object.fromEntries([...table.matchAll(/^ (\w+):\{enabled:(.*?),run:(.*)\},?$/gm)].map(m=>[m[1],[m[2],m[3]]]));
 assert.deepEqual(rules,{
  fire:["()=>!!page.state.contacts.find(c=>c.id===page.selected)&&equipmentOutput(page.state,'tubes')>0&&torpedoTubes(page.state).next!==null&&page.state.depth<=100",'()=>launchSelected()'],
  run:['()=>true','setRun'],
 });
 assert.ok(app.includes("page.state.runSetting=stationAction('run',{value,limit:maxRun(page.state)});"));
 const handler=app.match(/torpedoControl\.ports\.torpedoOrder\.subscribe\(\(\{kind,value,seq\}\)=>\{\n([\s\S]*?)\n\}\);/)[1].split('\n');
 assert.deepEqual(handler,[" page.torpedoHandled=Math.max(page.torpedoHandled,seq);"," const command=ownKey(page.torpedoOrders,kind)?page.torpedoOrders[kind]:undefined;",
  " if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run(value);",' page.updateUI();']);
 assert.ok(app.includes("fireEnabled:able(page.torpedoOrders.fire.enabled),runEnabled:able(page.torpedoOrders.run.enabled),handled:page.torpedoHandled"));
 // A set run is held until handled, as on the helm sliders; a launch claims no new sequence number.
 assert.match(elm,/if reading\.handled >= model\.seq then/);
 assert.match(elm,/torpedoOrder \{ kind = "fire", value = 0, seq = model\.seq \}/);
});

test('tubes and the target hint read as they always have',()=>{
 assert.equal(fn('tubeState','tubeText'),'if tube.offline then Offline else case tube.remaining of Nothing -> Empty Just remaining -> if remaining == 0 then Ready else Reloading remaining');
 assert.match(elm,/Reloading remaining ->\n\s+"Reload " \+\+ String\.fromInt \(ceiling remaining\) \+\+ " s"/);
 assert.equal(fn('hint','tubeView'),'case target of Nothing -> "Select a contact to set firing bearing." Just t -> if t.side == "friendly" then "Confirmed friendly. Hold fire." else if t.probableSide == "friendly" && not t.identified then "Probable friendly. Check identification." else if t.identified && not t.military then "Identified neutral. Hold fire." else "Firing bearing " ++ t.bearing ++ "° true. Seeker may choose another target."');
});
