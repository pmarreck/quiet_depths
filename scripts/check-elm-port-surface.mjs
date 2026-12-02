// The independently compiled Elm bundle must expose exactly the declared modules.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {ELM_BROWSER_MODULES,ELM_BROWSER_PORTS} from '../src/elm-ports.js';
export function checkPortSurface(source,names=ELM_BROWSER_MODULES,ports=ELM_BROWSER_PORTS){
 const scope={};runInNewContext(source,scope);
 assert.deepEqual(Object.keys(scope.Elm??{}).sort(),[...names].sort(),'compiled Elm modules disagree with their Elm port declarations');
 for(const name of names)assert.equal(typeof scope.Elm[name].init,'function','missing Elm initializer: '+name);
 const actual=Object.fromEntries(names.map(name=>[name,{incoming:[],outgoing:[]}]))
 for(const match of source.matchAll(/var\s+\$[^\s=]+\$([A-Za-z]\w*)\$([a-z]\w*)\s*=\s*_Platform_(incoming|outgoing)Port\(\s*['"]([^'"]+)['"]/g)){
  const [,owner,declared,direction,wire]=match;
  assert.ok(Object.hasOwn(actual,owner),'unexpected compiled port owner: '+owner);
  assert.equal(declared,wire,'compiled port name differs from its declaration');
  actual[owner][direction].push(wire);
 }
 const sorted=entries=>Object.fromEntries(Object.entries(entries).map(([name,p])=>[name,{incoming:[...p.incoming].sort(),outgoing:[...p.outgoing].sort()}]));
 assert.deepEqual(sorted(actual),sorted(ports),'compiled Elm ports disagree with their Elm port declarations');
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error('usage: node scripts/check-elm-port-surface.mjs COMPILED_ELM');
 checkPortSurface(readFileSync(process.argv[2],'utf8'));
 console.log('Compiled Elm browser modules match their Elm port declarations');
}
