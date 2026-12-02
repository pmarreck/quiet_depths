import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {weatherMix,stationMix,interiorStation} from '../src/station-audio.js';
import {shapeImpulse} from '../src/impulse-sound.js';
import {exactJson} from '../src/play-recording.js';

// Digests from the former shipping adapters, including identity and call order.
const kinds=[undefined,'thunder','gunfire','blast','detonation','creak','settling',
  'implosion','collapse','sweep','seeker','splashdown','launch','ping','unknown'];
const digest=values=>createHash('sha256').update(exactJson(values)).digest('hex');

test('station audio preserves the earlier camera mixes and unchanged source identity',()=>{
  const views=['scope','sonar','chart','photos','orbit','tower','gun','drone','replay','other'];
  const scopes=[-0,-1,0,1,1.00001,2,2.00001,14,80,140,200,400,1000,NaN,Infinity];
  const station=[];
  for(const view of views){
    for(const depth of scopes){
      for(const cameraDepth of [undefined,-0,0,0.00001,2.1,14,91,NaN]){
        const boat={depth,drone:{depth:2*depth}},mix=weatherMix(boat,view,cameraDepth);
        const distance=scopes[(Math.abs(depth) || 0)%scopes.length] ?? 90;
        const input={gain:.25,cutoff:960,distance,tag:'retain'};
        const sounds=kinds.map(kind=>{
          const mixed=stationMix(input,kind,mix);
          return [kind,mixed,mixed===input];
        });
        station.push([view,depth,cameraDepth,interiorStation(view),mix,sounds]);
      }
    }
  }
  assert.equal(station.length,1200);
  assert.equal(digest(station),'fe3258cb7bb1cb7e3f45a070ca84c149a444548ad70785ce019d9412fae3641b');
});

test('impulse automation sends the same curve, channel, value and time as the previous Web Audio adapter',()=>{
  const impulses=[];
  for(const type of kinds){
    for(const time of [-0,0,.19,1/3,3.9,15.25,2000,100000]){
      for(const duration of [.24,.55,.7,.8,1,2.8,3,4.8,8]){
        const events=[];
        const channel=target=>({
          setValueAtTime:(...args)=>events.push(['set',target,...args]),
          linearRampToValueAtTime:(...args)=>events.push(['linear',target,...args]),
          exponentialRampToValueAtTime:(...args)=>events.push(['exponential',target,...args]),
        });
        const rumble={frequency:channel('pitch'),set type(value){events.push(['wave',value]);}};
        shapeImpulse(type,time,duration,channel('noise'),rumble,channel('bass'));
        impulses.push([type,time,duration,events]);
      }
    }
  }
  assert.equal(impulses.length,1080);
  assert.equal(digest(impulses),'6b1f62708d764172681dcdfd15c72eca292d96ba1911247bfd174add2418cbaa');
});
