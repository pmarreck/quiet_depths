import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderMath,replayWheelScale} from '../src/render-math-elm.js';

const launch=(kind,fields)=>renderMath({operation:'patrolLaunch',kind,...fields});

test('a new chart opens on the initial patrol and unlocated search area',()=>{
  for(const search of [null,{}, {located:false}, {located:true}]){
    for(const area of [null,{x:500,y:750,size:10000}]){
      const x=-270000.5,y=934.25;
      assert.deepEqual(launch('chart',{x,y,search,area}),{
        x,y,zoom:search&&!search.located?.4:1,follow:true,reconArea:area,
      });
    }
  }
});

test('briefing exit, broken scope fallback and successive seed choices keep their boundaries',()=>{
  for(const started of [false,true]){
    for(const resultShown of [false,true]){
      for(const status of ['patrol','lost','success']){
        assert.equal(launch('briefingClosed',{started,resultShown,status}),
          !started?'focus':resultShown?'reopen':status==='patrol'?'resume':'report');
      }
    }
    for(const replaying of [false,true]){
      for(const view of ['scope','chart','orbit']){
        for(const health of [0,-0,Number.MIN_VALUE,65,NaN]){
          assert.equal(launch('scopeFallback',{started,replaying,view,health}),started&&!replaying&&view==='scope'&&health===0);
        }
      }
    }
  }
  for(const fresh of [0,1,0x7fffffff,0x80000000,0xfffffffe,0xffffffff]){
    for(const previous of [null,0,1,fresh,0xffffffff]){
      assert.equal(launch('seed',{fresh,previous}),fresh===previous?(fresh+1)>>>0:fresh);
    }
  }
});

test('the replay wheel uses the previous zoom factor across input ranges',()=>{
  for(const delta of [-Infinity,-100000,-120,-.1,-0,0,.1,120,100000,Infinity,NaN]){
    assert.equal(replayWheelScale(delta),Math.exp(delta*.001));
  }
});
