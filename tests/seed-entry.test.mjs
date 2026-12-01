import {pageSource} from './page-source.mjs';
// The new patrol's seed in the briefing: drawn by elm/SeedEntry.elm, its
// text and status held by the page, which refuses a seed that is not a
// number when a patrol begins. scripts/browser-briefing-check.mjs works it
// in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parsePatrolSeed} from '../src/mission-panel.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, field, flake, saves] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SeedEntry.elm', 'elm/TypedField.elm', 'flake.nix', 'typescript/page-saves.ts'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the seed is drawn by its Elm view where the page drew it, before Begin Mission', () => {
  assert.match(page, /<div id="seed-root"><\/div><button id="start"/);
  assert.doesNotMatch(page, /id="(patrol-seed|seed-status|copy-seed|new-seed)"/);
  assert.ok(flake.includes('elm/SeedEntry.elm'));
  assert.doesNotMatch(app, /\$\('(patrol-seed|seed-status|copy-seed|new-seed)'\)/);
  assert.match(elm, /input\n\s+\[ id "patrol-seed"\n\s+, attribute "inputmode" "numeric"\n\s+, pattern "\[0-9\]\*"/);
});

test('the field keeps what the player typed until the page has handled it', () => {
  assert.match(elm, /value \(TypedField\.shown model\.reading\.text model\.field\)/);
  assert.match(elm, /TypedField\.typed text model\.field\n\s+in\n\s+\( \{ model \| field = field \}, seedOrder \{ kind = "typed", text = text, seq = field\.seq \} \)/);
  assert.match(elm, /Read r ->\n\s+\( \{ model \| reading = r, field = TypedField\.read r\.handled model\.field \}, Cmd\.none \)/);
  assert.match(elm, /Blurred ->\n\s+\( \{ model \| field = TypedField\.blur model\.reading\.handled model\.field \}, Cmd\.none \)/);
  // The shared field: a reading clears the typing only once the field has lost focus and
  // the reading reports every edit handled; each edit counts.
  assert.match(field, /read handled field =\n\s+if not field\.focused && handled >= field\.seq then\n\s+\{ field \| typed = Nothing \}\n\n\s+else\n\s+field/);
  assert.match(field, /typed text field =\n\s+\{ field \| seq = field\.seq \+ 1, typed = Just text \}/);
  assert.match(field, /blur handled field =\n\s+read handled \{ field \| focused = False \}/);
  assert.match(field, /shown pageText field =\n\s+Maybe\.withDefault pageText field\.typed/);
  assert.ok(app.includes("if(kind==='typed'){seedHandled=Math.max(seedHandled,seq);seedText=text;seedField()?.setCustomValidity('');reportSeed('');}"));
});

test('Begin Mission refuses a seed that is not a number on the parser\'s word, not the field\'s timing', () => {
  assert.ok(app.includes("seedText=seedText.trim();showSeed();\n  const seed=parsePatrolSeed(seedText),seedInput=seedField();\n  if(seed===undefined){seedInput?.setCustomValidity('Enter a whole number from 0 to 4294967295.');seedInput?.reportValidity();return;}\n  seedInput?.setCustomValidity('');"));
  // The parser accepts exactly what the field's pattern does, once trimmed: nothing, or up to ten digits.
  for (const [text, seed] of [['', null], ['  ', null], [' 42 ', 42], ['4294967295', 4294967295], ['12x', undefined], ['+5', undefined], ['1e3', undefined], ['4294967296', undefined], ['00000000001', undefined]])
    assert.equal(parsePatrolSeed(text), seed, JSON.stringify(text));
});

test('every other use of the seed reads or writes the page\'s text', () => {
  assert.ok(app.includes(' seedText=String(seed);seedField()?.setCustomValidity(\'\');showSeed();'), 'reusing a patrol\'s setup');
  assert.ok(app.includes('typedSetup:()=>({seed:seedText,captain:captainText,defaultCaptain:captainPlaceholder})') && saves.includes('setup: Setup = {...command.setup, ...page.typedSetup()};'), 'a game backup records it');
  assert.ok(app.includes("seedText=String(setup.seed??'');showSeed();"), 'and a restored backup puts it back');
  assert.ok(app.includes("else if(kind==='copyField'){seedField()?.select();copySeed(parsePatrolSeed(seedText));}"), 'clicking the field selects and copies it, as before');
});
