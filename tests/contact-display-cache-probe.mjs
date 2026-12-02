// Reads of actual metadata records during validation, index construction and
// all N lookups. A repeated array search must not hide behind the worker gate.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {fixtureReadings} from './reading-fixture.mjs';
import {rememberReadings} from '../src/worker-readings.js';
import {affiliation} from '../src/fleet-action.js';
export function contactLookupWork(size,seed,{quadraticControl=false}={}){
 assert.ok(Number.isSafeInteger(size)&&size>0);const labels=['','FRIENDLY','HOSTILE','PROBABLE FRIENDLY','PROBABLE HOSTILE','MILITARY','NEUTRAL'];let reads=0;const world={},rows=Array.from({length:size},(_,i)=>new Proxy({id:'lookup-'+seed+'-'+i,label:labels[i%labels.length],sonar:{bearing:0,range:null},estimate:null},{get(target,key,receiver){if(key==='id'||key==='label')reads++;return Reflect.get(target,key,receiver);}}));
 rememberReadings(world,fixtureReadings({contactDisplay:{affiliations:rows,chart:{observed:[],exact:[]}}}));
 for(let i=0;i<size;i++){const id='lookup-'+seed+'-'+i,actual=affiliation(world,{id});assert.equal(actual,labels[i%labels.length]);if(quadraticControl)assert.equal(rows.find(r=>r.id===id).label,actual);}
 return reads;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [sizesText,seedText]=process.argv.slice(2),seed=Number(seedText),rows=sizesText.split(',').map(Number).map(size=>({size,samples:{operations:Array.from({length:5},()=>contactLookupWork(size,seed))}}));console.log(JSON.stringify({schema:'performance-measurement/v1',correct:true,build_mode:'optimized',runtime:process.version,seed,rows}));}
