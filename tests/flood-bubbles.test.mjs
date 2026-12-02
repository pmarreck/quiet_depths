import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {FloodBubbles} from '../src/flood-bubbles.js';

const sea=()=>0,leak={id:'our sub',rate:1,x:0,y:-40,z:0};
test('an active leak releases rising bubbles at a moving hull and a repair leaves only the existing trail',()=>{
 const bubbles=new FloodBubbles();
 assert.equal(bubbles.update(0,[leak],sea),1);
 const first=bubbles.positions.slice(0,3);
 const count=bubbles.update(2,[{...leak,x:8}],sea);
 assert.ok(count>=8);assert.ok(Math.abs(bubbles.positions[0]-first[0])<1&&bubbles.positions[1]>first[1]+2);
 assert.ok(bubbles.positions[(count-1)*3]>6);
 const paused=bubbles.positions.slice();assert.equal(bubbles.update(2,[{...leak,x:8}],sea),count);assert.deepEqual(bubbles.positions,paused);
 assert.equal(bubbles.update(3,[{...leak,rate:0}],sea),count);
 for(let t=4;t<=26;t++){const n=bubbles.update(t,[],sea);if(t===26)assert.equal(n,0);}
});
test('independent subs stop emitting at the waterline and replay rewinds clear future bubbles',()=>{
 const bubbles=new FloodBubbles(),fleet=[{...leak,x:-12},{...leak,id:'friendly',x:15,y:-.4},{...leak,id:'hostile',x:25}];
 for(let i=0;i<=20;i++)bubbles.update(i/10,fleet,sea);
 const count=bubbles.update(2,fleet,sea),x=[],y=[];
 for(let i=0;i<count;i++){x.push(bubbles.positions[3*i]);y.push(bubbles.positions[3*i+1]);}
 assert.ok(x.some(n=>n<0)&&x.some(n=>n>14&&n<16)&&x.some(n=>n>24));assert.ok(y.every(n=>n<0));
 assert.equal(bubbles.update(0,[],sea),0);assert.equal(bubbles.update(.1,[{...leak,y:1}],sea),0);
});
test('replay frames preserve the player and other submarines’ active leaks separately from bilge water',async()=>{
 const {createGame}=await import('./elm-sim.mjs'),{ReplayRecorder}=await import('../src/instant-replay.js');
 const s=createGame('wolf-in-the-henhouse',47),other=s.ships.find(v=>v.kind==='sub');
 s.flood=2;s.water=4;other.flood=3;const recorder=new ReplayRecorder(s);
 s.time=1;s.flood=0;recorder.capture(s);
 assert.equal(recorder.history[0].flood,2);assert.equal(recorder.history.at(-1).flood,0);
 assert.equal(recorder.history.at(-1).ships.find(v=>v.id===other.id).flood,3);
});

test('the linked trail preserves the previous buffers and surface sampling order',()=>{
  const hash=createHash('sha256');
  let frames=0, peak=0, callbackCount=0;
  for(const count of [0,1,3,6,16,100]){
    const painter=new FloodBubbles();
    let time=0;
    for(let i=0;i<192;i++){
      time+=i%30===29?5.01:i%31===30?-.01:i%2?.125:.22;
      const ids=['','__proto__','foaming','engine','tail','🐋','lone\ud800a','x'];
      const feeds=Array.from({length:count},(_,n)=>({id:ids[n%ids.length]+n,x:n*.7+i*.055,
        y:-5-n%6+i*.006,z:n*.49-i*.08,rate:i%5===4?0:[1,.99,1.05,20,.01,2,100][(i+n)%7]}));
      if(i%19===4&&feeds.length)feeds.push({...feeds.at(-1),x:13+(i%8)});
      if(i%11===4)feeds.reverse();
      const surface=(x,z)=>{
        const sample=2*Math.sin(x*.07+z*.1+time);
        const coords=Buffer.allocUnsafe(16);coords.writeDoubleLE(x);coords.writeDoubleLE(z,8);hash.update(coords);
        callbackCount++;
        return sample;
      };
      const active=painter.update(time,feeds,surface);
      peak=Math.max(peak,active);frames++;
      hash.update(String(active)+'\n');hash.update(Buffer.from(painter.positions.buffer));hash.update(Buffer.from(painter.sizes.buffer));
    }
  }
  assert.equal(frames,1152);
  assert.equal(peak,768);
  assert.equal(callbackCount,151503);
  assert.equal(hash.digest('hex'),'1e830887bacd4e376bd5a00b3cb9f419429222b6318df0d2a060144b94ba0314');
});
