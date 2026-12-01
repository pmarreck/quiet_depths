import {pageSource} from './page-source.mjs';
import {chartToolsReading} from '../src/station-tools-readings.js';
import {createGame} from './elm-sim.mjs';
// The chart's tools are an Elm view; the page words the home button, says
// what may be used, and checks the commands when they arrive, while zoom and
// centering move only the chart's view.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/ChartTools.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));
const IDS = 'chart-tools|chart-zoom-out|chart-zoom-in|center-chart|clear-route|plot-home|recon-place';

test('the chart\'s tools are drawn only by their Elm view, which the page still moves by its id', () => {
  assert.match(page, /<div id="chart-tools-root"><\/div>/);
  assert.doesNotMatch(page, new RegExp(`id="(${IDS})"`));
  assert.ok(!new RegExp(`\\$\\('(${IDS})'\\)`).test(app), 'the page no longer reaches into them');
  assert.ok(flake.includes('elm/ChartTools.elm'));
  assert.match(elm, /div \[ id "chart-tools", class "chart-tools", classList \[ \( "hidden", not r\.shown \) \] \]/);
  assert.ok(app.includes("for(const id of ['scope-tools','scope-alignment','chart-tools','drone-tools','gun-tools','zoom-tools'])"));
});

test('clearing, plotting home and the recon area are checked as commands; zoom and centering are the chart\'s', () => {
  assert.ok(app.includes("if(command){if(page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}\n else if(kind==='zoomIn'||kind==='zoomOut')"));
  assert.ok(app.includes("home:{enabled:()=>!page.state.convoy&&(page.state.mission!=='tiebreaker'||page.state.phase==='extract'),run:()=>{page.state.route={...page.state.home};"));
  assert.ok(app.includes("recon:{enabled:()=>!!page.state.difficulty.satellite,run:beginReconArea}"));
  assert.ok(app.includes("zoomChart(page.chart,kind==='zoomIn'?1.4:1/1.4,r.width/2,r.height/2,r.width,r.height,page.state);}\n else if(kind==='center')page.chart.follow=true;"));
 const s=createGame('recon',31),c={view:'chart',extract:false,clearEnabled:false,homeEnabled:false,reconEnabled:false};s.mission='sneaky-seamen';assert.equal(chartToolsReading(s,c).home.label,'PLOT GATE B');s.mission='tiebreaker';assert.equal(chartToolsReading(s,c).home.label,'AWAIT FLEET CLEARANCE');assert.equal(chartToolsReading(s,{...c,extract:true}).home.label,'PLOT EXTRACTION');assert.equal(chartToolsReading(s,c).home.enabled,false);
});
