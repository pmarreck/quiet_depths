import * as elmModules from './elm-modules.mjs';
const {submergedDepth}=elmModules.foundering;
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {surfaceHull} from '../src/surface-hull.js';
import {surfaceShip,isShipClass} from '../src/surface-ship.js';
import {damageWreck} from '../src/wrecks.js';
import {makeCarrier} from '../src/carrier-model.js';
import {createSubmarine} from '../src/submarine-model.js';
import {makeRov} from '../src/rov-model.js';
import {SUB_DESIGN as d} from '../src/page-catalog.js';
import {founderingPose,isSurfaceShip,wreckVisible} from '../src/foundering.js';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
test('all five hull buffers retain the packaged vertices, colors, normals and triangles',()=>{
 const previous={
  merchant:'1f0128a0a2d441d7836609b68dd1f71e7f111d6c1b633137f99784ec6dbeba68',
  escort:'6cc01bc8645944bd78b05bf92db56910b1c63d6ff50d4047928fb74baac3bbaf',
  fishing:'50123f5256a0cb3928f34c4f024ac6048d8307d60711e4922a7755f36fe6ffa2',
  carrier:'7b202703712a9046d79dce448b175a970d152e9b626d6347ba3422879c592163',
  launch:'c146c68a471e0fecab66aee944e3e7f101c46efbf160a749a7de15e9156f33af',
 };
 for(const [kind,want] of Object.entries(previous)){
  const hull=surfaceHull(T,kind);
  const buffers=['position','color','normal'].map(key=>Array.from(hull.attributes[key].array));
  buffers.push(Array.from(hull.index.array));
  assert.equal(digest(buffers),want,kind);
 }
});

test('the Elm rover keeps every previous part, transform, primitive and material',()=>{
 const vehicle=makeRov(T);
 assert.equal(vehicle.name,'Inspection ROV');
 assert.equal(vehicle.children.length,19);
 const parts=vehicle.children.map(({name,geometry,position,scale,material})=>[
  name,geometry.type,geometry.parameters,position.toArray(),scale.toArray(),material.type,
  material.color.toArray(),material.roughness,material.metalness,material.toneMapped,
 ]);
 assert.equal(digest(parts),'e1115739b32922e215c325d7f28d94bdf58efbca9d5839a1cf05fd6ea450046f');
});

function mesh(kind){return new T.Mesh(surfaceHull(T,kind),new T.MeshBasicMaterial());}
function firstHit(model,origin,direction){
 model.updateMatrixWorld(true);
 return new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction)).intersectObject(model,false)[0]?.point;
}
test('every surface hull has an outward-facing tapered entrance, flared sides and a rising forefoot',()=>{
 for(const kind of ['merchant','escort','fishing','carrier','launch']){
  const m=mesh(kind);m.geometry.computeBoundingBox();const b=m.geometry.boundingBox,half=(b.max.z-b.min.z)/2;
  const beam=z=>firstHit(m,[100,0,z],[-1,0,0]).x;
  assert.ok(beam(-.8*half)<beam(0)*.66,kind);
  assert.ok(firstHit(m,[100,b.max.y*.45,-half*.80],[-1,0,0]).x>beam(-half*.80),kind);
  const keel=z=>firstHit(m,[0,-100,z],[0,1,0]).y;
  assert.ok(keel(-half*.88)>keel(0),kind);
  assert.ok(firstHit(m,[0,b.max.y*.22,half*2],[0,0,-1]),kind+' stern');
  assert.ok(firstHit(m,[0,0,-half*2],[0,0,1]),kind+' bow');
 }
 const widthRatio=kind=>{const m=mesh(kind);return firstHit(m,[100,0,60],[-1,0,0]).x/firstHit(m,[100,0,0],[-1,0,0]).x;};
 assert.ok(widthRatio('escort')>widthRatio('merchant'));
 const launch=mesh('launch');assert.ok(firstHit(launch,[0,3,0],[0,-1,0]).y<.1,'recessed cockpit floor');
});
test('deck fittings distinguish the three ships and a wreck buckles without altering its sister ship',()=>{
 const merchant=surfaceShip(T,'merchant'),wreck=surfaceShip(T,'merchant'),escort=surfaceShip(T,'escort'),fishing=surfaceShip(T,'fishing');
 for(const [m,name] of [[merchant,'cargo derrick'],[escort,'radar array'],[fishing,'trawl gantry beam']])assert.ok(m.getObjectByName(name));
 const record=m=>Array.from(m.userData.hull.geometry.attributes.position.array);
 const intact=record(merchant);damageWreck(T,wreck,false);
 assert.notDeepEqual(record(wreck),intact);assert.deepEqual(record(merchant),intact);
 assert.ok(wreck.getObjectByName('signal mast').position.y<merchant.getObjectByName('signal mast').position.y);
 assert.equal(wreck.userData.wreck,true);
});

test('both raised masts are physically aft of the hatch and clear the forward bridge view',()=>{
 const boat=createSubmarine(T),eye=new T.Vector3(0,d.bridgeEye,d.bridgeZ);
 boat.updateMatrixWorld(true);
 for(const yaw of [-.4,0,.4]){
  const ray=new T.Raycaster(eye,new T.Vector3(Math.sin(yaw),0,-Math.cos(yaw)),0,10);
  assert.equal(ray.intersectObject(boat).length,0,'forward bridge sightline');
 }
 const scope=new T.Box3().setFromObject(boat.userData.mast);
 const snorkel=new T.Box3().setFromObject(boat.getObjectByName('snorkel'));
 assert.ok(scope.min.z>d.bridgeZ+d.bridgeRailRadius);
 assert.ok(snorkel.min.z>scope.max.z);
 assert.ok(Math.abs(snorkel.getCenter(new T.Vector3()).x)<.01);
});

test('each foundering surface model heels before trimming, exposes just one end, then passes completely underwater',()=>{
 for(const kind of ['merchant','escort','fishing','carrier']){
  const ship=kind==='carrier'?makeCarrier(T):surfaceShip(T,kind),body=ship.userData.body;
  const point=new T.Vector3();
  const profile=drop=>{
   const {pitch,roll}=founderingPose(kind,drop);
   ship.position.y=-drop;ship.rotation.set(pitch,0,roll,'YXZ');ship.updateMatrixWorld(true);
   let top=-Infinity;const ends=[-Infinity,-Infinity],hull=ship.userData.hull;
   body.traverseVisible(part=>{
    const pos=part.geometry?.attributes.position;if(!pos)return;
    for(let i=0;i<pos.count;i++){
     point.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld);top=Math.max(top,point.y);
     if(part===hull&&Math.abs(pos.getZ(i))>50){
      const end=pos.getZ(i)<0?0:1;ends[end]=Math.max(ends[end],point.y);
     }
    }
   });
   return {pitch,roll,top,ends};
  };
  const initial=profile(0),listing=profile(.7);
  assert.equal(Math.abs(initial.roll)+Math.abs(initial.pitch),0,kind);
  assert.ok(Math.abs(listing.roll)>.005&&listing.pitch===0,kind);
  assert.ok([3,5,8,12,16,20,24].some(drop=>{
   const {pitch,ends}=profile(drop);
   return Math.abs(pitch)>.1&&Math.min(...ends)<-1&&Math.max(...ends)>1;
  }),kind+' should have one end clear of mean water level');
  const last=submergedDepth(kind);
  assert.ok(profile(last-.1).top>0&&profile(last+.1).top<0,kind+' replay waterline');
  const vessel={kind,hull:0,sunkAt:25,sinkDepth:last+5};
  assert.equal(wreckVisible(vessel,45),false);
  assert.equal(wreckVisible({...vessel,settled:true},45),false);
  assert.equal(wreckVisible({...vessel,settled:true},150),true);
  assert.equal(wreckVisible({...vessel,settled:true,sinkDepth:2},150),false);
 }
});

test('only modeled vessel kinds reach the ship models, and an unknown kind fails by name',()=>{
 const civilian=['tanker','sailboat','motorboat','speedboat'];
 const kinds=['merchant','escort','fishing','carrier','sub','launch','unknown',...civilian];
 assert.deepEqual(kinds.filter(isShipClass),['merchant','escort','fishing',...civilian]);
 assert.deepEqual(kinds.filter(isSurfaceShip),['merchant','escort','fishing','carrier',...civilian]);
 assert.equal(isShipClass('toString'),false,'inherited names are not vessel kinds');
 const sunk={hull:0,settled:true,collapsed:true,sunkAt:0,sinkDepth:200};
 assert.equal(wreckVisible({...sunk,kind:'sub'},500),true);
 assert.equal(wreckVisible({...sunk,kind:'merchant'},500),true);
 assert.throws(()=>wreckVisible({...sunk,kind:'unknown'},500),/Unknown vessel kind unknown/);
});

test('batching intact and wrecked fittings keeps the same triangles, colors and moving groups',async()=>{
 const {batchFittings}=await import('../src/model-parts.js');
 for(const kind of ['merchant','escort','fishing','carrier','sailboat']){
  for(const wreck of [false,true]){
   const ship=kind==='carrier'?makeCarrier(T):surfaceShip(T,kind);
   if(wreck)damageWreck(T,ship,false);
   const {body,mast,hull,sails,parked}=ship.userData;
   const original=[...body.children];
   const expected=original.filter(part=>part.isMesh&&part!==hull&&part!==mast&&part.material.metalness===.12);
   const vertices=[];
   for(const part of expected){
    part.updateMatrix();
    const geo=part.geometry.clone().applyMatrix4(part.matrix);
    const {position,normal}=geo.attributes;
    for(let i=0;i<position.count;i++)vertices.push([
     position.getX(i),position.getY(i),position.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i),
     ...part.material.color.toArray().map(Math.fround),
    ]);
   }
   batchFittings(T,ship);
   if(expected.length<2){assert.deepEqual(body.children,original);continue;}
   const combined=body.getObjectByName('Deck fittings');
   assert.ok(combined&&combined.material.vertexColors,kind);
   assert.equal(body.children.length,original.length-expected.length+1);
   for(const child of [mast,hull,sails,parked].filter(Boolean))assert.equal(child.parent,body);
   const {position,normal,color}=combined.geometry.attributes;
   assert.equal(position.count,vertices.length);
   for(const [i,vertex] of vertices.entries()){
    assert.deepEqual([position,normal,color].flatMap(a=>[a.getX(i),a.getY(i),a.getZ(i)]),vertex);
   }
   const sizes=parts=>parts.reduce((n,p)=>n+(p.geometry.index?.count??p.geometry.attributes.position.count),0);
   assert.equal(sizes([combined]),sizes(expected));
   assert.ok(combined.geometry.index.array.every(i=>i<position.count));
  }
 }
});
