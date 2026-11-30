// The sonar's tools are an Elm view; the page words them, says which may
// be used, and checks the ping and the scan as commands when they arrive.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SonarTools.elm', 'flake.nix'].map(read));

test('the sonar\'s tools are drawn only by their Elm view', () => {
  assert.match(page, /<div id="sonar-tools-root"><\/div>/);
  assert.doesNotMatch(page, /id="(sonar-tools|imager-controls|imager-profile|imager-transmit|imager-clear|imager-live|mobile-ping)"|data-sonar-range/);
  assert.ok(!/\$\('(sonar-tools|imager-controls|imager-profile|imager-transmit|imager-clear|imager-live|mobile-ping)'\)|data-sonar-range/.test(app), 'the page no longer reaches into them');
  assert.ok(flake.includes('elm/SonarTools.elm'));
  assert.match(elm, /div \[ id "sonar-tools", classList \[ \( "hidden", not r\.shown \) \] \]/);
  assert.match(elm, /\[ \( "survey", "Survey · wide \/ quiet" \), \( "detail", "Detail · fast \/ louder" \) \]/);
});

test('the ping and the scan are checked as commands; the ranges come from the plot\'s own list', () => {
  assert.ok(app.includes("if(command){if(view!=='orbit'&&canIssue(state,context())&&command.enabled())command.run();}"));
  assert.ok(app.includes("ping:{enabled:()=>state.pingCooldown===0&&operatingFraction(state.systems.sonar)>0,run:doPing}"));
  assert.ok(app.includes("transmit:{enabled:()=>instrument!=='bearings'&&(state.imagers[instrument]||operatingFraction(state.systems.sonar)>0),"));
  assert.ok(app.includes("else if(kind==='range'&&SONAR_RANGES.includes(Number(value))){sonarRange=Number(value);pointer.resetSonarZoom();}"), 'a range chosen directly drops a partial wheel or pinch step (tests/page-pointer.test.mjs)');
  assert.ok(app.includes("ranges:SONAR_RANGES.map(value=>({value,label:value/1000+' km'})),range:sonarRange"));
  assert.ok(app.includes("else if(kind==='profile'&&instrument!=='bearings'&&['survey','detail'].includes(value))"));
  assert.ok(app.includes("transmitEnabled:canIssue(s,context())&&!!sonarCommands.transmit.enabled()"));
  assert.ok(app.includes("pingEnabled:canIssue(s,context())&&sonarCommands.ping.enabled()"));
});
