import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// The site's Elm views are compiled into one bundle, where two modules
// declaring the same port crash it as it starts (Elm's hint 3), though each
// compiles alone and nothing in Node loads the bundle.
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const flake=await read('flake.nix');

test('no two Elm views in the site bundle declare the same port',async()=>{
 const modules=[...flake.matchAll(/elm make ((?:elm\/[A-Za-z]+\.elm ?)+)/g)].flatMap(m=>m[1].trim().split(/\s+/));
 assert.ok(modules.length>=20,'the bundle\'s modules are found in flake.nix');
 const owners=new Map();
 for(const path of modules)for(const [,port] of (await read(path)).matchAll(/^port ([a-z][A-Za-z0-9]*) :/gm))owners.set(port,[...(owners.get(port)??[]),path]);
 assert.deepEqual([...owners].filter(([,paths])=>paths.length>1),[],'ports declared by more than one view');
});
