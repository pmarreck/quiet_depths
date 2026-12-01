import {pageSource} from './page-source.mjs';
// The current patrol in the briefing: drawn by elm/CurrentPatrol.elm, worded
// by the page, which acts on its orders: copying the seed, reusing the
// setup, and continuing the patrol, the only way to continue one from the
// briefing. scripts/browser-briefing-check.mjs works it in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake, navigation] = await Promise.all(['src/index.html', 'src/app.js', 'elm/CurrentPatrol.elm', 'flake.nix', 'typescript/briefing-navigation.ts'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the current patrol is drawn by its Elm view where the page drew it', () => {
  assert.match(page, /<div id="current-patrol-root"><\/div>\n<div id="captain-root"><\/div>/);
  assert.doesNotMatch(page, /id="(current-patrol|current-mission|current-seed|current-seed-status|reuse-patrol|resume)"/);
  assert.ok(flake.includes('elm/CurrentPatrol.elm'));
  assert.doesNotMatch(app, /\$\('(current-patrol|current-mission|current-seed|current-seed-status|reuse-patrol|resume)'\)/);
  assert.match(elm, /section \[ id "current-patrol", hidden \(not r\.shown\), attribute "aria-label" "Current patrol" \]/);
  assert.match(elm, /button \[ type_ "button", id "current-seed", title "Copy current patrol seed", attribute "aria-label" \("Copy patrol seed " \+\+ r\.seed\), onClick \(Give "copy"\) \] \[ text \("Seed " \+\+ r\.seed\) \]/);
  assert.match(elm, /button \[ id "resume", class "resume-button", classList \[ \( "hidden", not r\.resumable \) \], onClick \(Give "resume"\) \] \[ text "CONTINUE SAVED PATROL" \]/);
});

test('the page words it from the patrol the briefing shows, each time the briefing opens', () => {
  assert.ok(app.includes("currentPatrolView.ports.currentPatrolReading.send({shown:!!current,mission:current?'Captain '+patrolCaptain(current)+' · '+(MISSIONS.find(m=>m.id===current.mission)?.name??'Unknown mission'):'',\n  seed:current?String(current.patrol.seed):'',status:currentStatus,resumable:!!resumablePatrol(current,undefined)});"));
  assert.ok(app.includes(" seedStatus='';showSeed();currentStatus='';showCurrentPatrol();\n $('briefing').showModal();"));
});

test('its orders copy the seed, reuse the setup, and continue the patrol, the briefing\'s only way to', () => {
  assert.ok(app.includes(" if(kind==='copy'&&current)copySeed(current.patrol.seed,reportCurrent);\n else if(kind==='reuse'&&current)reusePatrol();\n else if(kind==='resume')start();"));
  assert.ok(app.includes(" reportCurrent('Original setup selected. Choose Begin Mission to replay.');"));
  assert.doesNotMatch(navigation, /resume/, 'the briefing\'s keyboard and buttons no longer bind it');
  assert.equal([...app.matchAll(/\bstart\(\)/g)].length, 1, 'nothing else continues a patrol from the briefing');
});
