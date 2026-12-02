import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {weatherMix,stationMix,interiorStation} from '../src/station-audio.js';
import {shapeImpulse} from '../src/impulse-sound.js';
import {exactJson} from '../src/play-recording.js';
import {SoundSystem} from '../src/audio.js';
import {CrewAmbience} from '../src/crew-ambience.js';
import {createGame} from './elm-sim.mjs';
import {readingsOf,rememberReadings} from '../src/worker-readings.js';
import {renderMath} from '../src/render-math-elm.js';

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

test('control tones preserve timing, envelope and electrical admission',()=>{
  const records=[],patrol=createGame('recon',56),readings=readingsOf(patrol);
  const context={view:'scope',paused:false,modal:false};
  const sound=new SoundSystem(()=>patrol,()=>context);
  sound.master={};
  for(const type of ['caution','ping','photo','damage','fire','recon','',undefined]){
    for(const time of [-0,0,.333,12.3,100000]){
      for(const quiet of [false,true]){
        for(const mode of ['on','off','pause','modal','blackout']){
          const events=[];
          const param=name=>({
            setValueAtTime:(...args)=>events.push(['set',name,...args]),
            linearRampToValueAtTime:(...args)=>events.push(['linear',name,...args]),
            exponentialRampToValueAtTime:(...args)=>events.push(['exponential',name,...args]),
          });
          const node=fields=>({connect:target=>target,...fields});
          sound.ctx={currentTime:time,createGain:()=>node({gain:param('gain')}),createOscillator:()=>({
            connect:target=>target,frequency:param('pitch'),set type(value){events.push(['wave',value]);},
            start:(...args)=>events.push(['start',...args]),stop:(...args)=>events.push(['stop',...args]),
          })};
          sound.on=mode!=='off';context.paused=mode==='pause';context.modal=mode==='modal';patrol.silent=quiet;
          rememberReadings(patrol,{...readings,electrical:{...readings.electrical,blackout:mode==='blackout'}});
          sound.tone(type);
          records.push([type,time,quiet,mode,events]);
        }
      }
    }
  }
  assert.equal(records.length,400);
  assert.equal(digest(records),'a3acdac05d0e5920bf795b01782316e8943c2a74cf54fb4544dfdd5188acba7c');
});

test('a playback tail survives a dialog and blackout leaves only the water mix',()=>{
  const state={on:true,paused:false,modal:true,underWay:false,time:1.5,tailUntil:2,interior:true,blackout:true};
  assert.deepEqual(renderMath({operation:'controllerAudio',kind:'activity',...state}),
    {running:false,inside:false,master:.55});
  assert.deepEqual(renderMath({operation:'controllerAudio',kind:'activity',...state,paused:true}),
    {running:false,inside:false,master:0});
  const alarm={blackout:true,critical:true,pressure:9,repairs:true,threats:5};
  assert.equal(renderMath({operation:'controllerAudio',kind:'alarm',...alarm}),false);
  assert.equal(renderMath({operation:'controllerAudio',kind:'alarm',...alarm,blackout:false}),true);
  const weather={wind:6,waves:2,rain:.8,seaCutoff:2.2,sea:2.5,rainMix:.4};
  const power={running:true,blackout:true,engine:'diesel',speed:7,drive:1,generator:.5};
  const mix=renderMath({operation:'controllerAudio',kind:'ambient',weather,power});
  assert.deepEqual(mix,{seaCutoff:(120+6*6)*2.2,sea:(.03+2*.035)*2.5,rain:0,motorFrequency:45,motor:0});
});

test('the linked Elm breathing sample produces the previous Float32 buffers',()=>{
  const samples=[];
  for(const rate of [8,22050,32000,44100,48000,96000]){
    const context={
      sampleRate:rate,createGain:()=>({gain:{value:0},connect:node=>node}),
      createBuffer:(_channels,length)=>{
        const data=new Float32Array(length);
        return {getChannelData:()=>data};
      },
      createBufferSource:()=>({playbackRate:{value:1},connect:node=>node,start(){}}),
    };
    for(const seed of [0,.22,.9999]){
      const crew=new CrewAmbience(context,{});
      crew.playSnore(seed);
      const data=crew.snoreBuffer.getChannelData(0);
      const bits=createHash('sha256').update(Buffer.from(data.buffer)).digest('hex');
      samples.push([rate,seed,data.length,crew.snore.source.playbackRate.value,bits]);
    }
  }
  assert.equal(digest(samples),'ca42fc9e105f4d745ed2ea8901ff4c6b290d252abc5971a02d86b4967c8c3641');
});
