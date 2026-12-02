import {pageSource} from './page-source.mjs';
// Elm presents the sound toggle and the page applies the setting.
// scripts/browser-settings-check.mjs presses it in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';

function soundToggleReading(on, status) {
  const last = status?.last;
  return call('soundToggle.describe', {on, status: status ? {...status, last: last ? {
    kind: last.type ?? null, delay: last.delay, gain: last.gain, cutoff: last.cutoff,
    currentGain: last.currentGain ?? null, currentCutoff: last.currentCutoff ?? null,
  } : null} : null});
}

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake, elmJson] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SoundToggle.elm', 'flake.nix', 'elm.json'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('before any audio status, the toggle carries only on or off', () => {
  assert.deepEqual(soundToggleReading(false, null), {on: false, audio: []});
  assert.deepEqual(soundToggleReading(true, null), {on: true, audio: []});
});

test('the audio status becomes the data attributes it always was', () => {
  const status = {context: 'running', engines: 6, effects: 0, last: null};
  assert.deepEqual(soundToggleReading(true, status).audio, [{name: 'audio-context', value: 'running'}, {name: 'engine-sources', value: '6'}, {name: 'effects', value: '0'}]);
  const last = {id: 3, type: 'ping', delay: 1.23456, distance: 900, gain: .012345678, cutoff: 1234.5, currentGain: .5, currentCutoff: 800.4};
  assert.deepEqual(soundToggleReading(true, {...status, last}).audio.slice(3), [
    {name: 'last-acoustic', value: 'ping'}, {name: 'last-delay', value: '1.235'}, {name: 'last-gain', value: '0.5000'}, {name: 'last-cutoff', value: '800'}]);
  const unfaded = {id: 4, type: 'torpedo', delay: 0, distance: 10, gain: .25, cutoff: 3000};
  assert.deepEqual(soundToggleReading(false, {...status, last: unfaded}).audio.slice(3).map(a => a.value), ['torpedo', '0.000', '0.2500', '3000'], 'the gain and cutoff as received when nothing has faded them');
});

test('a sound received without a type leaves that attribute off, rather than saying "undefined"', () => {
  const audio = soundToggleReading(true, {context: 'running', engines: 1, effects: 2, last: {id: 5, delay: .5, distance: 50, gain: .1, cutoff: 500}}).audio;
  assert.deepEqual(audio.map(a => a.name), ['audio-context', 'engine-sources', 'effects', 'last-delay', 'last-gain', 'last-cutoff']);
});

test('the toggle is drawn by its Elm view, its icon in the SVG namespace, and toggles the sound as before', () => {
  assert.match(page, /<div class="top-actions"><span id="sound-root"><\/span><span id="orbit-open-root"><\/span>/);
  assert.doesNotMatch(page, /id="sound"/);
  assert.ok(flake.includes('elm/SoundToggle.elm'));
  assert.ok(!/\$\('sound'\)/.test(app));
  assert.match(app,/soundToggle\.ports\.soundOrder\.subscribe\(kind=>\{\s*if\(kind!=='toggle'\)return;\s*const enabled=sound\.toggle\(\);[\s\S]*?renderSound\(\);\s*\}\);/);
  assert.ok(app.includes("mountSoundToggle($('sound-root'),()=>state,context)"));
  assert.ok(app.includes("const sound=new SoundSystem(patrol,context,status=>{audioStatus=status;renderSound();});"));
  assert.ok(app.includes('soundToggle.ports.soundReading.send({on:sound.on,status});'));
  assert.match(elm, /VirtualDom\.nodeNS "http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(elm, /List\.map \(\\a -> attribute \("data-" \+\+ a\.name\) a\.value\) r\.audio/);
  assert.equal(JSON.parse(elmJson).dependencies.direct['elm/virtual-dom'], '1.0.2', 'already fetched as elm/html\'s dependency; now imported directly');
});
