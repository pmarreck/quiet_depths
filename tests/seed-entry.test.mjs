// The new patrol's seed in the briefing: drawn by elm/SeedEntry.elm, its
// text and status held by the page, which refuses a seed that is not a
// number when a patrol begins. scripts/browser-briefing-check.mjs works it
// in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parsePatrolSeed} from '../src/mission-panel.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SeedEntry.elm', 'flake.nix'].map(read));

test('the seed is drawn by its Elm view where the page drew it, before Begin Mission', () => {
  assert.match(page, /<div id="seed-root"><\/div><button id="start"/);
  assert.doesNotMatch(page, /id="(patrol-seed|seed-status|copy-seed|new-seed)"/);
  assert.ok(flake.includes('elm/SeedEntry.elm'));
  assert.doesNotMatch(app, /\$\('(patrol-seed|seed-status|copy-seed|new-seed)'\)/);
  assert.match(elm, /input\n\s+\[ id "patrol-seed"\n\s+, attribute "inputmode" "numeric"\n\s+, pattern "\[0-9\]\*"/);
});

test('the field keeps what the player typed until the page has handled it', () => {
  assert.match(elm, /value \(Maybe\.withDefault model\.reading\.text model\.typed\)/);
  assert.match(elm, /Typed typed ->\n\s+\( \{ model \| seq = model\.seq \+ 1, typed = Just typed \}, seedOrder \{ kind = "typed", text = typed, seq = model\.seq \+ 1 \} \)/);
  assert.match(elm, /if not model\.focused && caughtUp model r then\n\s+Nothing/, 'a reading clears the typing only once it reports every edit handled');
  assert.ok(app.includes("if(kind==='typed'){seedHandled=Math.max(seedHandled,seq);seedText=text;seedField()?.setCustomValidity('');reportSeed('');}"));
});

test('Begin Mission refuses a seed that is not a number on the parser\'s word, not the field\'s timing', () => {
  assert.ok(app.includes("seedText=seedText.trim();showSeed();\n  const seed=parsePatrolSeed(seedText),seedInput=seedField();\n  if(seed===undefined){seedInput.setCustomValidity('Enter a whole number from 0 to 4294967295.');seedInput.reportValidity();return;}\n  seedInput.setCustomValidity('');"));
  // The parser accepts exactly what the field's pattern does, once trimmed: nothing, or up to ten digits.
  for (const [text, seed] of [['', null], ['  ', null], [' 42 ', 42], ['4294967295', 4294967295], ['12x', undefined], ['+5', undefined], ['1e3', undefined], ['4294967296', undefined], ['00000000001', undefined]])
    assert.equal(parsePatrolSeed(text), seed, JSON.stringify(text));
});

test('every other use of the seed reads or writes the page\'s text', () => {
  assert.ok(app.includes(' seedText=String(seed);seedField()?.setCustomValidity(\'\');showSeed();'), 'reusing a patrol\'s setup');
  assert.ok(app.includes('setup={...command.setup,seed:seedText,'), 'a game backup records it');
  assert.ok(app.includes("seedText=String(setup.seed??'');showSeed();"), 'and a restored backup puts it back');
  assert.ok(app.includes("else if(kind==='copyField'){seedField()?.select();copySeed(parsePatrolSeed(seedText));}"), 'clicking the field selects and copies it, as before');
});
