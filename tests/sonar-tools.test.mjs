import {pageSource} from './page-source.mjs';
import {sonarToolsReading} from '../src/extras-readings.js';
import {SONAR_RANGES} from '../src/ui.js';
import {createGame} from './elm-sim.mjs';
// The sonar's tools are an Elm view; the page words them, says which may
// be used, and checks the ping and the scan as commands when they arrive.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SonarTools.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the sonar\'s tools are drawn only by their Elm view', () => {
  assert.match(page, /<div id="sonar-tools-root"><\/div>/);
  assert.doesNotMatch(page, /id="(sonar-tools|imager-controls|imager-profile|imager-transmit|imager-clear|imager-live|mobile-ping)"|data-sonar-range/);
  assert.ok(!/\$\('(sonar-tools|imager-controls|imager-profile|imager-transmit|imager-clear|imager-live|mobile-ping)'\)|data-sonar-range/.test(app), 'the page no longer reaches into them');
  assert.ok(flake.includes('elm/SonarTools.elm'));
  assert.match(elm, /div \[ id "sonar-tools", classList \[ \( "hidden", not r\.shown \) \] \]/);
  assert.match(elm, /\[ \( "survey", "Survey · wide \/ quiet" \), \( "detail", "Detail · fast \/ louder" \) \]/);
});

test('the ping and the scan are checked as commands; the ranges come from the plot\'s own list', () => {
  assert.ok(app.includes("if(command){if(page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}"));
  assert.ok(app.includes("ping:{enabled:()=>page.state.pingCooldown===0&&equipmentOutput(page.state,'sonar')>0,run:doPing}"));
  assert.ok(app.includes("transmit:{enabled:()=>page.instrument!=='bearings'&&(page.state.imagers[page.instrument]||equipmentOutput(page.state,'sonar')>0),"));
  assert.ok(app.includes("else if(kind==='range'&&SONAR_RANGES.includes(Number(value))){page.sonarRange=Number(value);page.pointer.resetSonarZoom();}"), 'a range chosen directly drops a partial wheel or pinch step (tests/page-pointer.test.mjs)');
 const s=createGame('recon',31);s.pingCooldown=1.2;const reading=sonarToolsReading(s,{view:'sonar',instrument:'painter',profile:'detail',transmitEnabled:false,pingEnabled:false,browsing:true,sonarRange:4000});assert.deepEqual(reading.ranges,SONAR_RANGES.map(value=>({value,label:value/1000+' km'})));assert.equal(reading.range,4000);assert.equal(reading.ping,'PING · 2 s');assert.equal(reading.imager.profile,'detail');assert.equal(reading.imager.browsing,false);
  assert.ok(app.includes("else if(kind==='profile'&&page.instrument!=='bearings'&&(value==='survey'||value==='detail'))"));
 assert.ok(app.includes("transmitEnabled:canIssue(s,page.context())&&!!page.sonarCommands.transmit.enabled()"));assert.equal(reading.imager.transmitEnabled,false);
 assert.ok(app.includes("pingEnabled:canIssue(s,page.context())&&page.sonarCommands.ping.enabled()"));assert.equal(reading.pingEnabled,false);
});
