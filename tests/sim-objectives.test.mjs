import {test} from 'node:test';
import * as periscope from '../src/periscope.js';
import {SUB_DESIGN as hull} from '../src/page-catalog.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

test('the Elm periscope extension and eye height preserve the original renderer geometry', async () => {
  const random = seeded(54), scopes = [];
  for (const scope of [false, true]) for (const travel of [undefined, 0, .1, .5, .9999, 1, 1.2, -.1]) scopes.push(travel === undefined ? {scope} : {scope, scopeTravel: travel});
  for (let i = 0; i < 400; i++) scopes.push(random() < .3 ? {scope: random() < .5} : {scope: random() < .5, scopeTravel: random() * 1.1 - .05});
  const one = scopes.map(s => [s]);
  const extension=scopes.map(s=>s.scopeTravel??Number(s.scope));
  const stowed=hull.bridgeRoof-.2;
  const eye=extension.map(travel=>stowed+travel*(hull.scopeEye-stowed));
  sameResults(await elm('periscope.scopeExtension', one),extension);
  sameResults(scopes.map(periscope.scopeExtension),extension);
  sameResults(await elm('periscope.scopeEyeHeight', one),eye);
  sameResults(scopes.map(periscope.scopeEyeHeight),eye);
  for(const [i,s] of scopes.entries())for(const condition of [0,75,100]){
    const mast={visible:true,position:{y:0}};
    periscope.applyScopePose(mast,{...s,systems:{periscope:condition}});
    sameResults([mast],[{visible:extension[i]>0&&condition>0,position:{y:eye[i]-hull.scopeEye}}]);
  }
});
