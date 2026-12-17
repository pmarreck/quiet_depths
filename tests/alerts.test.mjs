import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
 assert.ok(app.includes("function toast(text){toastView.ports.toastReading.send({text,seq:++toastSeq,show:true});}"));
 assert.ok(app.includes("toastView.ports.toastReading.send({text:'',seq:++toastSeq,show:false});"),'a new patrol clears the toast');
 // The toast's view starts before the page's first possible toast.
 const toastMount=app.indexOf("const toastView=globalThis.Elm.Toast.init({node:$('toast-root'),flags:launchQuery.get('toast-ms')});let toastSeq=0;");
 assert.ok(toastMount>=0&&toastMount<app.indexOf("toast('WebGL unavailable"));
 // The page's toast runs the init, update and subscriptions that tests/toast-timing.test.mjs
 // times under a fake clock: the display time from the flags, and an older toast's timer
 // leaving a newer one shown.
 assert.match(toast,/main =\n\s+Browser\.element\n\s+\{ init = init\n\s+, update = update\n\s+, view = view\n\s+, subscriptions = subscriptions\n\s+\}/);
 assert.match(toast,/init override =\n\s+\( \{ text = "", shown = False, seq = 0, showFor = duration override, awaitingFrame = False \}, Cmd\.none \)/,'the view decodes the display time from its flags');
 assert.match(ticker,/items\.scene\.width > ticker\.viewport\.width/,'the page-through button shows only while the notices overflow');
});
