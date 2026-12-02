import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TOAST_MS,toastMilliseconds} from '../src/timing-settings.js';
import {call} from './elm-sim.mjs';

// The alerts drawn by Elm views: the red beacon, the patrol notices, the
// orbit camera's pressure alarm and the toast. scripts/browser-panels-check.mjs
// works them in a browser.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,flake,beacon,ticker,pressure,toast]=await Promise.all(['src/index.html','src/app.js','flake.nix','elm/RedBeacon.elm','elm/StatusTicker.elm','elm/PressureWarning.elm','elm/Toast.elm'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('each alert is drawn only by its Elm view',()=>{
 for(const root of ['red-beacon-root','status-ticker-root','pressure-warning-root','toast-root'])assert.match(page,new RegExp(`<(span|div) id="${root}"></(span|div)>`),root);
 assert.doesNotMatch(page,/id="(red-beacon|status-ticker|ticker-items|ticker-next|pressure-warning|toast)"/,'the old markup is gone');
 assert.doesNotMatch(app,/\$\('(red-beacon|status-ticker|ticker-items|ticker-next|pressure-warning|toast)'\)/,'the page no longer reaches into them');
 for(const name of ['RedBeacon','StatusTicker','PressureWarning','Toast'])assert.ok(flake.includes(`elm/${name}.elm`),name+' is in the bundle');
 assert.match(beacon,/span \[ id "red-beacon", classList \[ \( "lit", r\.lit \) \], attribute "aria-label" r\.label, attribute "role" "img" \]/);
 assert.match(pressure,/strong \[ id "pressure-warning", attribute "role" "status", hidden \(not r\.shown\), classList \[ \( "critical", r\.critical \) \] \] \[ text r\.text \]/);
 assert.match(ticker,/div \[ id "status-ticker", hidden \(List\.isEmpty model\.notices\) \]/);
 assert.match(ticker,/button \[ id "ticker-next", attribute "aria-label" "Show next patrol notice", hidden \(not model\.overflows\), onClick Next \]/);
 assert.match(toast,/div \[ id "toast", attribute "role" "status", attribute "data-seq" \(String\.fromInt model\.seq\), classList \[ \( "show", model\.shown \) \] \] \[ text model\.text \]/);
});

test('Elm chooses the alerts from live facts, and the toast hides itself',()=>{
 assert.ok(app.includes("page.redBeacon.ports.beaconReading.send({blackout,criticalBattery:power.critical,pressureAlarm:s.pressureAlarm,\n  seriousRepairs:alert.seriousRepairs,threats:watch.threats.length});"));
 assert.ok(app.includes("page.statusTicker.ports.tickerReading.send(noticeInput(s,optical&&active,page.sound.on,page.view,page.rate,page.paused,blackout));"));
 assert.ok(app.includes("page.pressureWarning.ports.pressureReading.send({station:page.view,status:s.status,level:pressure,limit});"));
 const battery={blackout:false,criticalBattery:true,pressureAlarm:0,seriousRepairs:false,threats:0};
 assert.deepEqual(call('redBeacon.describe',battery),{lit:true,label:'Red alert · Critical battery'});
 assert.deepEqual(call('redBeacon.describe',{...battery,blackout:true}),{lit:false,label:'Red alert · Critical battery'});
 const hull={station:'orbit',status:'patrol',level:2,limit:220};
 assert.deepEqual(call('pressureWarning.describe',hull),{shown:true,critical:true,text:'CRITICAL · IMPLOSION RISK · Rise above 220 m'});
 assert.equal(call('pressureWarning.describe',{...hull,station:'chart'}).shown,false);
 assert.ok(app.includes("function toast(text:string){toastView.ports.toastReading.send({text,seq:++toastSeq,show:true});}"));
 assert.ok(app.includes("toastView.ports.toastReading.send({text:'',seq:++toastSeq,show:false});"),'a new patrol clears the toast');
 // The toast's view starts before the page's first possible toast.
 assert.ok(app.indexOf("const toastView=globalThis.Elm.Toast.init({node:$('toast-root'),flags:toastMilliseconds(location.search)});let toastSeq=0;")<app.indexOf("toast('WebGL unavailable"));
 // The page's toast runs the init, update and subscriptions that tests/toast-timing.test.mjs
 // times under a fake clock: the display time from the flags, and an older toast's timer
 // leaving a newer one shown.
 assert.match(toast,/main =\n\s+Browser\.element\n\s+\{ init = init\n\s+, update = update\n\s+, view = view\n\s+, subscriptions = subscriptions\n\s+\}/);
 assert.match(toast,/init showFor =\n\s+\( \{ text = "", shown = False, seq = 0, showFor = showFor \}, Cmd\.none \)/,'the display time is the page\'s, given as the flags');
 assert.match(ticker,/items\.scene\.width > ticker\.viewport\.width/,'the page-through button shows only while the notices overflow');
});

test('the toast shows for 4.5 s in play; a check shortens it with ?toast-ms=, and nothing else does',()=>{
 assert.equal(TOAST_MS,4500);
 for(const search of ['','?sim=elm','?toast-ms=','?toast-ms=0','?toast-ms=-5','?toast-ms=1.5','?toast-ms=1e3','?toast-ms=60001','?toast-ms=99999','?toast-ms=abc','?toast-ms=%2012'])
  assert.equal(toastMilliseconds(search),4500,search);
 assert.deepEqual(['?toast-ms=1','?toast-ms=40','?sim=elm&toast-ms=120','?toast-ms=60000'].map(toastMilliseconds),[1,40,120,60000]);
});
