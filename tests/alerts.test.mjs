import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// The alerts drawn by Elm views: the red beacon, the patrol notices, the
// orbit camera's pressure alarm and the toast. The page decides and words
// them; each view shows them. scripts/browser-panels-check.mjs works them
// in a browser.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,flake,beacon,ticker,pressure,toast]=await Promise.all(['src/index.html','src/app.js','flake.nix','elm/RedBeacon.elm','elm/StatusTicker.elm','elm/PressureWarning.elm','elm/Toast.elm'].map(read));

test('each alert is drawn only by its Elm view',()=>{
 for(const root of ['red-beacon-root','status-ticker-root','pressure-warning-root','toast-root'])assert.match(page,new RegExp(`<(span|div) id="${root}"></(span|div)>`),root);
 assert.doesNotMatch(page,/id="(red-beacon|status-ticker|ticker-items|ticker-next|pressure-warning|toast)"/,'the old markup is gone');
 assert.doesNotMatch(app,/\$\('(red-beacon|status-ticker|ticker-items|ticker-next|pressure-warning|toast)'\)/,'the page no longer reaches into them');
 for(const name of ['RedBeacon','StatusTicker','PressureWarning','Toast'])assert.ok(flake.includes(`elm/${name}.elm`),name+' is in the bundle');
 assert.match(beacon,/span \[ id "red-beacon", classList \[ \( "lit", r\.lit \) \], attribute "aria-label" r\.label, attribute "role" "img" \]/);
 assert.match(pressure,/strong \[ id "pressure-warning", attribute "role" "status", hidden \(not r\.shown\), classList \[ \( "critical", r\.critical \) \] \] \[ text r\.text \]/);
 assert.match(ticker,/div \[ id "status-ticker", hidden \(List\.isEmpty model\.notices\) \]/);
 assert.match(ticker,/button \[ id "ticker-next", attribute "aria-label" "Show next patrol notice", hidden \(not model\.overflows\), onClick Next \]/);
 assert.match(toast,/div \[ id "toast", attribute "role" "status", classList \[ \( "show", model\.shown \) \] \] \[ text model\.text \]/);
});

test('the page decides and words each alert, and the toast hides itself',()=>{
 assert.ok(app.includes("redBeacon.ports.beaconReading.send({lit:alertOn,label:batteryAlert?'Red alert · Critical battery':alertOn?'Red alert':'Red alert off'});"));
 assert.ok(app.includes("function updateTicker(notices){statusTicker.ports.tickerReading.send(notices.map(n=>({id:n.id,text:n.text,critical:!!n.critical})));}"));
 assert.ok(app.includes("pressureWarning.ports.pressureReading.send({shown:view==='orbit'&&!!pressure&&s.status==='patrol',critical:pressure===2,text:(pressure===2?'CRITICAL · IMPLOSION RISK':'PRESSURE ALARM')+' · Rise above '+limit+' m'});"));
 assert.ok(app.includes("function toast(text){toastView.ports.toastReading.send({text,seq:++toastSeq,show:true});}"));
 assert.ok(app.includes("toastView.ports.toastReading.send({text:'',seq:++toastSeq,show:false});"),'a new patrol clears the toast');
 // The toast's view starts before the page's first possible toast.
 assert.ok(app.indexOf("const toastView=globalThis.Elm.Toast.init({node:$('toast-root')});let toastSeq=0;")<app.indexOf("toast('WebGL unavailable"));
 assert.match(toast,/Process\.sleep showFor \|> Task\.perform \(\\_ -> Expired r\.seq\)/);
 assert.match(toast,/Expired seq ->\n\s+if seq == model\.seq then/,'an older message\'s timer leaves a newer one shown');
 assert.match(toast,/showFor =\n\s+4500/);
 assert.match(ticker,/items\.scene\.width > ticker\.viewport\.width/,'the page-through button shows only while the notices overflow');
});
