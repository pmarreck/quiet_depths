import {pageSource} from './page-source.mjs';
// The commanding officer in the briefing. The page holds the name and a
// suggestion, and Elm counts stored patrol outcomes and words the records.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/CaptainEntry.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the captain\'s entry is drawn by its Elm view where the page drew it', () => {
  assert.match(page, /<div id="captain-root"><\/div>\n<div id="patrol-briefing-controls"><\/div>/);
  assert.doesNotMatch(page, /id="(captain-name|captain-roster|captain-record|captain-stars|fleet-record)"/);
  assert.ok(flake.includes('elm/CaptainEntry.elm'));
  assert.doesNotMatch(app, /\$\('(captain-name|captain-roster|captain-record|captain-stars|fleet-record)'\)/);
  assert.match(elm, /input\n\s+\[ id "captain-name"\n\s+, maxlength 48\n\s+, attribute "list" "captain-roster"\n\s+, attribute "autocomplete" "off"\n\s+, spellcheck False\n\s+, placeholder r\.placeholder\n\s+, value \(TypedField\.shown r\.text model\.field\)/);
  assert.match(elm, /node "datalist" \[ id "captain-roster" \] \(List\.map \(\\name -> option \[ value name \] \[ text name \]\) display\.roster\)/);
});

test('the records follow the name the page has, and every edit reaches it in order', () => {
  assert.ok(app.includes("captainEntry.ports.captainTyped.subscribe(({text,seq})=>{captainHandled=Math.max(captainHandled,seq);captainText=text;showCaptainRecord();});"));
  assert.ok(app.includes(" const name=captainName(captainText)||captainPlaceholder;"));
  assert.ok(app.includes('captainEntry.ports.captainReading.send({text:captainText,placeholder:captainPlaceholder,name,handled:captainHandled});'));
  assert.ok(app.includes('captainOutcomes=readCaptainOutcomes(localStorage);captainEntry.ports.captainOutcomes.send(captainOutcomes);'));
  assert.match(elm, /CaptainService.describe r.name model.records/);
});

test('beginning a patrol, a game backup and a restored backup use the page\'s name', () => {
  assert.ok(app.includes("  const chosen=captainName(captainText);\n  state.captain=chosen||captainPlaceholder;\n  try{localStorage.setItem(captainPreference,JSON.stringify(chosen));}catch{}\n  captainText=chosen;captainPlaceholder=humorousName(randomSeed());showCaptainRecord();"));
  assert.ok(app.includes('captain:captainText,defaultCaptain:captainPlaceholder}'));
  assert.ok(app.includes('captainText=setup.captain;captainPlaceholder=setup.defaultCaptain;showCaptainRecord();'));
  assert.ok(app.includes("captainPlaceholder=humorousName(randomSeed());\ntry{captainText=captainName(JSON.parse(localStorage.getItem(captainPreference)??'null'));}catch{}"), 'the remembered name and a suggestion when the page starts');
});
