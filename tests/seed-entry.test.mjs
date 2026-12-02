import {pageSource} from './page-source.mjs';
// Elm parses and draws the briefing seed. The browser applies validation and
// clipboard effects. scripts/browser-briefing-check.mjs works it in Chromium.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';
import {seedParser} from '../src/page-controls.js';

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
  assert.match(elm, /TypedField\.typed text model\.field\n\s+in\n\s+\( \{ model \| field = field \}, seedOrder \{ kind = "typed", text = text, seq = field\.seq, seed = Nothing \} \)/);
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

test('Begin Mission waits for the Elm parser and rejects an invalid seed', () => {
  assert.ok(app.includes("const {valid,value:seed}=await readSeed(text),seedInput=seedField();\n  if(!valid){\n   if(seedText===text){seedInput?.setCustomValidity('Enter a whole number from 0 to 4294967295.');seedInput?.reportValidity();}\n   return;\n  }\n  seedInput?.setCustomValidity('');"));
  // The parser accepts exactly what the field's pattern does, once trimmed: nothing, or up to ten digits.
  for (const [text, seed] of [['', null], ['  ', null], [' 42 ', 42], ['4294967295', 4294967295], ['12x', undefined], ['+5', undefined], ['1e3', undefined], ['4294967296', undefined], ['00000000001', undefined]])
    assert.deepEqual(call('seedEntry.parse',text), {valid:seed!==undefined,value:seed??null}, JSON.stringify(text));
});

test('every other use of the seed reads or writes the page\'s text', () => {
  assert.ok(app.includes(' seedText=String(seed);seedField()?.setCustomValidity(\'\');showSeed();'), 'reusing a patrol\'s setup');
  assert.ok(app.includes('typedSetup:()=>({seed:seedText,captain:captainText,defaultCaptain:captainPlaceholder})') && saves.includes('setup: Setup = {...command.setup, ...page.typedSetup()};'), 'a game backup records it');
  assert.ok(app.includes("seedText=String(setup.seed??'');showSeed();"), 'and a restored backup puts it back');
  assert.ok(app.includes("else if(kind==='copyField'){seedField()?.select();copySeed(seed);}"), 'clicking the field selects and copies the parsed value');
});

test('the seed port matches each response to its request', async () => {
  const requests=[];
  let reply;
  const readSeed=seedParser({parseSeed:{send:request=>requests.push(request)},parsedSeed:{subscribe:listener=>{reply=listener;}}});
  const invalid=readSeed('1e3'), valid=readSeed('42');
  assert.deepEqual(requests,[{id:1,text:'1e3'},{id:2,text:'42'}]);
  reply({id:2,parsed:{valid:true,value:42}});
  reply({id:2,parsed:{valid:true,value:99}});
  reply({id:1,parsed:{valid:false,value:null}});
  assert.deepEqual(await Promise.all([invalid,valid]),[{valid:false,value:null},{valid:true,value:42}]);
});
