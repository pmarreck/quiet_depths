import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call,createGame,refreshReadings} from './elm-sim.mjs';
import {stationMessage} from './status-view.mjs';

const page=await readFile(new URL('../src/index.html',import.meta.url),'utf8');
const app=await pageSource();
const picker=await readFile(new URL('../elm/MissionPicker.elm',import.meta.url),'utf8');
const rovTools=await readFile(new URL('../elm/RovTools.elm',import.meta.url),'utf8');
const settingsPanel=await readFile(new URL('../elm/SettingsPanel.elm',import.meta.url),'utf8');
const statusLines=await readFile(new URL('../elm/StatusLines.elm',import.meta.url),'utf8');
const [device,install]=await Promise.all(['../elm/DeviceProfile.elm','../src/install.js'].map(path=>readFile(new URL(path,import.meta.url),'utf8')));
const css=(await Promise.all(['style.css','controls.css','interface.css','mobile.css','operations.css','warfare.css','atmosphere.css']
 .map(name=>readFile(new URL('../src/'+name,import.meta.url),'utf8')))).join('\n');
const element=(html,open,close)=>{const start=html.indexOf(open);assert.ok(start>=0,'missing '+open);const end=html.indexOf(close,start);assert.ok(end>start,'unclosed '+open);return html.slice(start,end+close.length);};
const profile=(rule,...args)=>call('deviceProfile.'+rule,...args);
const shortcut=(trusted,key,target)=>profile('isHardwareShortcut',{trusted,key,target});

test('Install Game is offered on phones and tablets, never on desktop or inside the installed app',()=>{
 for(const standalone of [false,true])for(const touchFirst of [false,true])for(const appleTouch of [false,true]){
  const expected=!standalone&&(touchFirst||appleTouch);
  assert.equal(profile('offersInstall',{standalone,touchFirst,appleTouch}),expected,JSON.stringify({standalone,touchFirst,appleTouch}));
 }
 assert.ok(install.includes("matchMedia('(hover: none) and (pointer: coarse)')"));
 assert.match(page,/<div id="install-root"><\/div>/);
 assert.match(device,/hidden \(not \(offersInstall model\.traits\)\)/,'the Elm button is hidden unless the device qualifies');
});

test('Apple touch devices are recognized, including iPadOS reporting a desktop browser',()=>{
 const cases=[
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1','iPhone',5,true],
  ['Mozilla/5.0 (iPad; CPU OS 17_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.7 Mobile/15E148 Safari/604.1','iPad',5,true],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15','MacIntel',5,true],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15','MacIntel',0,false],
  ['Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36','Linux armv81',5,false],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36','Win32',10,false],
 ];
 for(const [agent,platform,touches,expected] of cases)assert.equal(profile('appleTouchDevice',agent,platform,touches),expected,platform+' '+touches);
 for(const left of ['', ' ', '/', 'x', '_', '7', 'é', '🙂', '\ud800']) for(const right of ['', ' ', '.', 'z', '_', '8', 'ñ', '🙂', '\udfff']) {
  const agent=left+'iPod'+right;
  assert.equal(profile('appleTouchDevice',agent,'other',0),/\b(iPhone|iPad|iPod)\b/.test(agent),JSON.stringify(agent));
 }
});

test('keyboard hints hide on touch-only devices and return after a hardware shortcut key',()=>{
 for(const touchFirst of [true,false])for(const seen of [true,false])assert.equal(profile('showsKeyboardHints',touchFirst,seen),!touchFirst||seen);
 const body={tagName:'BODY',editable:false};
 assert.equal(shortcut(true,'w',body),true);
 assert.equal(shortcut(true,'Escape',null),true);
 assert.equal(shortcut(false,'w',body),false,'scripted events are not a keyboard');
 for(const key of ['Unidentified','Process'])assert.equal(shortcut(true,key,body),false,key);
 // Typing a captain name or seed on an on-screen keyboard must not reveal hints.
 for(const tagName of ['INPUT','TEXTAREA','SELECT'])assert.equal(shortcut(true,'a',{tagName,editable:false}),false,tagName);
 assert.equal(shortcut(true,'a',{tagName:'DIV',editable:true}),false);
});

test('proactive offline updates require visibility, connectivity and an active worker once per minute',()=>{
 for(const visible of [true,false])for(const online of [true,false])for(const active of [true,false]) {
  const eligible=visible&&online&&active;
  for(const [last,now,due] of [[null,0,true],[0,59999.99,false],[0,60000,true],[1000,61000,true],[2000,1000,false]]) {
   assert.equal(profile('updateDue',last,{visible,online,active,now}),eligible&&due);
  }
 }
});

test('keyboard-only markup is marked so touch-only devices hide it',()=>{
 assert.match(page,/<script type="module" src="install\.js"><\/script>/);
 assert.match(css,/\.touch-only kbd,\.touch-only \.key-only,\.touch-only \.key-guide\{display:none!important\}/);
 assert.match(css,/html:not\(\.touch-only\) \.touch-hint\{display:none\}/);
 assert.match(rovTools,/span \[ id "rov-key-hint", class "key-only" \]/,'the ROV key hint, drawn by its Elm view, is keyboard-only');
 assert.match(page,/<button id="briefing-settings" type="button">Settings<\/button>/);

 // The settings dialog's contents are drawn by its Elm view: the keyboard section, which
 // touch-only devices hide, and the ROV pitch inversion outside it, which applies to touch.
 assert.match(element(page,'<dialog id="settings-dialog"','</dialog>'),/^<dialog id="settings-dialog" aria-labelledby="settings-title"><div id="settings-root"><\/div><\/dialog>$/);
 const part=name=>element(settingsPanel,'\n'+name+' r =\n','\n\n\n');
 const keyboard=part('keyboardSection'),inversion=part('invertLabel'),view=part('view');
 assert.match(keyboard,/section \[ class "key-only", attribute "aria-labelledby" "shortcuts-title" \]/);
 for(const id of ['shortcut-status','shortcut-list','reset-shortcuts'])assert.ok(keyboard.includes('id "'+id+'"'),id+' belongs to the keyboard section');
 assert.ok(inversion.includes('id "invert-rov-pitch"')&&!keyboard.includes('invert-rov-pitch'),'ROV inversion also applies to touch');
 assert.match(view,/h2 \[ id "settings-title" \] \[ text "Settings" \]\n\s+, invertLabel r\n\s+, keyboardSection r\n/);

 // Strip what touch-only devices hide; the field guide must not mention keys.
 const guide=element(page,'<dialog id="help-dialog"','</dialog>')
  .replace(/<span class="key-only">.*?<\/span>/g,'').replace(/<p class="key-guide">.*?<\/p>/g,'').replace(/<[^>]+>/g,' ');
 for(const phrase of [/\bEsc\b/,/\bSpace\b/,/\bW\/S\b/,/\bA\/D\b/,/arrows/,/\bor J\b/,/\bwith F\b/,/\bR limits\b/,/\bBy default W\b/])
  assert.doesNotMatch(guide,phrase);
 // The lowered periscope's hint, drawn by elm/StatusLines.elm: its key for keyboards, rebound or not, its button for touch.
 assert.match(statusLines,/\[ span \[ class "key-only" \] \[ text m\.keyHint \], span \[ class "touch-hint" \] \[ text m\.touchHint \] \]/);
 const world=createGame('recon',1972);Object.assign(world,{depth:12,scope:false});refreshReadings(world);
 assert.deepEqual(stationMessage(world,'scope',true,'Y'),{shown:true,headline:'PERISCOPE OFFLINE',detail:'The mast is lowered. ',keyHint:'Press Y to raise it.',touchHint:'Choose Raise Scope to raise it.'});
 // The briefing's first orders name the pause key from the current bindings.
 assert.match(picker,/Html\.strong \[ class "key-only" \] \[ text \(model\.pauseKey \+\+ " pauses the patrol\."\) \]/);
});
