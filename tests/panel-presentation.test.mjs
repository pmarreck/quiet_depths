import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderMath} from '../src/render-math-elm.js';
import {lensFilter} from '../src/instrument-damage.js';

const panel=(kind,fields)=>renderMath({operation:'panel',kind,...fields});

test('panel styles match the previous values at damage, power and view boundaries',()=>{
  for(const view of ['scope','drone','gun','tower','chart','sonar','photos','orbit']){
    for(const scopeHealth of [NaN,0,45,45.0001,65,100]){
      for(const active of [false,true]){
        for(const blackout of [false,true]){
          const scope=view==='scope',drone=view==='drone',gun=view==='gun',sonarView=view==='sonar';
          const cameraHealth=scopeHealth,shock=scopeHealth/200;
          const instrument=scopeHealth<65?'bearings':'scribbler',status=active?'patrol':'lost';
          const sonar=scopeHealth<=45?0:1;
          const lens=scope?scopeHealth:drone?cameraHealth:100;
          assert.deepEqual(panel('display',{view,instrument,status,blackout,active,scopeHealth,cameraHealth,shock,sonar}),{
            optical:scope||drone||gun||view==='tower',
            world:active?'block':'none',
            scope:(scope||gun)&&active?'block':'none',
            tactical:sonarView||view==='chart'?'block':'none',
            filter:active?lensFilter(lens):'',
            lensWater:active&&scope?1-lens/100:0,
            damageFlash:shock?shock*.2:0,
            hideCracks:!(drone?active&&cameraHealth<65:scope&&active&&scopeHealth<=45),
            hideEmergency:!blackout||status!=='patrol',
            hideHydrophones:blackout||!sonarView||instrument!=='bearings'||!sonar,
          });
        }
      }
    }
  }
});

test('propulsion copy and gun selection preserve the previous values from the readings',()=>{
  const status='RUNNING';
  for(const drone of [false,true]){
    for(const engine of ['electric','diesel']){
      for(const silent of [false,true]){
        for(const ahead of [NaN,-0,.15,2.55,3.05,7.25]){
          for(const depth of [0,14,14.0001]){
            const expected=drone?'Sub holds its own helm orders.':
              status+' · '+(silent?Math.min(3,ahead):ahead).toFixed(1)+' kn available'+
              (depth>14&&engine==='diesel'?' · Rise to 14 m or select electric.':'');
            assert.equal(panel('engineHint',{drone,status,silent,ahead,engine,depth}),expected);
          }
        }
      }
    }
  }
  const targets=[{id:'same'},{id:'__proto__'}];
  for(const target of ['', 'same', '__proto__', 'unobserved']){
    for(const selected of [null,'','same','__proto__','unobserved']){
      const wanted=target||selected||'';
      assert.equal(panel('gunSelection',{target,selected,targets}),targets.some(row=>row.id===wanted)?wanted:'');
    }
  }
});
