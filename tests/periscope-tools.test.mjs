import {pageSource} from './page-source.mjs';
import {periscopeReading} from '../src/station-tools-readings.js';
import {createGame} from './elm-sim.mjs';
// The periscope's tools are one Elm view started once per group the page
// places separately; the page words them, says which may be used, and
// checks each order as a command when it arrives.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/PeriscopeTools.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the periscope\'s three groups are drawn by one Elm view, each started with its group', () => {
  assert.match(page, /<div id="scope-alignment-root"><\/div><div id="scope-tools-root"><\/div>/);
  assert.match(page, /<div id="zoom-tools-root"><\/div>/);
  assert.doesNotMatch(page, /id="(scope-toggle|photo|zoom-readout|zoom-in|zoom-out|scope-align-toggle|center-scope|steer-scope)"/);
  assert.ok(!/\$\('(scope-toggle|photo|zoom-readout|zoom-in|zoom-out|scope-align-toggle|center-scope|steer-scope)'\)/.test(app), 'the page no longer reaches into them');
  assert.ok(flake.includes('elm/PeriscopeTools.elm'));
  assert.ok(app.includes("[['alignment','scope-alignment-root'],['mast','scope-tools-root'],['zoom','zoom-tools-root']].map(([group,node])=>globalThis.Elm.PeriscopeTools.init({node:$(node),flags:group}))"));
  for (const group of ['alignment', 'mast', 'zoom']) assert.match(elm, new RegExp(`"${group}" ->\\n\\s+Ok `), 'the view knows the group ' + group);
  assert.match(elm, /Err name ->\n\s+div \[ class "periscope-tools-error" \]/, 'a group it does not know shows as an error');
  // The page still moves each group by its id between the phone's station actions and the view.
  for (const id of ['scope-alignment', 'scope-tools', 'zoom-tools']) assert.match(elm, new RegExp(`id "${id}"`));
  assert.ok(app.includes("for(const id of ['scope-tools','scope-alignment','chart-tools','drone-tools','gun-tools','zoom-tools'])"));
});

test('each order is checked as the command it was, and the photograph key follows its binding', () => {
  assert.ok(app.includes("tools.ports.periscopeOrder.subscribe(kind=>{const command=ownKey(page.periscopeOrders,kind)?page.periscopeOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();page.updateUI();});"));
  assert.ok(app.includes("mast:{enabled:()=>equipmentOutput(page.state,'periscope')>0,run:scopeToggle}"));
  assert.ok(app.includes("photo:{enabled:()=>feedActive(page.state,'scope')&&page.state.photoCooldown===0&&!scopeWashed(page.state),run:takePhoto}"));
  assert.ok(app.includes("zoomIn:{enabled:()=>feedActive(page.state,page.view)&&page.zoom<opticalZoomLimit(page.view),run:()=>changeZoom(1.3)}"));
  assert.ok(app.includes("zoomOut:{enabled:()=>feedActive(page.state,page.view)&&page.zoom>1,run:()=>changeZoom(1/1.3)}"));
  assert.ok(app.includes("zoomReset:{enabled:()=>feedActive(page.state,page.view),run:()=>changeZoom(1/page.zoom)}"), 'the readout returns to the lowest magnification');
  assert.ok(app.includes("photoKey:page.shortcuts.label('KeyF')"), 'the photograph button shows the key bound to it');
 assert.ok(app.includes("mastKey:page.shortcuts.label('KeyP')"));const reading=periscopeReading(createGame('recon',31),{view:'scope',zoom:2,tower:false,active:true,mastKey:'P',photoKey:'F',alignEnabled:false,mastEnabled:true,photoEnabled:false,zoomInEnabled:false,zoomOutEnabled:true});assert.equal(reading.mast.key,'P');assert.equal(reading.mast.photoKey,'F');assert.equal(reading.zoom.readout,'12×');assert.equal(reading.zoom.inEnabled,false);assert.equal(reading.zoom.outEnabled,true);assert.equal(reading.alignEnabled,false);
  assert.match(elm, /text "TAKE PHOTOGRAPH ", kbd \[\] \[ text m\.photoKey \]/);
});
