import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {schoolFishShape} from '../src/school-fish.js';
import {spineBlend,swimWhale,whaleSpine} from '../src/whale-swim.js';
import {exactJson} from '../src/play-recording.js';

const digest=rows=>createHash('sha256').update(exactJson(rows)).digest('hex');

test('the school uses the previous mesh and gives each consumer its own arrays',()=>{
  const first=schoolFishShape(),second=schoolFishShape();
  assert.equal(first.positions.length/3,228);
  assert.equal(first.indices.length/3,232);
  assert.equal(digest(first),'12b792e7724160c8a1145bc0401d6d61c15cdd3dc7a44f89a75492bd2bf9f615');
  for(const key of Object.keys(first))assert.notEqual(first[key],second[key]);
});

test('the whale retains all spine weights and joint poses, including input boundaries',()=>{
  const positions=[-Infinity,-.26,-.09,.07,.20,.32,Infinity,NaN,-0,0];
  for(let i=0;i<2600;i++)positions.push(-.9+i/2300);
  const blends=positions.map(z=>spineBlend(z));
  const poses=[];
  for(let i=0;i<400;i++){
    const count=[whaleSpine.length,whaleSpine.length+1,whaleSpine.length+3][i%3];
    const joints=Array.from({length:count},()=>({rotation:{x:123,y:456,z:700}}));
    swimWhale(joints,i%11===0?-0:i*.782,[0,-.55,-.23,-.22,.22,.23,.51,NaN][i%8]);
    poses.push(joints);
  }
  assert.equal(digest(whaleSpine),'e8f10c91694b213f6cb17dc606b2b8fb6e64df2038e662f54f6aaaffed990144');
  assert.equal(digest(blends),'bbbffb3c6fb898bb7350835b6d829c8a059f030a41506e42dabdffabee8d482e');
  assert.equal(digest(poses),'b43de2f5b5c9a07f7d210e0e8bc5779b313541282ecb53a3f755871022054f0d');
});
