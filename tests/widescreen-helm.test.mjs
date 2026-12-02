import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';

const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8');
const [page,app,helmCss]=await Promise.all([read('index.html'),pageSource(),read('helm.css')]);
const statusLines=await readFile(new URL('../elm/StatusLines.elm',import.meta.url),'utf8');
const stationNav=await readFile(new URL('../elm/StationNav.elm',import.meta.url),'utf8');

test('the one-line helm status reports actual and ordered heading, depth and speed',()=>{
 assert.equal(call('statusLines.helmText',{heading:49.4,targetHeading:359.7,depth:38.4,targetDepth:90,speed:2.84,targetSpeed:3.094}),
  'HDG 049° → 000° · DEPTH 38 → 90 m · SPEED 2.8 kn · THR 18%');
 assert.equal(call('statusLines.helmText',{heading:-0.4,targetHeading:7,depth:0,targetDepth:0,speed:-1.25,targetSpeed:-1.2}),
  'HDG 000° → 007° · DEPTH 0 → 0 m · SPEED -1.3 kn · THR -30%');
});

test('widescreen keeps the helm on Periscope & Controls and the ROV, with a status line elsewhere',()=>{
 assert.match(page,/<link rel="stylesheet" href="mobile\.css">\n<link rel="stylesheet" href="helm\.css">/,'helm.css loads last so its widescreen rules apply');
 assert.match(page,/<nav id="station-nav-root" class="stations" aria-label="Stations"><\/nav>/);
 assert.match(stationNav,/\{ short = "Scope", label = "PERISCOPE" \}/);
 assert.match(stationNav,/\[ span \[ class "wide-label" \] \[ text " & CONTROLS" \] \]/);
 // The status line is drawn by elm/StatusLines.elm where the page had it.
 assert.match(page,/<div id="status-helm-root"><\/div>/);
 assert.match(statusLines,/div \[ id "helm-status", class "helm-status" \] \[ text \(Maybe.withDefault "" \(Maybe.map helmText reading\.helm\)\) \]/);
 assert.ok(app.includes("page.status.helm={heading:s.heading,"));
 const wide=helmCss.slice(helmCss.indexOf('@media (min-width:1101px)'));
 assert.ok(wide.length<helmCss.length,'widescreen rules sit in a min-width query above the compact layout');
 const hidden='body:not(.orbiting):is([data-station=sonar],[data-station=chart],[data-station=tower],[data-station=gun],[data-station=photos])';
 assert.ok(wide.includes(hidden+' :is(.soundings-strip,.helm-caption,.helm){display:none}'));
 assert.ok(wide.includes(hidden+' .helm-status{display:flex}'));
 assert.ok(helmCss.startsWith('.wide-label,.helm-status,.helm-compass-frame{display:none}'),'compact layouts keep the short tab label and the full helm');
});

test('the widescreen band centers heading between depth and speed sliders',()=>{
 // The depth group is drawn by the Elm helm axis view, titled DEPTH.
 assert.match(page,/<div class="helm-group depth-helm"><div id="depth-axis-root"><\/div><\/div>/);
 assert.match(app,/Elm\.HelmAxis\.init\(\{node:\$\(axis\+'-axis-root'\),flags:\{axis,\.\.\.flags\}\}\)/);
 assert.match(app,/const depthAxis=mountAxis\('depth',\{title:'DEPTH',unit:'METERS',presetsClass:'depth-presets',sublabelId:'depth-label',nudges:\[\]\}\);/);
 // Speed keeps its telegraph presets beside the Elm axis view inside the group.
 assert.match(page,/<div class="helm-group speed-helm"><div id="speed-axis-root"><\/div><div id="speed-helm-presets">/);
 assert.match(app,/const speedAxis=mountAxis\('speed',\{title:'SPEED',unit:'KNOTS',presetsClass:'speed-presets',sublabelId:'noise-label',nudges:\[\]\}\);/);
 // Its children sit in the group's grid through the view's display:contents wrapper.
 assert.ok(helmCss.includes('.propulsion-controls,.axis-controls{display:contents}'));
 for(const part of ['control-label','big-value','ordered','dual-range'])assert.ok(helmCss.includes('.helm>:is(.depth-helm,.speed-helm)>.axis-controls>.'+part),part+' keeps its grid area');
 const band=helmCss.slice(helmCss.indexOf('@media (min-width:1101px)'));
 // Propulsion, depth, heading, then speed with its orders.
 const order=Object.fromEntries([...band.matchAll(/\.helm>\.(propulsion|depth-helm|course-control|speed-helm)\{order:(\d)\}/g)].map(m=>[m[1],+m[2]]));
 assert.deepEqual(order,{propulsion:1,'depth-helm':2,'course-control':3,'speed-helm':4});
 const columns=band.match(/\.helm\{height:\d+px;grid-template-columns:([^}]+)\}/)[1];
 const widths=[...columns.matchAll(/minmax\(0,([\d.]+)fr\)/g)].map(m=>+m[1]);
 assert.equal(widths.length,4);
 assert.equal(widths[0]+widths[1],widths[3],'the heading column sits at the center of the band');
 // Depth runs down from the surface; speed runs up toward ahead.
 assert.ok(band.includes('input[type=range]{inset:0 auto 0 50%;width:3px;height:100%;transform:translateX(-50%);writing-mode:vertical-lr}'));
 assert.ok(band.includes('#depth{direction:ltr}')&&band.includes('#speed{direction:rtl}'));
 assert.ok(band.includes('.helm>.depth-helm .actual-tick{top:var(--actual)}'));
 assert.ok(band.includes('.helm>.speed-helm .actual-tick{top:auto;bottom:var(--actual)'));
});
