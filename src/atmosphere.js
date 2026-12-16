import {blastCloud, animateCloud} from './blast-cloud.js';
import * as T from './vendor/three.module.js';
import {WakeField,WAKE_GLSL} from './wake-field.js';
import {WakeRibbons} from './wake-ribbons.js';
import {surfaceHeight} from './surface-motion.js';
import {fillSkyClouds, renderMath, weatherEffects} from './render-math-elm.js';

/** @typedef {object} World */
/** @typedef {Pick<World, 'time' | 'lightning' | 'impacts' | 'blasts' | 'shells'> & Parameters<WakeRibbons['update']>[0]} Skies */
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
const skyFragment=`
varying vec3 vPos;uniform float time;uniform float daylight;uniform float cloud;uniform float twilight;uniform float flash;uniform float mist;uniform vec3 strikeDir;uniform vec3 sunDir;uniform vec3 moonDir;uniform float lunarCos;uniform float clearLight;uniform float starTime;uniform sampler2D cloudNoise;
uniform sampler2D moonMap;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
float fbm(vec2 p){float n=0.;float a=.5;for(int i=0;i<5;i++){n+=noise(p)*a;p=p*2.03+vec2(7.1,3.7);a*=.5;}return n;}
void main(){vec3 d=normalize(vPos);float h=max(d.y,0.);vec3 top=mix(vec3(.005,.012,.032),vec3(.12,.32,.55),daylight);vec3 horizon=mix(vec3(.022,.038,.065),vec3(.64,.72,.78),daylight);vec3 col=mix(horizon,top,pow(h,.45));
float sunDot=max(dot(d,sunDir),0.);col+=vec3(.75,.28,.06)*twilight*pow(1.-h,7.)*(.3+.7*pow(sunDot,5.));float sun=smoothstep(.99982,.99994,sunDot)*step(-.03,sunDir.y);col=mix(col,vec3(1.,.88,.6),sun*clearLight);col+=vec3(.2,.12,.05)*pow(sunDot,80.)*daylight;
vec2 stars=vec2(atan(d.x,d.z),asin(d.y))*380.;vec2 cell=floor(stars);float seed=hash(cell);
float star=step(.9977,seed)*(1.-smoothstep(.13,.53,length(fract(stars)-.5)));
col+=vec3(.38,.48,.63)*star*(1.-daylight)*smoothstep(.02,.3,h)*clearLight*(.96+.04*sin(starTime*.30+seed*3000.));
float alignment=dot(d,moonDir);
if(alignment>.99983 && d.y>0.){
 vec3 disc=(d-alignment*moonDir)/.016;
 float r2=dot(disc,disc),rim=1.-smoothstep(.88,1.,r2);
 float facing=sqrt(max(0.,1.-r2));
 vec3 north=abs(moonDir.y)>.999?vec3(0.,0.,1.):vec3(0.,1.,0.);
 vec3 east=normalize(cross(north,moonDir));
 vec3 localUp=cross(moonDir,east);
 vec2 lunarUV=vec2(.5+atan(dot(disc,east),max(.0001,facing))/6.2831853,.5+asin(clamp(dot(disc,localUp),-1.,1.))/3.1415927);
 vec3 albedo=mix(vec3(.36),vec3(1.44),texture2D(moonMap,lunarUV).rgb);
 vec3 towardSun=sunDir-dot(sunDir,moonDir)*moonDir;
 float normalLight=dot(disc,towardSun/max(.0001,length(towardSun)))*sqrt(max(0.,1.-lunarCos*lunarCos))-facing*lunarCos;
 col+=vec3(.72,.79,.94)*albedo*rim*smoothstep(-.035,.035,normalLight)*clearLight*(1.-.6*daylight);
}
vec2 uv=d.xz/(.18+max(d.y,0.))*.65+vec2(time*.002,time*.0007);float n=texture2D(cloudNoise,uv*.13).r;float cover=smoothstep(mix(.82,.23,cloud),mix(.94,.56,cloud),n);vec3 cloudCol=mix(vec3(.025,.038,.065),vec3(.43,.48,.52),daylight);cloudCol+=vec3(.7,.8,1.)*flash*.8;col=mix(col,cloudCol,cover*clamp(cloud*1.25,0.,1.));col=mix(col,vec3(.61,.66,.65),mist*(1.-smoothstep(.01,.3,h))*.85);col+=vec3(.45,.55,.7)*flash*(.15+.35*cloud);col+=vec3(.70,.78,1.)*flash*pow(max(0.,dot(d,strikeDir)),120.)*cloud;gl_FragColor=vec4(col,1.);}`;
function cloudTexture() {
 cloudBytes ??= fillSkyClouds(new Uint8Array(cloudSize * cloudSize * 4));
 const texture = new T.DataTexture(cloudBytes.slice(), cloudSize, cloudSize);
 texture.wrapS = texture.wrapT = T.RepeatWrapping;
 texture.magFilter = texture.minFilter = T.LinearFilter;
 texture.needsUpdate = true;
 return texture;
}
// A strip of foam on either side of each old surface crossing. The samples
// stay in world coordinates after a turn, stop or dive.
function wakeMesh(field) {
 const ribbons=new WakeRibbons(),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(ribbons.positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('foam',new T.BufferAttribute(ribbons.foam,1).setUsage(T.DynamicDrawUsage));
 geometry.setIndex(new T.BufferAttribute(ribbons.indices,1).setUsage(T.DynamicDrawUsage));
 geometry.setDrawRange(0,0);
 const material=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{light:{value:1},...field.uniforms},
  vertexShader:`${WAKE_GLSL}
   attribute float foam; varying float alpha; varying vec2 at;
   void main(){
    alpha=foam;at=position.xz;
    vec3 p=position;
    p.y+=wakeSample(vec2(p.x,-p.z)).x;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:'varying float alpha; varying vec2 at; uniform float light; void main(){float ripples=.65+.35*sin(at.x*2.3+sin(at.y*1.8));gl_FragColor=vec4(vec3(.58,.78,.80)*light,alpha*ripples);}'});
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.userData.ribbons=ribbons;return mesh;
}
function updateWake(mesh,s,e,underwater,light){
 const g=mesh.geometry,count=underwater?0:mesh.userData.ribbons.update(s,e);
 g.setDrawRange(0,count);mesh.visible=count>0;
 if(!mesh.visible)return;
 if(g.index)g.index.needsUpdate=true;
 g.attributes.position.needsUpdate=g.attributes.foam.needsUpdate=true;
 mesh.material.uniforms.light.value=light;
}
export class Atmosphere {
 /** @param {T.Object3D} scene @param {T.Texture | null} glow */
 constructor(scene,glow=null,field=new WakeField()){
  this.wake=wakeMesh(field);scene.add(this.wake);this.scene=scene;this.strikes=new Map();this.charges=new Map();this.seenStrikes=new Set();this.lastFrameTime=null;this.lastState=null;
  this.uniforms={time:{value:0},daylight:{value:1},cloud:{value:0},twilight:{value:0},mist:{value:0},strikeDir:{value:new T.Vector3(0,1,0)},flash:{value:0},sunDir:{value:new T.Vector3()},moonDir:{value:new T.Vector3()},lunarCos:{value:1},clearLight:{value:1},starTime:{value:0},cloudNoise:{value:cloudTexture()}};
  this.uniforms.moonMap={value:moonTexture()};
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
  updateWake(this.wake,s,e,underwater,frame.wakeLight);
  this.sky.visible=!underwater;this.sky.position.copy(camera.position);
  for(const key of ['daylight','cloud','twilight','flash'])this.uniforms[key].value=e[key];
  this.uniforms.starTime.value=frameSeconds;this.uniforms.clearLight.value=e.clearLight;this.uniforms.lunarCos.value=frame.lunarCos;
  this.uniforms.moonDir.value.set(e.moonDirection.x,e.moonDirection.y,e.moonDirection.z).normalize();this.uniforms.time.value=s.time;this.uniforms.sunDir.value.set(e.sunDirection.x,e.sunDirection.y,e.sunDirection.z).normalize();
  this.uniforms.mist.value=e.fog??0;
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
