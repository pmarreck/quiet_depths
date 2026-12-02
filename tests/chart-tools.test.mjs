import {pageSource} from './page-source.mjs';
import {call} from './elm-sim.mjs';
// Elm labels the chart's tools and the page checks each command on arrival.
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
  assert.ok(app.includes("if(command){if(page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}\n else{\n  const action=stationControl('chart',{tool:kind});"));
  assert.ok(app.includes("home:{enabled:()=>!page.state.convoy&&(page.state.mission!=='tiebreaker'||page.state.phase==='extract'),run:()=>applyBoatAction('returnHome')}"));
  assert.ok(app.includes("case 'home':patrol.route={...patrol.home};break;"));
  assert.ok(app.includes("recon:{enabled:()=>!!page.state.difficulty.satellite,run:beginReconArea}"));
  assert.ok(app.includes("zoomChart(page.chart,action.factor,r.width/2,r.height/2,r.width,r.height,page.state);\n  }else if(action?.kind==='center')page.chart.follow=true;"));
  const c = {view:'chart', extracting:false, convoy:false, clearEnabled:false, homeEnabled:false, recon:true, reconEnabled:false};
  const home = fields => call('chartTools.describe', {...c, ...fields}).home;
  assert.equal(home({mission:'sneaky-seamen'}).label, 'PLOT GATE B');
  assert.equal(home({mission:'tiebreaker'}).label, 'AWAIT FLEET CLEARANCE');
  assert.equal(home({mission:'tiebreaker', extracting:true}).label, 'PLOT EXTRACTION');
  assert.equal(home({mission:'tiebreaker'}).enabled, false);
});
