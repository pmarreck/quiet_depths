import {pageSource} from './page-source.mjs';
// Elm words and draws the phone's exact helm order sheet. The page checks
// each order as a command.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';
import {throttlePercent} from '../src/power-plant.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/OrderSheet.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));
const sub = {heading: 31.4, targetHeading: 45, depth: 12, targetDepth: 40, speed: 3.24, targetSpeed: 6};
const sheetReading = (axis, helm, drone) => call('orderSheet.describe', {axis, helm, drone, enabled: true, handled: 5});
const axisReading = (axis, helm, drone) => call('helmReadout.describe', axis, {helm, drone, noise: 20, enabled: true, handled: 5});

test('a closed sheet says nothing', () => {
  assert.deepEqual(sheetReading(null, sub, false), {open: false, axis: '', title: 'HELM ORDER', min: 0, max: 0, step: 1, requested: 0, actual: '', presets: false, enabled: true, handled: 5});
});

test('the sub\'s depth and heading sheets give the helm\'s own limits and the requested value', () => {
  const depth = sheetReading('depth', sub, false), helmDepth = axisReading('depth', sub, false);
  assert.deepEqual(depth, {open: true, axis: 'depth', title: 'SUB DEPTH ORDER', min: helmDepth.min, max: helmDepth.max, step: helmDepth.step, requested: 40, actual: 'ACTUAL 12.0 · REQUESTED 40.0', presets: false, enabled: true, handled: 5});
  const heading = sheetReading('heading', sub, false);
  assert.deepEqual([heading.title, heading.min, heading.max, heading.step, heading.requested, heading.actual], ['SUB HEADING ORDER', 0, 359.9, .1, 45, 'ACTUAL 31.4 · REQUESTED 45.0']);
});

test('the sub\'s speed is set as throttle percent and holds the presets; the ROV\'s is in knots', () => {
  const percent = Math.round(throttlePercent(6));
  assert.deepEqual(sheetReading('speed', sub, false), {open: true, axis: 'speed', title: 'SUB THROTTLE (%)', min: -100, max: 100, step: 1, requested: percent, actual: `ACTUAL 3.2 kn · THROTTLE ${percent}%`, presets: true, enabled: true, handled: 5});
  const rov = {...sub, speed: 1.5, targetSpeed: 2.5}, limits = axisReading('speed', rov, true), sheet = sheetReading('speed', rov, true);
  assert.deepEqual([sheet.title, sheet.min, sheet.max, sheet.step, sheet.requested, sheet.actual, sheet.presets], ['ROV SPEED ORDER', limits.min, limits.max, limits.step, 2.5, 'ACTUAL 1.5 · REQUESTED 2.5', true]);
});

test('the sheet is drawn by its Elm view, which never writes the field while the player types', () => {
  assert.match(page, /<div id="order-sheet-root"><\/div>/);
  assert.doesNotMatch(page, /id="(order-sheet|order-title|order-number|order-slider|close-order|order-actual|speed-sheet-presets)"/);
  assert.ok(!/\$\('(order-sheet|order-title|order-number|order-slider|close-order|order-actual|speed-sheet-presets)'\)/.test(app) && !app.includes('bindOrderRange'));
  assert.ok(flake.includes('elm/OrderSheet.elm'));
  assert.match(elm, /value \(Maybe\.withDefault \(requestedText model\) model\.editing\)/, 'the field shows what the player typed until it loses focus');
  assert.match(elm, /Typed typed ->\n\s+let\n\s+typing : Model\n\s+typing =\n\s+\{ model \| editing = Just typed \}/, 'each keystroke is what the field shows');
  assert.match(elm, /Focused ->\n\s+\( \{ model \| editing = Just \(requestedText model\) \}, Cmd\.none \)/);
  assert.match(elm, /Blurred ->\n\s+\( \{ model \| editing = Nothing \}, Cmd\.none \)/);
  assert.match(elm, /div \[ id "speed-sheet-presets", hidden \(not r\.presets\) \] \[\]/, 'the page places the speed presets in it on a phone');
});

test('the sheet\'s orders are checked as the commands they were', () => {
  assert.ok(app.includes("else if(kind==='set'&&page.orderAxis&&page.view!=='orbit'&&canIssue(page.state,page.context())&&page.pilotEnabled()){\n  const lever=page.orderAxis==='speed'&&page.view!=='drone'?throttleOrder(value):value;\n  page.order(page.orderAxis,from==='slider'&&page.orderAxis==='speed'&&detent?throttleDetent(lever):lever);"));
  assert.ok(app.includes("page.orderSheet.ports.orderSheetReading.send({axis:page.orderAxis,helm:v,drone:rov,enabled:canIssue(s,page.context())&&page.pilotEnabled(),handled:page.orderSheetHandled});"));
  assert.ok(app.includes("if(axis!=='heading'&&axis!=='depth'&&axis!=='speed')return;page.closeDrawer();page.orderAxis=axis;page.updateUI();"));
});
