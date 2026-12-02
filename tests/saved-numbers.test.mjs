import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {elm} from './sim-harness.mjs';
import {call,createGame,restore,save} from './elm-sim.mjs';
import {serializeSaved} from '../src/serialize-saved.js';
import {persistPatrol} from '../src/persistence.js';
import {writeSlot} from '../src/patrol-slots.js';
import {downloadJson} from '../src/patrol-transfer.js';

const minimum=2.2250738585072014e-308;
const rejected=[Number.MAX_VALUE,-Number.MAX_VALUE,minimum,-minimum,Number.MIN_VALUE,-Number.MIN_VALUE];
const accepted=[0,-0,minimum*(1+Number.EPSILON),-minimum*(1+Number.EPSILON),Number.MAX_VALUE-2**971,-(Number.MAX_VALUE-2**971)];
const tree=value=>({text:'1e999',flag:true,empty:null,values:[{number:value}]});
const invalid=/saturated or nonfinite/;

test('stored numbers agree with the exponent-domain contract in Elm and the JSON writer',async()=>{
 // Every representable power of two, both signs. The owner chose the smallest
 // NORMAL value as MIN; its exponent is -1022, and saves exclude MIN itself.
 const cases=[];
 for(let exponent=-1074;exponent<=1023;exponent++)for(const sign of [1,-1])cases.push([sign*2**exponent,exponent>-1022]);
 for(const value of accepted)cases.push([value,true]);
 for(const value of [...rejected,NaN,Infinity,-Infinity])cases.push([value,false]);
 const answers=await elm('patrolRestore.validNumbers',cases.map(([value])=>[tree(value)]));
 assert.equal(answers.length,cases.length);
 for(const [i,[value,expected]]of cases.entries()){
  assert.equal(answers[i],expected,'Elm number '+String(value));
  if(expected)assert.equal(serializeSaved(tree(value)),JSON.stringify(tree(value)));
  else assert.throws(()=>serializeSaved(tree(value)),invalid,'JSON number '+String(value));
 }
 for(const value of [null,true,false,'5e-324',[],{}]){
  assert.equal(call('patrolRestore.validNumbers',value),true);
  assert.equal(serializeSaved(value),JSON.stringify(value));
 }
});

test('numeric restore validation walks deeply nested JSON without recursive stack growth',()=>{
 for(const [leaf,expected]of [[1,true],[minimum,false]]){
  let value=leaf;for(let i=0;i<20000;i++)value=i%2?{nested:value}:[value];
  assert.equal(call('patrolRestore.validNumbers',value),expected);
 }
});

test('restore rejects saturation in boat, drone and ship coordinates but accepts neighboring normal values',()=>{
 const original=JSON.parse(save(createGame('recon',31)));
 for(const path of [['x'],['drone','x'],['ships',0,'x']])for(const value of [...rejected,...accepted]){
  const world=structuredClone(original);let field=world;
  for(const key of path.slice(0,-1))field=field[key];field[path.at(-1)]=value;
  const restored=restore(JSON.stringify(world));
  if(rejected.includes(value))assert.equal(restored,null,path.join('.')+' '+value);
  else assert.ok(restored,path.join('.')+' '+value);
 }
});

test('a rejected autosave preserves the previous patrol before touching storage',()=>{
 const world=createGame('recon',31),previous=save(world),values=new Map([['quiet-depths-v1',previous]]),writes=[];
 const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>{writes.push(key);values.set(key,value);},removeItem:key=>{writes.push(key);values.delete(key);}};
 for(const value of [...rejected,NaN,Infinity,-Infinity]){
  assert.throws(()=>persistPatrol(storage,{...world,x:value},true),invalid);
  assert.deepEqual(writes,[]);assert.equal(values.get('quiet-depths-v1'),previous);
 }
});

test('a rejected slot never opens its database',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');let opens=0;
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open(){opens++;throw Error('unexpected database open');}}});
 try{
  const world=createGame('recon',31);
  for(const value of rejected)await assert.rejects(async()=>writeSlot(1,'',{...world,x:value},'','numeric boundary',null),invalid);
  assert.equal(opens,0);
 }finally{if(previous)Object.defineProperty(globalThis,'indexedDB',previous);else delete globalThis.indexedDB;}
});

test('a rejected download creates no blob URL or link',()=>{
 const original=Object.getOwnPropertyDescriptor(URL,'createObjectURL');let blobs=0;
 Object.defineProperty(URL,'createObjectURL',{configurable:true,value:()=>{blobs++;throw Error('unexpected blob URL');}});
 try{
  for(const value of [...rejected,NaN,Infinity,-Infinity])assert.throws(()=>downloadJson('boundary.json',{patrol:{x:value}}),invalid);
  assert.equal(blobs,0);
 }finally{Object.defineProperty(URL,'createObjectURL',original);}
});

test('boxed numbers cannot bypass the JSON numeric boundary, including another realm',()=>{
 for(const value of rejected){
  assert.throws(()=>serializeSaved({x:new Number(value)}),invalid);
  assert.throws(()=>serializeSaved({x:vm.runInNewContext('new Number(value)',{value})}),invalid);
 }
 assert.equal(serializeSaved({x:new Number(2)}),'{"x":2}');
});

test('the numeric check follows native toJSON and preserves key order and formatting',()=>{
 const calls=[];
 const value={first:{toJSON(key){calls.push(key);return new Number(2);}},second:3};
 assert.equal(serializeSaved(value,2),'{\n  "first": 2,\n  "second": 3\n}');
 assert.deepEqual(calls,['first']);
 assert.throws(()=>serializeSaved({x:{toJSON:()=>new Number(minimum)}}),invalid);
});

test('an absent JSON representation cannot become a malformed downloaded file',()=>{
 for(const value of [undefined,()=>{},Symbol('not JSON')]){
  assert.throws(()=>serializeSaved(value),/JSON representation/);
  assert.throws(()=>downloadJson('boundary.json',{patrol:value}),/JSON representation/);
 }
 assert.equal(serializeSaved({omitted:undefined,kept:1}),'{"kept":1}');
});
