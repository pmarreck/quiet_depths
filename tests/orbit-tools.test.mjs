import {pageSource} from './page-source.mjs';
// Run the actual Elm presentation rules. The browser check exercises the
// complete controller, renderer and ports.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {rememberReadings} from '../src/worker-readings.js';
import {transmissionNotice} from '../src/sonar-transmitters.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/OrbitTools.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));
const shot = (id, owner = 'player') => ({id, owner, x: 0, y: 0, depth: 10});
function withEquipment(s){
 const readings=fixtureReadings({});readings.equipment.outputs.sonar=call('equipment.operatingFraction',s.systems.sonar);
 readings.transmission=call('sonarTransmitters.noticeVariants',s.systems.sonar);
 rememberReadings(s,readings);return s;
}
const patrol = (over = {}) => withEquipment({difficulty: {orbitCamera: true, torpedoCam: true}, projectiles: [], imagers: {scribbler: false, painter: false}, systems: {sonar: 100}, ...over});
const orbitToolsReading = (s, view, paused, follow, sceneAvailable, toggleKey) => call('orbitTools.describe', {
  orbitAllowed: s.difficulty.orbitCamera, torpedoCamAllowed: s.difficulty.torpedoCam, sceneAvailable,
  inOrbit: view === 'orbit', paused, follow, shots: s.projectiles, toggleKey, transmission: transmissionNotice(s)
});
const followButtons = (projectiles, follow) => orbitToolsReading(patrol({projectiles}), 'orbit', false, follow, true, 'V').follows;

test('the follow buttons are the sub, then the player\'s torpedoes in launch order, up to nine, the one followed pressed', () => {
  assert.deepEqual(followButtons([], null), [{digit: 0, label: 'SUB', pressed: true}]);
  assert.deepEqual(followButtons([shot(9), shot(4, 'enemy'), shot(7)], 9), [{digit: 0, label: 'SUB', pressed: false}, {digit: 1, label: 'T1', pressed: false}, {digit: 2, label: 'T2', pressed: true}]);
  assert.equal(followButtons(Array.from({length: 12}, (_, i) => shot(i)), null).length, 10);
});

test('in orbit with TorpedoCam on, the player\'s own running torpedoes can be followed; out of orbit, none', () => {
  const s = patrol({projectiles: [shot(5), shot(3), shot(4, 'enemy')]});
  const inOrbit = orbitToolsReading(s, 'orbit', false, null, true, 'V');
  assert.deepEqual([inOrbit.shown, inOrbit.followShown, inOrbit.follows.map(f => f.label)], [true, true, ['SUB', 'T1', 'T2']]);
  assert.deepEqual(orbitToolsReading(s, 'chart', false, null, true, 'V').follows.map(f => f.label), ['SUB']);
  assert.equal(orbitToolsReading(s, 'chart', false, null, true, 'V').followShown, false);
  const noCam = orbitToolsReading(withEquipment({...s, difficulty: {orbitCamera: true, torpedoCam: false}}), 'orbit', false, null, true, 'V');
  assert.deepEqual([noCam.followShown, noCam.follows.length], [false, 1]);
  assert.equal(orbitToolsReading(patrol(), 'orbit', false, 5, true, 'V').followShown, true, 'a followed torpedo keeps the buttons while the camera holds on it');
});

test('the toggle is offered with the orbit camera allowed and the 3D scene running, its key in its title', () => {
  assert.deepEqual([orbitToolsReading(patrol(), 'sonar', false, null, true, 'V').available, orbitToolsReading(patrol(), 'sonar', false, null, true, 'Y').openTitle], [true, 'Toggle external camera [Y]']);
  assert.equal(orbitToolsReading(patrol(), 'sonar', false, null, false, 'V').available, false);
  assert.equal(orbitToolsReading(patrol({difficulty: {orbitCamera: false, torpedoCam: true}}), 'sonar', false, null, true, 'V').available, false);
});

test('the transmission readout names the imaging sonars transmitting, and says when the sonar is offline', () => {
  assert.equal(orbitToolsReading(patrol(), 'orbit', false, null, true, 'V').transmission, '');
  assert.equal(orbitToolsReading(patrol({imagers: {scribbler: true, painter: false}}), 'orbit', false, null, true, 'V').transmission, 'Scribbler transmitting · Increased detection risk');
  assert.equal(orbitToolsReading(patrol({imagers: {scribbler: true, painter: true}, systems: {sonar: 10}}), 'orbit', true, null, true, 'V').transmission, 'Scribbler + Painter armed · Sonar offline');
});

test('the controls are drawn by their Elm view, started per group where the page drew them', () => {
  assert.match(page, /<span id="sound-root"><\/span><span id="orbit-open-root"><\/span><button id="open-settings">/);
  assert.match(page, /<div id="orbit-tools-root"><\/div>/);
  assert.doesNotMatch(page, /id="(open-orbit|orbit-tools|orbit-transmission|torpedo-cam|orbit-exit|orbit-pause|orbit-in|orbit-out)"/);
  assert.ok(flake.includes('elm/OrbitTools.elm'));
  assert.doesNotMatch(app, /\$\('(open-orbit|orbit-tools|orbit-transmission|torpedo-cam|orbit-exit|orbit-pause|orbit-in|orbit-out)'\)/);
  assert.ok(app.includes("const orbitViews=[['open','orbit-open-root'],['tools','orbit-tools-root']].map(([group,root])=>globalThis.Elm.OrbitTools.init({node:$(root),flags:group}));"));
  assert.match(elm, /groupNamed name =\n\s+case name of\n\s+"open" ->\n\s+Ok Open\n\n\s+"tools" ->\n\s+Ok Tools\n\n\s+_ ->\n\s+Err name/);
});

test('each order does what its button did, and Pause takes focus once the tools are drawn', () => {
  assert.ok(app.includes(" if(kind==='toggle')page.changeOrbit();\n else if(kind==='pause')page.setPaused(!page.paused);\n else if(kind==='zoomIn'&&page.orbit)page.zoomOrbit(1/1.2);\n else if(kind==='zoomOut'&&page.orbit)page.zoomOrbit(1.2);\n else if(kind==='follow')page.followDigit(digit);"));
  assert.ok(app.includes("requestAnimationFrame(()=>document.getElementById('orbit-pause')?.focus({preventScroll:true}));"));
  assert.ok(app.includes("for(const tools of page.orbitViews)tools.ports.orbitReading.send(reading);"));
  assert.doesNotMatch(app, /orbitToolsReading|followButtons/);
});
