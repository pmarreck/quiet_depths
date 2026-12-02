import {createGame,refreshReadings} from './elm-sim.mjs';
// Pointer input on the station (typescript/page-pointer.js), driven in Node with a fake viewport
// and document: every rule here is checked against its expected numbers, with no browser and no
// clock. The move from app.js was proven equal to the old handlers separately (stage 3a in
// docs/plan_context/simulation-to-elm.md); these keep the behavior from drifting.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {seeded} from './sim-harness.mjs';
import {chartWorldAt} from '../src/controls.js';
import {pagePointer} from '../src/page-pointer.js';

globalThis.Element ??= class Element {};
const plain = () => Object.assign(new Element(), {closest: () => null});
const near = (a, b) => Math.abs(a - b) < 1e-9;

function node(log, name) {
  const listeners = {};
  return {listeners, clientHeight: 500, contains: () => true,
    addEventListener: (type, fn) => { (listeners[type] ??= []).push(fn); },
    getBoundingClientRect: () => ({left: 10, top: 20, width: 800, height: 500}),
    setPointerCapture: id => log.push(['capture', name, id])};
}

// A page on the given station; `log` gathers every call the input makes of it.
function station(view, options = {}) {
  const log = [], vp = node(log, 'viewport'), doc = node(log, 'document');
  const world = JSON.parse(JSON.stringify(createGame('recon', 3, {difficulty: {drone: true, orbitCamera: true}})));
  Object.assign(world, {depth: 5, scope: true, scopeAngle: 0, scopeSteerBearing: 30, towerAngle: 0, towerPitch: 0, targetSpeed: 0, silent: true}, options.world);
  world.drone.mode = options.droneMode ?? 'remote';
  refreshReadings(world);
  const page = {
    view, instrument: options.instrument ?? 'bearings', zoom: options.zoom ?? 1, paused: !!options.paused,
    chart: {x: world.x, y: world.y, zoom: 1, follow: false, reconArea: null}, orbit: {yaw: 0, pitch: 0},
    sonarRange: options.sonarRange ?? 3000, placing: !!options.placing, compact: options.compact ?? true,
  };
  globalThis.document = doc;
  const input = pagePointer({
    viewport: vp, world: () => world, context: () => ({view, paused: page.paused, modal: false}),
    view: () => view, instrument: () => page.instrument, zoom: () => page.zoom, chart: () => page.chart, orbit: () => page.orbit,
    sonarRange: () => page.sonarRange, setSonarRange: r => { page.sonarRange = r; }, replaying: () => false,
    pilotEnabled: () => view !== 'orbit' && (view !== 'drone' || world.drone.mode === 'remote'), compact: () => page.compact, hasScene: () => true,
    reconFootprint: () => options.reconFootprint ?? 10000, placingRecon: () => page.placing, endReconPlacement: () => { page.placing = false; },
    held: {press: (source, key) => log.push(['press', source, key]), release: source => log.push(['release', source])},
    changeZoom: f => log.push(['changeZoom', f]), zoomOrbit: f => log.push(['zoomOrbit', f]),
    paper: () => ({height: 400, scrollRows: rows => log.push(['scrollRows', rows])}),
    openDrawer: name => log.push(['openDrawer', name]), toast: text => log.push(['toast', text]), updateUI: () => {},
  });
  const fire = (target, type, e) => {
    const event = {target: plain(), pointerId: 1, pointerType: 'mouse', ...e,
      preventDefault: () => log.push(['preventDefault', type]), stopPropagation: () => {}};
    for (const fn of target.listeners[type] ?? []) fn(event);
  };
  const point = (type, x, y, e = {}) => { fire(vp, type, {clientX: x, clientY: y, ...e}); if (type.startsWith('pointer')) fire(doc, type, {clientX: x, clientY: y, ...e}); };
  const touches = list => list.map(([identifier, clientX, clientY]) => ({identifier, clientX, clientY, target: plain()}));
  return {world, page, log, input, vp, doc, point, fire,
    touch: (type, list, changed = list) => fire(vp, type, {touches: touches(list), changedTouches: touches(changed)}),
    wheel: (deltaY, deltaMode = 0) => fire(vp, 'wheel', {deltaY, deltaMode, clientX: 300, clientY: 200}),
    calls: kind => log.filter(entry => entry[0] === kind).map(entry => entry.slice(1))};
}

test('wheel motion at a sonar detent keeps the previous native threshold', () => {
  const ranges = [1500, 3000, 6000];
  for (const start of ranges) for (const delta of [-765, -255, -170, 255, 340, 935]) {
    const s = station('sonar', {sonarRange:start});
    const steps = Math.trunc(Math.log(Math.exp(-delta * .002)) / .17);
    const target = Math.max(0, Math.min(ranges.length - 1, ranges.indexOf(start) - steps));
    s.wheel(delta);
    assert.equal(s.page.sonarRange, ranges[target], `${start} m with wheel delta ${delta}`);
  }
});

test('dragging the periscope turns it .16 degrees a pixel, slower when zoomed, and frees it from the helm', () => {
  const s = station('scope');
  s.point('pointerdown', 100, 100); s.point('pointermove', 150, 100);
  assert.ok(near(s.world.scopeAngle, 8)); assert.equal(s.world.scopeSteerBearing, null);
  const zoomed = station('scope', {zoom: 4});
  zoomed.point('pointerdown', 100, 100); zoomed.point('pointermove', 50, 100);
  assert.ok(near(zoomed.world.scopeAngle, 358), 'wraps past north');
  const paused = station('scope', {paused: true});
  paused.point('pointerdown', 100, 100); paused.point('pointermove', 150, 100);
  assert.equal(paused.world.scopeAngle, 0, 'no orders while paused');
  const deep = station('scope', {world: {depth: 40}});
  deep.point('pointerdown', 100, 100); deep.point('pointermove', 150, 100);
  assert.equal(deep.world.scopeAngle, 0, 'no periscope below 15 m');
});

test('the tower camera and the gun turn and pitch within their stops', () => {
  const tower = station('tower', {world: {depth: 0}});
  tower.point('pointerdown', 100, 100); tower.point('pointermove', 200, -1000);
  assert.ok(near(tower.world.towerAngle, 16)); assert.equal(tower.world.towerPitch, .75);
  tower.point('pointermove', 200, 2000); assert.equal(tower.world.towerPitch, -1.45);
  const gun = station('gun', {world: {depth: 0}});
  gun.world.gun.angle = 0; gun.world.gun.elevation = 0;
  gun.point('pointerdown', 100, 100); gun.point('pointermove', 110, -1000);
  assert.ok(near(gun.world.gun.angle, 1.2)); assert.equal(gun.world.gun.elevation, 85);
  gun.point('pointermove', 110, 2000); assert.equal(gun.world.gun.elevation, -15);
});

test('a chart click within 6 px plots a waypoint; a longer drag pans the chart instead', () => {
  const s = station('chart');
  // 5.1 px from the press: still a click.
  const expected = chartWorldAt({...s.page.chart}, 395 - 10, 301 - 20, 800, 500, s.world);
  s.point('pointerdown', 390, 300); s.point('pointermove', 395, 301); s.point('pointerup', 395, 301);
  assert.deepEqual(s.world.route, expected);
  assert.equal(s.world.targetSpeed, 4); assert.equal(s.world.silent, false); assert.equal(s.world.scopeSteerBearing, null);
  assert.deepEqual(s.calls('toast'), [['Waypoint plotted. Holding requested depth.']]);
  const pan = station('chart'), x = pan.page.chart.x;
  pan.point('pointerdown', 390, 300); pan.point('pointermove', 420, 300); pan.point('pointerup', 420, 300);
  assert.notEqual(pan.page.chart.x, x, 'panned'); assert.equal(pan.world.route ?? null, null, 'and plotted nothing');
});

test('while placing the recon square, a chart click puts a 10 km square there and opens the recon drawer', () => {
  const s = station('chart', {placing: true});
  const expected = chartWorldAt({...s.page.chart}, 400 - 10, 300 - 20, 800, 500, s.world);
  s.point('pointerdown', 400, 300); s.point('pointerup', 400, 300);
  assert.deepEqual(s.page.chart.reconArea, {...expected, size: 10000});
  assert.equal(s.page.placing, false); assert.deepEqual(s.calls('openDrawer'), [['recon']]);
  assert.deepEqual(s.calls('toast'), [['10 km search square placed. Review conditions and request the pass.']]);
  assert.equal(s.world.route ?? null, null);
});

test('the drone steers by mouse drag only in the compact layout, and by touch, each after 6 px', () => {
  const wide = station('drone', {compact: false});
  wide.point('pointerdown', 100, 100);
  assert.deepEqual(wide.calls('capture'), [], 'a mouse drag does not steer in the wide layout');
  const s = station('drone'), before = JSON.stringify(s.world.drone);
  s.point('pointerdown', 100, 100); s.point('pointermove', 104, 104);
  assert.equal(JSON.stringify(s.world.drone), before, 'under 6 px does nothing');
  s.point('pointermove', 130, 100);
  assert.notEqual(JSON.stringify(s.world.drone), before, 'past 6 px it steers');
  const finger = station('drone');
  finger.point('pointerdown', 100, 100, {pointerType: 'touch'});
  assert.deepEqual(finger.calls('capture'), [], 'a touch pointer leaves steering to the touch events');
  const t = station('drone'), still = JSON.stringify(t.world.drone);
  t.touch('touchstart', [[3, 100, 100]]); t.touch('touchmove', [[3, 103, 104]]);
  assert.equal(JSON.stringify(t.world.drone), still);
  t.touch('touchmove', [[3, 100, 140]]);
  assert.notEqual(JSON.stringify(t.world.drone), still);
});

test('the wheel zooms each station at its own rate, counting a line as 16 px and a page as the view', () => {
  const orbit = station('orbit'); orbit.wheel(100);
  assert.ok(near(orbit.calls('zoomOrbit')[0][0], Math.exp(.1)));
  const scope = station('scope'); scope.wheel(100); scope.wheel(3, 1); scope.wheel(1, 2);
  const zooms = scope.calls('changeZoom').map(([f]) => f);
  assert.ok(near(zooms[0], Math.exp(-.2)) && near(zooms[1], Math.exp(-48 * .002)) && near(zooms[2], Math.exp(-500 * .002)));
  const chart = station('chart'), zoom = chart.page.chart.zoom;
  chart.wheel(-100); assert.ok(chart.page.chart.zoom > zoom);
  const photos = station('photos'); photos.wheel(100);
  assert.deepEqual(photos.calls('preventDefault'), [], 'a station without zoom leaves the page to scroll');
});

test('the sonar range steps one range for each .17 of zoom, carrying the remainder until reset', () => {
  const s = station('sonar', {sonarRange: 6000});
  s.wheel(-100);
  assert.equal(s.page.sonarRange, 3000, 'a .2 step closes one range');
  s.wheel(-70);
  assert.equal(s.page.sonarRange, 1500, 'the .03 left over and .14 more make the next');
  const reset = station('sonar', {sonarRange: 6000});
  reset.wheel(-50); reset.input.resetSonarZoom(); reset.wheel(-50);
  assert.equal(reset.page.sonarRange, 6000, 'a reset drops the partial step');
});

test('the scribbler paper scrolls by wheel and by a two-finger drag', () => {
  const s = station('sonar', {instrument: 'scribbler'});
  s.wheel(100);
  assert.ok(near(s.calls('scrollRows')[0][0], 100 * 400 / 405));
  s.touch('touchstart', [[1, 100, 100], [2, 220, 100]]);
  s.touch('touchmove', [[1, 100, 120], [2, 220, 120]]);
  assert.ok(near(s.calls('scrollRows')[1][0], -20 * 400 / 405));
  const pinch = station('sonar', {instrument: 'scribbler'});
  pinch.touch('touchstart', [[1, 100, 100], [2, 220, 100]]); pinch.touch('touchmove', [[1, 60, 100], [2, 260, 100]]);
  assert.deepEqual([...pinch.calls('scrollRows'), ...pinch.calls('changeZoom')], [], 'a pinch neither scrolls the paper nor zooms');
});

test('a pinch zooms the station, and two fingers end a one-finger drag', () => {
  const s = station('scope');
  s.point('pointerdown', 100, 100);
  s.touch('touchstart', [[1, 100, 100], [2, 200, 100]]);
  s.point('pointermove', 150, 100);
  assert.equal(s.world.scopeAngle, 0, 'the drag ended when the second finger landed');
  s.touch('touchmove', [[1, 50, 100], [2, 250, 100]]);
  assert.ok(near(s.calls('changeZoom')[0][0], 2));
});

test('a held step button presses while held and releases with its pointer; the trigger works when steering does not', () => {
  const classes = [];
  const button = (key, disabled = false) => Object.assign(new Element(), {closest: sel => sel === '[data-key]' || sel.startsWith('button') ?
    {disabled, dataset: {key}, setPointerCapture: id => classes.push('capture ' + id), classList: {add: c => classes.push('+' + c), remove: c => classes.push('-' + c)}} : null});
  const s = station('scope');
  s.point('pointerdown', 0, 0, {pointerId: 5, target: button('KeyW')});
  s.point('pointerup', 0, 0, {pointerId: 5, target: button('KeyW')});
  assert.deepEqual([...s.calls('press'), ...s.calls('release')], [['touch:5', 'KeyW'], ['touch:5']]);
  assert.deepEqual(classes, ['capture 5', '+held', '-held']);
  const orbit = station('orbit');
  orbit.point('pointerdown', 0, 0, {pointerId: 6, target: button('KeyW')});
  orbit.point('pointerdown', 0, 0, {pointerId: 7, target: button('KeyJ')});
  assert.deepEqual(orbit.calls('press'), [['touch:7', 'KeyJ']], 'only the trigger, away from the helm');
  const off = station('scope');
  off.point('pointerdown', 0, 0, {target: button('KeyW', true)});
  assert.deepEqual(off.calls('press'), []); assert.deepEqual(off.calls('preventDefault'), []);
});

test('a drag the page cancels does nothing more', () => {
  const s = station('scope');
  s.point('pointerdown', 100, 100); s.input.cancelDrag(); s.point('pointermove', 150, 100);
  assert.equal(s.world.scopeAngle, 0);
});

test('recon placement and its label use the supplied worker footprint', () => {
  const s = station('chart', {placing: true, reconFootprint: 8000});
  s.point('pointerdown', 400, 300); s.point('pointerup', 400, 300);
  assert.equal(s.page.chart.reconArea.size, 8000);
  assert.deepEqual(s.calls('toast'), [['8 km search square placed. Review conditions and request the pass.']]);
});

function pointerTrace(random){
 const pick=values=>values[Math.floor(random()*values.length)];
 return Array.from({length:672},(_,i)=>{
  const view=pick(['scope','tower','gun','chart','orbit','sonar','drone','photos']);
  const state=station(view,{
   instrument:pick(['bearings','bearings','scribbler','painter']),zoom:pick([1,1,2.7,4]),paused:i%13===0,
   world:{depth:pick([0,0,3,12,40]),targetSpeed:(random()-.5)*23},compact:i%9!==0,
   placing:i%7===0,reconFootprint:pick([1500,10000,13800]),droneMode:i%9===0?'return':'remote',
  });
  const startX=90+random()*600,startY=60+random()*300;
  state.point('pointerdown',startX,startY);
  for(let move=0;move<5;move++){
   const distance=pick([1,3,5,12,25,170]);
   state.point('pointermove',startX+(random()-.5)*distance,startY+(random()-.5)*distance);
  }
  state.point('pointerup',startX+6,startY+4);
  for(let j=0;j<9;j++)state.wheel(pick([-120,-17,-400,80,3,30,285]),pick([0,0,0,1,2]));
  const fingers=[[1,startX,startY],[2,startX+75,startY]];
  state.touch('touchstart',fingers);
  if(view==='drone')state.touch('touchmove',[[1,startX+34,startY+25],[2,startX+20,startY-5]]);
  else state.touch('touchmove',[[1,startX-4,startY+28],[2,startX+80,startY+30]]);
  state.touch('touchend',[],fingers);
  const {scopeAngle,scopeSteerBearing,towerAngle,towerPitch,route,targetSpeed,silent,gun,drone}=state.world;
  return {view,log:state.log,chart:state.page.chart,orbit:state.page.orbit,range:state.page.sonarRange,
   scopeAngle,scopeSteerBearing,towerAngle,towerPitch,route,targetSpeed,silent,
   gun:[gun.angle,gun.elevation],rov:[drone.targetHeading,drone.targetDepth,drone.nosePitch]};
 });
}

test('pointer events preserve the prior chart, ROV, range and optical behavior',()=>{
 const trace=pointerTrace(seeded(781));
 assert.equal(trace.length,672);
 assert.equal(createHash('sha256').update(JSON.stringify(trace)).digest('hex'),'5053ee731f7738cd7f5891b3492f308a083f6a3eb3cfc47cfc187dbc2251776c');
});
