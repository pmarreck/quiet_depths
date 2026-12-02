import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,elm,footer,time]=await Promise.all([read('src/index.html'),pageSource(),read('elm/TimeControls.elm'),read('elm/MobileFooter.elm'),read('elm/UiTime.elm')]);

test('the footer\'s time controls are drawn only by their Elm view',()=>{
 assert.match(page,/<div id="time-controls-root"><\/div><\/footer>/);
 assert.doesNotMatch(page,/class="time-controls"|id="save-status"/);
 assert.equal([...page.matchAll(/data-time="/g)].length,0,'no rate button stays in the page');
 assert.match(footer,/\[ id "mobile-time"\n\s+, attribute "data-time" "1"\n\s+, attribute "aria-label" \("Time compression " \+\+ String\.fromInt r\.rate \+\+ " times"\)\n\s+, classList \[ \( "active", r\.rate == 1 \) \]\n\s+, disabled \(not r\.timeEnabled\)/,'the phone footer\'s rate button is its Elm view\'s');
 assert.match(elm,/div \[ class "time-controls" \]\n\s+\(span \[\] \[ text "TIME" \]/);
 assert.match(elm,/button \[ attribute "data-time" \(String\.fromInt rate\), classList \[ \( "active", rate == reading\.rate \) \], disabled \(not reading\.enabled\), onClick \(Choose rate\) \]/);
 assert.match(elm,/\+\+ \[ span \[ class "footer-rule" \] \[\], span \[ id "save-status" \] \[ text save\.text \] \]/);
 assert.match(time,/rates =\n\s+\[ 1, 5, 20 \]/);
 assert.match(elm,/UiTime\.rates/);
 assert.ok(!app.includes("$('save-status')")&&!app.includes("all('[data-time]')"),'the page no longer reaches the footer\'s rate buttons or save status');
});

test('a chosen rate is checked as a command was, and the page reports rate, permission and autosave',()=>{
 assert.ok(app.includes("timeControls.ports.timeOrder.subscribe(({rate:chosen,seq})=>{page.timeHandled=Math.max(page.timeHandled,seq);if(page.view!=='orbit'&&canIssue(page.state,page.context()))page.setRate(chosen);page.sendTime();page.updateUI();});"));
 assert.ok(app.includes("function sendTime(){timeControls.ports.timeReading.send({rate,enabled:canIssue(state,context()),handled:timeHandled});sendFooter();}"));
 assert.ok(app.includes("function setRate(r:number){rate=r;sendTime();}"));
 assert.ok(app.includes("function sendFooter(){mobileFooter.ports.mobileFooterReading.send({rate,timeEnabled:canIssue(state,context())});}"));
 assert.ok(app.includes("mobileFooter.ports.mobileTimeStep.subscribe(()=>{\n if(page.view!=='orbit'&&canIssue(page.state,page.context()))page.setRate(stationControl('cycleTime',{rate:page.rate}));"),'the phone\'s rate steps are checked as a command');
 assert.ok(app.includes('timeControls.ports.autosaveReading.send({patrol:true,photos:result.photosSaved,record:result.recordSaved});'));
 assert.ok(app.includes('timeControls.ports.autosaveReading.send({patrol:false,photos:false,record:false});'));
 assert.ok(app.includes('timeControls.ports.autosaveWarning.subscribe(toast);'));
 assert.match(elm,/Process\.sleep 1400 \|> Task\.perform \(\\_ -> SaveExpired sequence\)/);
 assert.match(elm,/if sequence == current\.sequence then/);
 assert.match(elm,/if warning == prior\.warning then/);
 assert.match(elm,/if reading\.handled >= model\.seq then/);
 assert.match(elm,/timeOrder \{ rate = rate, seq = model\.seq \+ 1 \}/);
});
