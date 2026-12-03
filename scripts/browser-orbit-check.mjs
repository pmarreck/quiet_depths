// Works the orbit camera in a real browser, as a player would: the top bar's
// ORBIT button and its title, entering orbit (focus on Pause), pausing and
// resuming from it, zooming, the transmission readout while an imaging sonar
// transmits, TorpedoCam's follow buttons once a torpedo is in the water
// (following it by button, back to the sub by the 0 key), leaving orbit
// (focus back on ORBIT), and toggling it from the keyboard. Prints each
// reading and exits nonzero on the first that is wrong or if the console was
// not quiet. Each reading after an action waits for the page's answer. The
// patrol has a fixed seed, so it meets the same contacts every run: a random
// one sometimes showed no military contact within 30 s (2026-11-29).
//   node scripts/browser-orbit-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {openPage, beginSeededPatrol, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-orbit-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const press = async (code, key, keyCode) => {
  await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code, key, windowsVirtualKeyCode: keyCode});
  await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code, key, windowsVirtualKeyCode: keyCode});
};
const orbit = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {open: !$('open-orbit').classList.contains('hidden'), title: $('open-orbit').title, tools: !$('orbit-tools').hidden, orbiting: document.body.classList.contains('orbiting'),
    pause: $('orbit-pause').textContent, paused: document.body.classList.contains('paused'), transmission: $('orbit-transmission').hidden ? null : $('orbit-transmission').textContent,
    followShown: !$('torpedo-cam').hidden, follows: [...$('torpedo-cam').querySelectorAll('[data-follow]')].map(b => [b.dataset.follow, b.textContent, b.getAttribute('aria-pressed')]),
    focused: document.activeElement?.id ?? '', station: $('viewport').dataset.station};
})()`);

await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await beginSeededPatrol(page, url, 'recon', 1972);
show('before orbit', await eventually(orbit, o => assert.deepEqual([o.open, o.title, o.tools, o.orbiting], [true, 'Toggle external camera [V]', false, false])));

// Into orbit, pausing and resuming, and zooming.
await click('#open-orbit');
show('in orbit', await eventually(orbit, o => {
  assert.deepEqual([o.tools, o.orbiting, o.pause, o.transmission, o.followShown], [true, true, 'Pause', null, false]);
  assert.deepEqual(o.follows, [['0', 'SUB 0', 'true']]);
  assert.equal(o.focused, 'orbit-pause');
}));
await click('#orbit-pause');
show('paused', await eventually(orbit, o => assert.deepEqual([o.pause, o.paused], ['Resume', true])));
await click('#orbit-pause');
show('resumed', await eventually(orbit, o => assert.deepEqual([o.pause, o.paused], ['Pause', false])));
await page.evaluate("(function () { const pause = document.getElementById('orbit-pause'); pause.click(); pause.click(); })()");
await click('#orbit-in');
await click('#orbit-out');
await click('#orbit-exit');
show('out of orbit', await eventually(orbit, o => assert.deepEqual([o.tools, o.orbiting, o.focused, o.paused], [false, false, 'open-orbit', false])));

// The transmission readout, while the Scribbler transmits.
await click('[data-view="sonar"]');
await page.evaluate(`[...document.querySelectorAll('.sonar-tabs button')].find(b => b.textContent === 'Scribbler').click()`);
await page.until(`[...document.querySelectorAll('.sonar-tabs button')].find(b => b.textContent === 'Scribbler').getAttribute('aria-pressed') === 'true' && !document.getElementById('imager-controls').hidden`);
await click('#imager-transmit');
await page.until(`document.getElementById('imager-transmit').textContent === 'Stop scan'`);
await click('#open-orbit');
show('transmitting', await eventually(orbit, o => assert.deepEqual([o.tools, o.transmission], [true, 'Scribbler transmitting · Increased detection risk'])));
await click('#orbit-exit');
await eventually(orbit, o => assert.deepEqual([o.tools, o.station], [false, 'sonar']));
await click('#imager-transmit');
await page.until(`document.getElementById('imager-transmit').textContent === 'Start scan'`);

// A torpedo in the water: its follow button, then back to the sub by the 0 key. The patrol's
// first military contact is the target; the game holds fire at friendlies and neutrals.
const hostile = `[...document.querySelectorAll('[data-contact]')].find(c => /MILITARY/.test(c.innerText))`;
await page.until(`!!${hostile}`);
const target = await page.evaluate(`${hostile}.dataset.contact`);
await click(`[data-contact="${target}"]`);
await page.until(`!document.getElementById('fire').disabled`);
await click('#fire');
await click('#open-orbit');
show('a torpedo to follow', await eventually(orbit, o => {
  assert.equal(o.followShown, true);
  assert.deepEqual(o.follows, [['0', 'SUB 0', 'true'], ['1', 'T1 1', 'false']]);
}));
await page.evaluate(`(async () => {
  const {OceanScene} = await import('./scene.js');
  const render = OceanScene.prototype.render, samples = [];
  window.torpedoFrameProbe = {samples, stop: () => { OceanScene.prototype.render = render; }};
  OceanScene.prototype.render = function (world, view, zoom, time, camera, seconds) {
    const shot = view === 'orbit' && document.querySelector('[data-follow="1"][aria-pressed="true"]')
      && world.projectiles.find(p => p.owner === 'player');
    if (shot && samples.at(-1)?.shotX !== shot.x && samples.length < 3) {
      samples.push({shotX: shot.x, offset: camera?.focus ? Math.hypot(
        shot.x - camera.focus.x, shot.y - camera.focus.y, shot.depth - camera.focus.depth
      ) : null});
    }
    return render.call(this, world, view, zoom, time, camera, seconds);
  };
})()`);
await click('[data-follow="1"]');
show('following T1', await eventually(orbit, o => assert.deepEqual(o.follows.map(f => f[2]), ['false', 'true'])));
await page.until('window.torpedoFrameProbe.samples.length === 3');
const followed = show('TorpedoCam on new worker frames', await page.evaluate(`(() => {
  const probe = window.torpedoFrameProbe;
  probe.stop();
  return probe.samples;
})()`));
assert.deepEqual(followed.map(p => p.offset), [0, 0, 0], 'the camera and mesh use the same position on each new worker frame');
await press('Digit0', '0', 48);
show('back to the sub', await eventually(orbit, o => assert.deepEqual(o.follows.map(f => f[2]), ['true', 'false'])));

// The keyboard toggles orbit too.
await press('KeyV', 'v', 86);
show('V leaves orbit', await eventually(orbit, o => assert.deepEqual([o.tools, o.focused], [false, 'open-orbit'])));
await press('KeyV', 'v', 86);
show('V enters orbit', await eventually(orbit, o => assert.deepEqual([o.tools, o.focused], [true, 'orbit-pause'])));

// Use the same World and camera in Orbit and Replay, well away from the
// player's boat. A vessel counts as visible only if it changes the WebGL
// picture. The empty frame also controls for water, bubbles, and lighting.
const rendering = await page.evaluate(`(async () => {
  const [{OceanScene}, {elmSimulation, workerTransport}, {bottom}, {renderMath}] = await Promise.all([
    import('./scene.js'), import('./elm-simulation.js'), import('./mechanics.js'), import('./render-math-elm.js')
  ]);
  const worker = new Worker('sim-worker-core-math.js');
  let scene;
  try {
    const sim = await elmSimulation(workerTransport(worker));
    const world = await sim.create('recon', 1972, {weather:'clear', timeOfDay:'day', changing:false});
    const shot = [800, 1200, 1600, 2000, 2400].map(offset => ({
      x:world.x+offset, y:world.y+offset, depth:22, id:1, owner:'player'
    })).find(p => [p.x, p.x+76].every(x => bottom(x,p.y,world.environment.chartSeed)>50));
    if (!shot) throw new Error('No deep water for the TorpedoCam fixture');
    const {focus} = renderMath({
      operation:'torpedoFocus', track:{follow:shot.id,last:null,lostAt:null}, shots:[shot], time:world.time
    });
    if (!focus) throw new Error('TorpedoCam did not supply a tracking position');
    const camera = {focus, distance:76, yaw:Math.PI/2, pitch:-0.16};
    const vessel = world.ships.find(v => v.kind==='merchant');
    if (!vessel) throw new Error('The fixture needs a merchant ship');
    const canvas = document.createElement('canvas');
    scene = new OceanScene(canvas);
    scene.resize(320,240);
    const gl = scene.renderer.getContext();
    const empty = new Uint8Array(canvas.width * canvas.height * 4);
    const occupied = new Uint8Array(empty.length);
    const rows = [];
    for (const view of ['replay', 'orbit']) {
      for (const kind of ['merchant', 'sub']) {
        world.ships = [];
        scene.render(world,view,1,world.time,camera);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,empty);
        world.ships = [{...vessel,kind,x:shot.x-12,y:shot.y,depth:kind==='sub'?shot.depth:0}];
        scene.render(world,view,1,world.time,camera);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,occupied);
        let changed = 0;
        for (let i=0; i<empty.length; i+=4) {
          const red = Math.abs(empty[i]-occupied[i]);
          const green = Math.abs(empty[i+1]-occupied[i+1]);
          const blue = Math.abs(empty[i+2]-occupied[i+2]);
          if (Math.max(red,green,blue)>12) changed++;
        }
        rows.push({view,kind,changed,depth:scene.listener.depth});
      }
    }
    world.noisemaker = {...shot, time:world.time};
    scene.render(world,'orbit',1,world.time,camera);
    const deployed = scene.noisemaker.visible && scene.noisemaker.children.length > 0
      && scene.noisemaker.position.equals(new scene.THREE.Vector3(shot.x,-shot.depth,-shot.y));
    world.noisemaker = null;
    scene.render(world,'orbit',1,world.time,camera);
    if (!deployed || scene.noisemaker.visible) throw new Error('The external view did not follow the deployed noisemaker');
    // Keep the game lights and hull material, and isolate the object from the ocean
    // while sampling the same pixels with two caustic times.
    Object.assign(world,{x:shot.x,y:shot.y,heading:0,ships:[],aircraft:[]});
    const {OrthographicCamera}=scene.THREE;
    const probe=new OrthographicCamera(-20,20,15,-15,.1,100);
    probe.up.set(0,0,-1);
    const capture=()=>{
      const bytes=new Uint8Array(empty.length);
      scene.renderer.render(scene.scene,probe);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      return bytes;
    };
    const caustics=[];
    for(const depth of [5,10,15,35]){
      world.depth=depth;
      const focus={x:world.x,y:world.y,depth};
      scene.render(world,'orbit',1,world.time,{focus,distance:38,yaw:0,pitch:-.15});
      const live=new Set([scene.own,scene.hemi,scene.sun,scene.moon]);
      const visible=new Map(scene.scene.children.map(child=>[child,child.visible]));
      for(const child of visible.keys())child.visible=live.has(child);
      const hull=scene.own.userData.hull, fittings=new Map(scene.own.children.map(child=>[child,child.visible]));
      for(const child of fittings.keys())child.visible=child===hull;
      scene.renderer.setClearColor(0);
      const center=scene.own.position;
      const sample=sign=>{
        probe.position.set(center.x,center.y+sign*26,center.z);
        probe.lookAt(center);
        scene.caustics.causticTime.value=0;
        const first=capture();
        scene.caustics.causticTime.value=1.17;
        const second=capture();
        let changed=0,max=0,luma=0,lit=0;
        for(let i=0;i<first.length;i+=4){
          const delta=Math.max(...[0,1,2].map(k=>Math.abs(first[i+k]-second[i+k])));
          if(delta>0)changed++;
          max=Math.max(delta,max);
          const pixel=(first[i]+first[i+1]+first[i+2])/3;
          if(pixel>0){luma+=pixel;lit++;}
        }
        return {changed,max,luma:luma/lit};
      };
      caustics.push({depth,top:sample(1),belly:sample(-1),strength:scene.caustics.causticStrength.value,
        blur:scene.caustics.causticBlur?.value??null});
      for(const [child,wasVisible] of visible)child.visible=wasVisible;
      for(const [child,wasVisible] of fittings)child.visible=wasVisible;
    }
    return {rows,caustics};
  } finally {
    scene?.renderer.dispose();
    worker.terminate();
  }
})()`);
show('ships rendered from a submerged camera', rendering.rows);
for (const {view,kind,changed,depth} of rendering.rows) {
  assert.ok(depth>10, `${view} fixture must be underwater`);
  assert.ok(changed>100, `${view} must draw the ${kind} hull, got ${changed} changed pixels`);
}
const [near,mid,limit,deep]=show('light projected onto the own hull',rendering.caustics);
assert.ok(near.top.changed>100&&near.top.max>5,'shallow water projects a moving pattern onto the hull');
for(const reading of [near,mid,limit,deep])
  assert.equal(reading.belly.changed,0,`the projection is absent from the underside at ${reading.depth} m`);
assert.ok(mid.top.changed>100&&mid.top.max<near.top.max,'the pattern fades with depth');
assert.equal(limit.top.changed,0,'the pattern is gone at 15 m');
assert.equal(deep.top.changed,0,'the pattern stays gone in deeper water');
assert.ok(mid.blur>near.blur&&mid.strength<near.strength,'the shader broadens and dims the pattern');
assert.ok(deep.top.luma>deep.belly.luma,'overhead light still shades the belly beyond the caustic range');

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
