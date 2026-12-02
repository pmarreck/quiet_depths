import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loopFixture} from './page-loop-fixture.mjs';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';

async function frameTrace(loopFixture, readingsOf, rememberReadings) {
  const traces=[];
  const views=['photos','scope','gun','tower','drone','chart','sonar','orbit'];
  for(const [index,view] of views.entries())for(const cookoff of [false,true])for(const live of [false,true]){
    const fixture=loopFixture();
    try {
      const {page,loop,trace,calls,jobs}=fixture,patrol=page.state;
      const readings=readingsOf(patrol);
      rememberReadings(patrol,{...readings,feeds:{orbit:live,scope:live,tower:live,gun:live,drone:live}});
      page.view=view;
      page.keys.add('KeyJ');
      page.rate=index%2?1:3;
      patrol.heading=357+index;
      patrol.scopeAngle=20-index;
      patrol.towerAngle=-31+index;
      patrol.drone.heading=22+index;
      patrol.gun.angle=16-index;
      patrol.gun.elevation=2+index;
      fixture.begin(1000);
      for(const stamp of [925,1100,1275,1825]){
        fixture.frame(stamp);
        if(jobs.length)await fixture.finish();
        await Promise.resolve();
        loop.testClock.release();
      }
      let ticket=index%2===0;
      page.recorder.take=()=>{if(!ticket)return null;ticket=false;return {name:'replay'};};
      patrol.status='lost';
      patrol.cookoff=cookoff;
      patrol.shock=.375;
      loop.resetPatrolClock(patrol.time);
      for(const stamp of [2375,2925,3475,4025,8101,14000]){
        fixture.frame(stamp);
        if(jobs.length)await fixture.finish();
        await Promise.resolve();
        loop.testClock.release();
        if(stamp===3475)patrol.shock=0;
      }
      traces.push([view,cookoff,live,calls,trace]);
    } finally {
      fixture.dispose();
    }
  }
  return traces;
}

test('the live frame keeps the previous observation, loss, replay and timer sequence',async()=>{
  const traces=await frameTrace(loopFixture,readingsOf,rememberReadings);
  assert.equal(traces.length,32);
  assert.equal(createHash('sha256').update(JSON.stringify(traces)).digest('hex'),"a0158fcd94e8e040d9c74ac43c1369d4fcef67b2d0db06b730f34275f6ede3f7");
});
