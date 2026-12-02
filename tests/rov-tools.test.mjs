import {pageSource} from './page-source.mjs';
import {call, createGame} from './elm-sim.mjs';
import {feedActive} from '../src/controls.js';
import {separation} from '../src/mechanics.js';
import {droneStatus} from '../src/worker-readings.js';
// The ROV's tools are one Elm view started once per group the page places
// apart. Elm formats the readings and the page checks each command.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/RovTools.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));
const IDS = 'drone-tools|drone-monitor|drone-monitor-text|monitor-recall|monitor-boat|drone-instruments|rov-steering-hint|rov-key-hint|deploy-drone|recall-drone|drone-photo';

test('the ROV\'s four groups are drawn by one Elm view, each started with its group', () => {
  for (const root of ['drone-tools-root', 'drone-monitor-root', 'drone-instruments-root', 'rov-steering-hint-root']) assert.match(page, new RegExp(`<div id="${root}"></div>`));
  assert.doesNotMatch(page, new RegExp(`id="(${IDS})"`));
  assert.ok(!new RegExp(`\\$\\('(${IDS})'\\)`).test(app), 'the page no longer reaches into them');
  assert.ok(flake.includes('elm/RovTools.elm'));
  assert.ok(app.includes("[['tools','drone-tools-root'],['monitor','drone-monitor-root'],['instruments','drone-instruments-root'],['steering','rov-steering-hint-root']].map(([group,node])=>globalThis.Elm.RovTools.init({node:$(node),flags:group}))"));
  for (const group of ['tools', 'monitor', 'instruments', 'steering']) assert.match(elm, new RegExp(`"${group}" ->\\n\\s+Ok `), 'the view knows the group ' + group);
  assert.match(elm, /Err name ->\n\s+div \[ class "rov-tools-error" \]/);
  assert.ok(app.includes("for(const id of ['scope-tools','scope-alignment','chart-tools','drone-tools','gun-tools','zoom-tools'])"), 'the page still moves the station buttons by their id');
});

test('each command is checked when it arrives, and the photograph button keeps its bound key', () => {
  assert.ok(app.includes("if(kind==='helm')page.setView('chart');\n else{const command=ownKey(page.rovOrders,kind)?page.rovOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}"));
  assert.ok(app.includes("deploy:{enabled:()=>!droneDeployReason(page.state),"));
  assert.ok(app.includes("recall:{enabled:()=>page.state.drone.mode==='remote',run:()=>recallDrone(page.state)}"));
  assert.ok(app.includes("photo:{enabled:()=>page.view==='drone'&&feedActive(page.state,'drone')&&page.state.photoCooldown===0,run:takePhoto}"));
  const s=createGame('survey',31),ds=droneStatus(s);
  const c={mission:s.mission,rov:true,compact:true,rovTouch:true,active:feedActive(s,'drone'),drone:s.drone,
    deployed:ds.deployed,distance:ds.distance,instrumentDistance:separation(s,s.drone),warning:'Recover ROV',
    controls:{deployEnabled:false,recallEnabled:true,photoEnabled:true,photoKey:'F',keyHint:'Pitch keys',inverted:true}};
  const reading=call('rovTools.describe',{...c,outrunning:true});
  assert.equal(reading.tools.photoLabel,'SURVEY PHOTO');assert.equal(reading.tools.photoKey,'F');assert.equal(reading.tools.photoEnabled,true);assert.equal(reading.tools.deployEnabled,false);assert.ok(app.includes("photoKey:page.shortcuts.label('KeyF')"));
  assert.match(elm, /\[ text \(t\.photoLabel \+\+ " "\), kbd \[\] \[ text t\.photoKey \] \]/, 'the label no longer replaces the key');
  assert.equal(reading.monitor.danger,true);assert.equal(reading.monitor.caution,false);assert.equal(reading.monitor.text,'Recover ROV');
  const caution=call('rovTools.describe',{...c,outrunning:false});
  assert.equal(caution.monitor.danger,false);assert.equal(caution.monitor.caution,true);assert.match(reading.steering.text,/Swipe up to pitch down/);
});
