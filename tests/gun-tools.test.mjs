import {pageSource} from './page-source.mjs';
import {call, createGame} from './elm-sim.mjs';
// The deck gun's tools over its sight are an Elm view; the page's own
// listeners work the trigger as a held control, and the aim is checked as
// a command when it arrives.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/GunTools.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the deck gun\'s tools are drawn by their Elm view, the trigger showing its bound key', () => {
  assert.match(page, /<div id="gun-tools-root"><\/div>/);
  assert.doesNotMatch(page, /id="(gun-tools|gun-trigger|aim-gun|gun-sight-status)"/);
  assert.ok(!/\$\('(gun-tools|gun-trigger|aim-gun|gun-sight-status)'\)/.test(app), 'the page no longer reaches into them');
  assert.ok(flake.includes('elm/GunTools.elm'));
  assert.match(elm, /\[ id "gun-trigger"\n\s+, attribute "data-key" "KeyJ"/, 'the trigger is a held control the page\'s listeners find');
  assert.match(elm, /\[ text "HOLD TO FIRE ", kbd \[\] \[ text r\.fireKey \] \]/);
  assert.ok(app.includes("fireKey:page.shortcuts.label('KeyJ')"), 'the trigger shows the key bound to Fire deck gun');
  const s = createGame('recon',31);
  const c = {gun:true, active:true, fireKey:'J', canIssue:false, held:true, aimEnabled:true, ammo:s.gun.ammo, elevation:s.gun.elevation, output:1};
  const limited = call('gunTools.describe', c);
  assert.equal(limited.triggerEnabled, false);
  assert.equal(limited.held, true);
  assert.equal(limited.aimEnabled, false);
  const empty = call('gunTools.describe', {...c, canIssue:true, ammo:0});
  assert.equal(empty.triggerEnabled, false);
  assert.equal(empty.aimEnabled, true);
  assert.match(elm, /classList \[ \( "held", r\.triggerEnabled && r\.held \) \]/, 'a disabled trigger never shows held');
});

test('the aim is checked as the command it was', () => {
  assert.ok(app.includes("gunTools.ports.gunToolsOrder.subscribe(kind=>{const command=ownKey(page.gunToolOrders,kind)?page.gunToolOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();page.updateUI();});"));
  assert.ok(app.includes("aimEnabled:issue&&page.gunToolOrders.aim.enabled()"));
});
