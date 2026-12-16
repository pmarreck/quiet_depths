import {CloudDome} from './cloud-dome.js';
import {skyFragment} from './sky-shader.js';
import {blastCloud, animateCloud} from './blast-cloud.js';
import * as T from './vendor/three.module.js';
import {WakeFoam} from './wake-foam.js';
import {surfaceHeight} from './surface-motion.js';
import {fillSkyClouds, renderMath, weatherEffects} from './render-math-elm.js';

/** @typedef {object} World */
/** @typedef {Pick<World, 'time' | 'lightning' | 'impacts' | 'blasts' | 'shells'> & Parameters<typeof import('./surface-wake.js').surfaceCrossing>[0]} Skies */
/** @typedef {import('./environment.js').Environment} Environment */
/** @typedef {World['lightning'][number]} Strike */

const weatherGeometry = input => renderMath({operation: 'weatherGeometry', ...input});
const cloudSize = weatherGeometry({kind: 'size'});
const rainMesh = weatherGeometry({kind: 'rain'});
/** @type {Uint8Array | undefined} */
let cloudBytes;
let lunarTexture;
function moonTexture(){
 if(!lunarTexture){
  lunarTexture=typeof document==='undefined' ? new T.Texture() : new T.TextureLoader().load(new URL('./moon-lroc.jpg',import.meta.url).href);
  lunarTexture.colorSpace=T.SRGBColorSpace;
 }
 return lunarTexture;
}
function cloudTexture() {
 cloudBytes ??= fillSkyClouds(new Uint8Array(cloudSize * cloudSize * 4));
 const texture = new T.DataTexture(cloudBytes.slice(), cloudSize, cloudSize);
 texture.wrapS = texture.wrapT = T.RepeatWrapping;
 texture.magFilter = texture.minFilter = T.LinearFilter;
 texture.needsUpdate = true;
 return texture;
}
export class Atmosphere {
 /** @param {T.Object3D} scene @param {T.Texture | null} glow */
 constructor(scene,glow=null){
  this.wake=new WakeFoam(T);this.scene=scene;this.strikes=new Map();this.charges=new Map();this.seenStrikes=new Set();this.lastFrameTime=null;this.lastState=null;
  this.uniforms={time:{value:0},daylight:{value:1},cloud:{value:0},mist:{value:0},strikeDir:{value:new T.Vector3(0,1,0)},flash:{value:0},sunDir:{value:new T.Vector3()},moonDir:{value:new T.Vector3()},lunarCos:{value:1},clearLight:{value:1},starTime:{value:0},cloudNoise:{value:cloudTexture()}};
  this.clouds=new CloudDome(T,this.uniforms.cloudNoise);
  Object.assign(this.uniforms,this.clouds.uniforms,{moonMap:{value:moonTexture()},moonLight:{value:0}});
  this.sky=new T.Mesh(new T.SphereGeometry(20000,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:this.uniforms,vertexShader:'varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFragment}));scene.add(this.sky);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(rainMesh.position,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(rainMesh.seed,1));
  this.rainUniforms={time:{value:0},speed:{value:30},opacity:{value:0},flash:{value:0}};
  this.rain=new T.LineSegments(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:this.rainUniforms,vertexShader:'attribute float seed;uniform float time;uniform float speed;void main(){vec3 p=position;p.y+=mod(seed-time*speed,100.)-35.;p.x+=p.y*.23;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'uniform float opacity;uniform float flash;void main(){gl_FragColor=vec4(vec3(.54,.65,.75)+flash*.25,opacity);}'}));scene.add(this.rain);
  this.glow=glow;this.flashes=[];
  this.blastLight=new T.PointLight(0xff872f,0,180,2);scene.add(this.blastLight);
  this.shellVisuals=Array.from({length:12},()=>{const group=new T.Group(),shell=new T.Mesh(new T.SphereGeometry(1.4,6,4),new T.MeshBasicMaterial({color:0xffdda4,toneMapped:false})),splash=blastCloud(T);group.add(shell,splash);group.userData={shell,splash};scene.add(group);return group;});
 }
 /** @param {Strike} strike */
 bolt(strike){
  const model=weatherGeometry({kind:'bolt',seed:strike.seed,height:strike.height});
  const group=new T.Group(),points=model.points.map(coordinates=>new T.Vector3(...coordinates));
  const curve=new T.CatmullRomCurve3(points);
  for(const [radius,opacity,color] of [[38,.24,0x739dff],[10,1,0xe1eeff]]){const mat=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,fog:false,blending:T.AdditiveBlending});if(radius===10)mat.color.multiplyScalar(3);group.add(new T.Mesh(new T.TubeGeometry(curve,42,radius,4,false),mat));}
  for(const branch of model.branches){const start=points[branch.start],end=start.clone().add(new T.Vector3(...branch.offset)),mid=start.clone().lerp(end,.55).add(new T.Vector3(35,45,-20));group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([start,mid,end]),10,2.5,3),new T.MeshBasicMaterial({color:0xc6e0ff,transparent:true,opacity:.8,depthWrite:false,toneMapped:false,fog:false})));}
  group.position.set(strike.x,strike.altitude??0,-strike.y);return group;
 }
 remove(group){group.traverse(node=>{const o=node;o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});this.scene.remove(group);}
 updateFlashes(s,e,camera,underwater){
  let used=0,strongest=0;
  this.blastLight.intensity=0;
  const draw=(x,y,altitude,age,scale=1)=>{
   const flash={x,y,altitude,age,surface:surfaceHeight(x,y,s.time,e),underwater};
   const pulse=weatherEffects({kind:'flash',flash,eye:camera.position});
   if(!pulse)return;
   let group=this.flashes[used++];
   if(!group){
    group=new T.Group();
    // An orange halo stays legible against white spray; the smaller core adds light.
    for(const [color,blending] of [[0xff600b,T.NormalBlending],[0xffd57a,T.AdditiveBlending]]){
     const sprite=new T.Sprite(new T.SpriteMaterial({map:this.glow,color,transparent:true,depthWrite:false,
      toneMapped:false,fog:false,blending}));
     sprite.renderOrder=2;group.add(sprite);
    }
    this.flashes.push(group);this.scene.add(group);
   }
   group.visible=true;group.position.set(x,pulse.height,-y);
   const [halo,core]=group.children;
   halo.scale.setScalar(pulse.diameter*scale);halo.material.opacity=pulse.haloOpacity;
   core.scale.setScalar(pulse.core*scale);core.material.opacity=pulse.coreOpacity;
   if(pulse.weight>strongest){
    strongest=pulse.weight;this.blastLight.position.copy(group.position);this.blastLight.intensity=pulse.intensity*scale;
   }
  };
  for(const p of s.impacts)if(p.kind==='torpedo'||p.kind==='relief-blast')draw(p.x,p.y,p.altitude,s.time-p.time,p.kind==='relief-blast'?1.7:1);
  for(const b of s.blasts)if(b.exploded)draw(b.x,b.y,-b.depth,b.explodedAt===undefined?b.age:s.time-b.explodedAt);
  for(let i=used;i<this.flashes.length;i++)this.flashes[i].visible=false;
 }
 /** @param {Skies} s @param {Environment} e @param {T.Camera} camera @param {boolean} underwater @param {number} frameSeconds */
 update(s,e,camera,underwater,frameSeconds){
  if(this.lastState!==s){for(const group of this.strikes.values())this.remove(group);for(const group of this.charges.values())this.remove(group);this.strikes.clear();this.charges.clear();this.seenStrikes.clear();this.lastFrameTime=null;this.lastState=s;}
  const frame=weatherEffects({kind:'sky',environment:e,underwater,now:frameSeconds,previous:this.lastFrameTime??frameSeconds});
  this.lastFrameTime=frameSeconds;
  this.wake.update(s,e,underwater,frame.wakeLight);
  this.sky.visible=!underwater;this.sky.position.copy(camera.position);
  for(const key of ['daylight','cloud','flash'])this.uniforms[key].value=e[key];
  this.uniforms.starTime.value=frameSeconds;this.uniforms.clearLight.value=e.clearLight;this.uniforms.lunarCos.value=frame.lunarCos;
  this.uniforms.moonDir.value.set(e.moonDirection.x,e.moonDirection.y,e.moonDirection.z).normalize();this.uniforms.time.value=s.time;this.uniforms.sunDir.value.set(e.sunDirection.x,e.sunDirection.y,e.sunDirection.z).normalize();
  this.uniforms.mist.value=e.fog??0;this.uniforms.moonLight.value=e.moonLight;
  const recent=s.lightning.at(-1);
  if(recent)this.uniforms.strikeDir.value.set(recent.x,recent.height+(recent.altitude??0),-recent.y).sub(camera.position).normalize();
  this.rain.visible=frame.rainVisible;this.rain.position.copy(camera.position);
  this.rainUniforms.time.value=s.time;this.rainUniforms.speed.value=frame.rainSpeed;
  this.rainUniforms.opacity.value=frame.rainOpacity;this.rainUniforms.flash.value=e.flash;
  const visible=new Set();let boltFlash=0;
  for(const strike of s.lightning){
   if(!weatherEffects({kind:'lightningAge',now:s.time,time:strike.time}))continue;
   let group=this.strikes.get(strike.id);
   if(!group){
    if(this.seenStrikes.has(strike.id))continue;
    group=this.bolt(strike);group.userData.age=0;this.seenStrikes.add(strike.id);
    this.strikes.set(strike.id,group);this.scene.add(group);
   }
   group.userData.age+=frame.visualDt;
   const pulse=weatherEffects({kind:'pulse',age:group.userData.age});
   if(pulse===null)continue;
   visible.add(strike.id);group.visible=!underwater;
   group.children.forEach((object,index)=>object.material.opacity=pulse*(index===0?.24:1));
   boltFlash=Math.max(boltFlash,pulse);
  }
  this.uniforms.flash.value=Math.max(e.flash,boltFlash);this.rainUniforms.flash.value=Math.max(e.flash,boltFlash);
  for(const [id,group] of this.strikes)if(!visible.has(id)){this.remove(group);this.strikes.delete(id);}
  this.updateFlashes(s,e,camera,underwater);
  const liveCharges=new Set();
  this.shellVisuals.forEach((group,index)=>{
   const shell=s.shells[index];group.visible=!!shell;if(!shell)return;
   const pose=weatherEffects({kind:'shell',shell});
   group.position.set(pose.x,pose.y,pose.z);
   group.userData.shell.visible=pose.shell;group.userData.splash.visible=pose.splash;
   if(pose.splash)animateCloud(group.userData.splash,pose.age,8,true,shell.fromX);
  });
  for(const charge of s.blasts){liveCharges.add(charge.id);let group=this.charges.get(charge.id);if(!group){group=new T.Group();const can=new T.Mesh(new T.CylinderGeometry(.55,.55,1.6,10),new T.MeshStandardMaterial({color:0x58625b,roughness:.7}));group.add(can);const bubble=blastCloud(T);group.add(bubble);
   const trailGeo=new T.BufferGeometry();trailGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(48*3),3));
   const trail=new T.Points(trailGeo,new T.PointsMaterial({map:this.glow,size:.75,color:0xc3eaff,transparent:true,opacity:.64,depthWrite:false}));group.add(trail);
   const plume=blastCloud(T);group.add(plume);
   group.userData={can,bubble,trail,plume};this.charges.set(charge.id,group);this.scene.add(group);}
   const plan=weatherEffects({kind:'charge',charge,eye:camera.position,underwater});
   const {altitude}=plan;
   group.position.set(charge.x,altitude,-charge.y);
   group.visible=plan.visible;
   group.userData.can.visible=!charge.exploded;group.userData.bubble.visible=charge.exploded&&underwater;
   const plume=group.userData.plume;plume.visible=plan.plumeVisible;
   if(plume.visible){
    plume.position.y=surfaceHeight(charge.x,charge.y,s.time,e)-altitude+1;
    animateCloud(plume,plan.plumeAge,plan.plumeSize,true,charge.id);
   }
   const trail=group.userData.trail;
   trail.visible=plan.trailVisible;
   if(trail.visible){
    const positions=trail.geometry.attributes.position;
    const points=weatherEffects({kind:'trail',charge,altitude,time:s.time,count:positions.count});
    points.forEach(([x,y,z],index)=>positions.setXYZ(index,x,y,z));
    positions.needsUpdate=true;trail.geometry.computeBoundingSphere();
   }
   if(charge.exploded){const bubbleCloud=group.userData.bubble;animateCloud(bubbleCloud,charge.age,25,false,charge.id,true);bubbleCloud.visible&&=underwater;}
  }
  for(const [id,group] of this.charges)if(!liveCharges.has(id)){this.remove(group);this.charges.delete(id);}
  return underwater?0:boltFlash;
 }
}
