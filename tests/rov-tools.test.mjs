// The ROV's tools are one Elm view started once per group the page places
// apart; the page words them, says which may be used, and checks each
// command when it arrives.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/RovTools.elm', 'flake.nix'].map(read));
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
  assert.ok(app.includes("if(kind==='helm')setView('chart');\n else{const command=rovOrders[kind];if(command&&view!=='orbit'&&canIssue(state,context())&&command.enabled())command.run();}"));
  assert.ok(app.includes("deploy:{enabled:()=>!droneDeployReason(state),"));
  assert.ok(app.includes("recall:{enabled:()=>state.drone.mode==='remote',run:()=>recallDrone(state)}"));
  assert.ok(app.includes("photo:{enabled:()=>view==='drone'&&feedActive(state,'drone')&&state.photoCooldown===0,run:takePhoto}"));
  assert.ok(app.includes("photoLabel:s.mission==='survey'?'SURVEY PHOTO':'PHOTO',photoKey:keyLabel(bindings.KeyF)"));
  assert.match(elm, /\[ text \(t\.photoLabel \+\+ " "\), kbd \[\] \[ text t\.photoKey \] \]/, 'the label no longer replaces the key');
  assert.ok(app.includes("danger:!!ds.outrunning,caution:!!ds.warning&&!ds.outrunning"), 'the monitor\'s flags are always booleans for the view');
});
