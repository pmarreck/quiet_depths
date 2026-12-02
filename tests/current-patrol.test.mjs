import {pageSource} from './page-source.mjs';
// Elm draws and words the current patrol in the briefing and chooses the
// saved conditions when the player asks to reuse its setup.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';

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

test('Elm words the current patrol and leaves Continue available only during a live patrol', () => {
  assert.ok(app.includes('currentPatrolView.ports.currentPatrolReading.send({patrol,status:currentStatus});'));
  assert.ok(app.includes(" seedStatus='';showSeed();currentStatus='';showCurrentPatrol();\n $('briefing').showModal();"));
  const facts={mission:'recon',seed:4294967295,startHour:18,startWeather:'rain',changing:false};
  const describe=(status,extra={})=>call('currentPatrol.describe',{patrol:{captain:'Nell',status,facts:{...facts,...extra}},status:'copied'});
  assert.deepEqual(describe('patrol'),{shown:true,mission:'Captain Nell · A quiet observation',seed:'4294967295',status:'copied',resumable:true});
  assert.equal(describe('won').resumable,false);
  assert.equal(describe('patrol',{mission:'legacy'}).mission,'Captain Nell · Unknown mission');
  assert.deepEqual(call('currentPatrol.describe',{patrol:null,status:''}),{shown:false,mission:'',seed:'',status:'',resumable:false});
});

test('its orders copy the seed, reuse the setup, and continue the patrol, the briefing\'s only way to', () => {
  assert.ok(app.includes(" if(kind==='copy'&&current)copySeed(current.patrol.seed,reportCurrent);\n else if(kind==='resume')start();"));
  assert.ok(app.includes('currentPatrolView.ports.currentPatrolReuse.subscribe(reusePatrol);'));
  assert.ok(app.includes(" reportCurrent('Original setup selected. Choose Begin Mission to replay.');"));
  assert.doesNotMatch(navigation, /resume/, 'the briefing\'s keyboard and buttons no longer bind it');
  assert.equal([...app.matchAll(/\bstart\(\)/g)].length, 1, 'nothing else continues a patrol from the briefing');
});
