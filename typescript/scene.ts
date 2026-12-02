import type {ReplayPicture} from './instant-replay.ts';
import {applyScopePose} from './periscope.ts';
import {stationLamp} from './convoy-watch.ts';
import {lampLit,lampRange} from './signal-lamp.ts';
import {surfaceShip,isShipClass} from './surface-ship.ts';
import {makeCarrier} from './carrier-model.ts';
import {damageWreck} from './wrecks.ts';
import {founderingPose,isSurfaceShip,wreckVisible} from './foundering.ts';
import * as T from './vendor/three.module.js';
import {bottom,rad} from './mechanics.ts';
import {feedActive,cameraEuler,droneCameraPitch,orbitVerticalFov} from './controls.ts';
import {environmentAt,wavePhaseAt,surfaceHeight,scopePosition,boatSurfacePose,hash01} from './environment.ts';
import {SEA_SAMPLE_GLSL,waterColumnLight} from './sea-shading.ts';
import {FloodBubbles} from './flood-bubbles.ts';
import {SternSpray} from './stern-spray.ts';
import {Atmosphere} from './atmosphere.ts';
import {UnderseaLife} from './undersea.ts';
import {FLOOR_WIDTH,FLOOR_SEGMENTS} from './seafloor.ts';
import {createSubmarine,renderedScrewAngle} from './submarine-model.ts';
import {SUB_DESIGN as D} from './page-catalog.js';
import {CombatScene} from './combat-scene.ts';
import {tetherPoints} from './tether.ts';
import {makeRov} from './rov-model.ts';
import type {Environment} from './environment.ts';
import type {World} from './patrol-world.ts';

type Triple = [number, number, number];
type Uniform<V> = {value: V};
type Disposable = T.Object3D & {geometry?: T.BufferGeometry; material?: T.Material};
type Leak = Parameters<FloodBubbles['update']>[1][number];
// The orbit camera: distance, pitch and yaw around a focus, which defaults to the sub.
export interface Orbit {distance: number; pitch: number; yaw: number; focus?: {x: number; y: number; depth: number}}
export type ShipSpec = {kind: string; side?: string; wreck?: boolean};
const unknownVessel = (kind: string) => new Error('No model for vessel kind ' + kind);
const ROV_LAMP_INTENSITY=1100;
const waterVertex=`
uniform float time;uniform vec2 origin;uniform float waveScale;uniform float wavePhase;
varying vec3 vWorld;
varying vec3 vNormal;
${SEA_SAMPLE_GLSL}
void main(){vec3 p=position;vec3 sea=seaSample(p.xy+origin);p.z=sea.x;vec4 world=modelMatrix*vec4(p,1.);vWorld=world.xyz;vNormal=normalize(vec3(-sea.y,1.,sea.z));gl_Position=projectionMatrix*viewMatrix*world;}`;
const waterFragment=`
uniform float time;uniform vec3 sunDir;uniform float underwater;uniform float daylight;uniform float cloud;uniform float twilight;uniform float waveScale;uniform float wavePhase;uniform vec3 fogColor;uniform float fogDensity;uniform float flash;
uniform float underwaterSun;uniform vec3 moonDir;uniform float moonLight;uniform float clearLight;
varying vec3 vWorld;varying vec3 vNormal;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
float waveFocus(vec2 p){
 float phase=wavePhase*1.6;
 float a=sin(dot(p,vec2(.53,.19))+phase+sin(p.y*.24)*.8);
 float b=sin(dot(p,vec2(-.33,.71))-phase*.68);
 return 1.-smoothstep(.04,.42,abs(a+.65*b));
}
vec3 underside(vec3 view,vec3 normal){
 float distanceToSurface=length(cameraPosition-vWorld);
 // Snell's window: the sky is visible inside a cone about 49 degrees
 // from the downward-facing surface normal.
 float window=smoothstep(.60,.72,dot(view,-normal));
 float swell=.65+.35*sin(dot(normal.xz,vec2(23.,35.))+vWorld.y*1.4);
 float ripple=sin(dot(vWorld.xz,vec2(.36,.82))+sin(vWorld.x*.71-time)*1.4-time*1.25);
 float exposure=daylight*(1.-.53*cloud);
 vec3 ceiling=mix(vec3(.034,.15,.23),vec3(.20,.49,.66),window);
 ceiling=vec3(.003,.009,.020)+ceiling*exposure*swell*(.87+.13*ripple);
 float visibleThroughWater=exp(-distanceToSurface*.023-pow(distanceToSurface*fogDensity,2.));
 vec3 color=mix(fogColor,ceiling,visibleThroughWater);
 if(underwaterSun>.01){
  vec3 sunRay=refract(-sunDir,vec3(0.,1.,0.),1./1.333);
  float shafts=0.;
  for(int i=0;i<3;i++){
   float fraction=(float(i)+.5)/3.;
   vec3 point=mix(cameraPosition,vWorld,fraction);
   vec2 source=point.xz+sunRay.xz*(min(point.y,0.)/max(-sunRay.y,.2));
   float path=-min(point.y,0.)/max(-sunRay.y,.2)+fraction*distanceToSurface;
   shafts+=waveFocus(source)*exp(-.045*path);
  }
  float surfaceGlints=waveFocus(vWorld.xz*1.8)*window*visibleThroughWater;
  color+=vec3(.045,.21,.31)*underwaterSun*(shafts*.48*(1.-exp(-distanceToSurface*.15))+.38*surfaceGlints);
 }
 return color+vec3(.05,.13,.24)*flash;
}
void main(){vec3 V=normalize(cameraPosition-vWorld);vec3 N=normalize(vNormal);N.x+=sin(vWorld.x*.16+time*1.6)*.035+noise(vWorld.xz*.18+time*.1)*.06;N.z+=sin(vWorld.z*.23-time*1.4)*.045;N=normalize(N);if(underwater>.5){gl_FragColor=linearToOutputTexel(vec4(underside(V,N),1.));return;}float fres=pow(1.-max(dot(V,N),0.),3.);float spec=pow(max(dot(reflect(-sunDir,N),V),0.),90.);vec3 deep=mix(vec3(.005,.014,.026),mix(vec3(.025,.16,.23),vec3(.035,.10,.13),cloud),daylight);vec3 reflection=mix(vec3(.025,.05,.085),mix(vec3(.43,.60,.72),vec3(.27,.34,.39),cloud),daylight);vec3 col=mix(deep,reflection,fres*.85);col+=vec3(1.,.69,.35)*spec*daylight*clearLight*step(0.,sunDir.y);float silver=pow(max(dot(reflect(-moonDir,N),V),0.),78.);col+=vec3(.62,.72,.96)*silver*moonLight;col+=vec3(.2,.075,.025)*twilight*pow(fres,2.)*.4;float band=sin(vWorld.x*.051+vWorld.z*.032+time)*sin(vWorld.z*.08-time*.7);float foam=smoothstep(1.2,1.9,vWorld.y/max(waveScale,.1))*smoothstep(.7,1.,band);col=mix(col,mix(vec3(.07,.11,.14),vec3(.65,.74,.77),daylight),foam*.6);float dist=length(cameraPosition-vWorld);col=mix(col,fogColor,1.-exp(-pow(dist*fogDensity,2.)));col+=vec3(.32,.43,.6)*flash;gl_FragColor=vec4(col,1.);}`;
export class OceanScene{
 THREE: typeof T; canvas: HTMLCanvasElement; renderer: T.WebGLRenderer; scene: T.Scene; camera: T.PerspectiveCamera;
 hemi: T.HemisphereLight; sun: T.DirectionalLight; moon: T.DirectionalLight;
 waterUniforms: {time: Uniform<number>; origin: Uniform<T.Vector2>; sunDir: Uniform<T.Vector3>; underwater: Uniform<number>; underwaterSun: Uniform<number>;
  moonLight: Uniform<number>; clearLight: Uniform<number>; moonDir: Uniform<T.Vector3>; waveScale: Uniform<number>; wavePhase: Uniform<number>; daylight: Uniform<number>;
  cloud: Uniform<number>; twilight: Uniform<number>; fogColor: Uniform<T.Color>; fogDensity: Uniform<number>; flash: Uniform<number>};
 water: T.Mesh; atmosphere: Atmosphere; terrain: T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial>;
 lampRay: T.Raycaster; lampPosition: T.Vector3; lampScreen: T.Vector3; ships: Map<string, T.Object3D>; own: T.Group; rov: T.Group;
 caustics: {causticTime: Uniform<number>; causticStrength: Uniform<number>}; life: UnderseaLife; combat: CombatScene; cable: T.Line;
 bubbleUniforms: {strength: Uniform<number>; clock: Uniform<number>; trailLength: Uniform<number>; radius: Uniform<number>; stern: Uniform<number>};
 bubbles: T.Points; floodStreams: WeakMap<object, FloodBubbles>; leakAnchor: T.Vector3; leakMist: T.Points; sternSpray: SternSpray;
 spray: T.Points<T.BufferGeometry, T.ShaderMaterial>; light: T.SpotLight; particles: T.Points; driftingBubbles: T.Points;
 glow?: T.CanvasTexture; currentFloodStream?: FloodBubbles; terrainSeed?: number; terrainEast?: number; terrainNorth?: number;
 lampView?: string; lampSource?: string | null; motionState?: World|ReplayPicture; motionTime?: number; listener?: {view: string; depth: number}; boltVisible?: boolean;
 constructor(canvas: HTMLCanvasElement){
  this.THREE=T;this.canvas=canvas;this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1));this.renderer.setClearColor(0x687a78);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene=new T.Scene();this.scene.fog=new T.FogExp2(0x627475,.00015);this.camera=new T.PerspectiveCamera(38,1,.5,23000);
  this.hemi=new T.HemisphereLight(0xd4d9c8,0x18353e,2);this.scene.add(this.hemi);this.sun=new T.DirectionalLight(0xffd6a0,2.7);this.scene.add(this.sun);this.moon=new T.DirectionalLight(0xb8d3ff,.2);this.scene.add(this.moon);
  this.waterUniforms={time:{value:0},origin:{value:new T.Vector2()},sunDir:{value:new T.Vector3(-.5,.12,-1).normalize()},underwater:{value:0},underwaterSun:{value:0},moonLight:{value:0},clearLight:{value:1},moonDir:{value:new T.Vector3()},waveScale:{value:1},wavePhase:{value:0},daylight:{value:1},cloud:{value:0},twilight:{value:0},fogColor:{value:new T.Color()},fogDensity:{value:.0002},flash:{value:0}};
  const geo=new T.PlaneGeometry(30000,30000,256,256);const wp=geo.attributes.position;for(let i=0;i<wp.count;i++){for(const axis of ['X','Y']){const u=(axis==='X'?wp.getX(i):wp.getY(i))/15000,stretched=Math.sign(u)*15000*Math.pow(Math.abs(u),2.4);if(axis==='X')wp.setX(i,stretched);else wp.setY(i,stretched);}}this.water=new T.Mesh(geo,new T.ShaderMaterial({uniforms:this.waterUniforms,vertexShader:waterVertex,fragmentShader:waterFragment,side:T.DoubleSide}));this.water.rotation.x=-Math.PI/2;this.scene.add(this.water);
  this.atmosphere=new Atmosphere(this.scene,this.glowTexture());
  const terrainGeo=new T.PlaneGeometry(FLOOR_WIDTH,FLOOR_WIDTH,FLOOR_SEGMENTS,FLOOR_SEGMENTS);
  terrainGeo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(terrainGeo.attributes.position.count*3),3));
  const sediment=new T.MeshStandardMaterial({vertexColors:true,color:0x847e70,roughness:1,side:T.DoubleSide});
  new T.TextureLoader().load(new URL('./seafloor-sediment.jpg',import.meta.url).href,map=>{
   map.colorSpace=T.SRGBColorSpace;
   map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
   // Each 8 km terrain recenter advances 500 tiles, preserving the mirror phase.
   map.repeat.setScalar(FLOOR_WIDTH/16);
   map.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
   sediment.map=map;sediment.color.setHex(0xffffff);sediment.needsUpdate=true;
  });
  this.terrain=new T.Mesh(terrainGeo,sediment);this.terrain.rotation.x=-Math.PI/2;this.scene.add(this.terrain);
  this.lampRay=new T.Raycaster();this.lampPosition=new T.Vector3();this.lampScreen=new T.Vector3();
  this.ships=new Map();this.own=this.makeSub();this.scene.add(this.own);
  this.rov=makeRov(T);this.rov.visible=false;this.scene.add(this.rov);
  this.caustics={causticTime:{value:0},causticStrength:{value:0}};
  this.own.traverse(part=>{
   const material=(part as {material?: T.Material & {isMeshStandardMaterial?: boolean}}).material;
   if(!material?.isMeshStandardMaterial)return;
   material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,this.caustics);
    shader.vertexShader='varying vec3 causticPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
     '#include <worldpos_vertex>\ncausticPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader='varying vec3 causticPoint;\nuniform float causticTime;\nuniform float causticStrength;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
     `#include <emissivemap_fragment>
     vec2 ray = causticPoint.xz * 0.66;
     ray += vec2(sin(ray.y * 0.7 + causticTime), sin(ray.x * 0.85 - causticTime)) * 0.55;
     float ridges = abs(sin(ray.x + causticTime * 0.43) + sin(ray.y - causticTime * 0.27));
     float caustic = (1.0 - smoothstep(0.015, 0.27, ridges)) * causticStrength * step(causticPoint.y, 0.0);
     totalEmissiveRadiance += vec3(0.09, 0.22, 0.24) * caustic;`);
   };
  });
  this.life=new UnderseaLife(this.scene,()=>this.makeSub(),ship=>this.makeShip(ship));
  this.combat=new CombatScene(this.scene,this.glowTexture());const cableGeo=new T.BufferGeometry();cableGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(48*3),3));this.cable=new T.Line(cableGeo,new T.LineBasicMaterial({color:0x879183,transparent:true,opacity:.8}));this.scene.add(this.cable);
  const bubbles=new T.BufferGeometry(),seeds: number[]=[];
  for(let i=0;i<256;i++)seeds.push(hash01(13,i),hash01(19,i),hash01(23,i));
  bubbles.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  this.bubbleUniforms={strength:{value:0},clock:{value:0},trailLength:{value:0},radius:{value:D.propellerRadius},stern:{value:D.propellerZ}};
  this.bubbles=new T.Points(bubbles,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:this.bubbleUniforms,
   vertexShader:`
    uniform float strength,clock,trailLength,radius,stern;
    varying float opacity;
    void main(){
     float lifetime=.22+.78*position.z;
     float age=fract(clock*.64/lifetime+position.x);
     float travel=age*lifetime,angle=6.28318*position.y+4.*travel;
     float spread=radius*(.21+.7*position.x)+travel*(.8+1.8*position.z);
     vec3 offset=vec3(cos(angle)*spread,sin(angle)*spread+travel*travel*1.5,stern+.22+travel*trailLength);
     vec4 p=modelViewMatrix*vec4(offset,1.);
     opacity=strength*(1.-smoothstep(.12,1.,age))*(1.-.65*travel);
     gl_PointSize=clamp(180.*strength*(1.-.6*age)/max(.1,-p.z),1.,8.);
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`varying float opacity;
    void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(.72,.9,.96,(1.-r)*opacity*.78);}`
  }));
  this.bubbles.frustumCulled=false;this.own.add(this.bubbles);
  this.floodStreams=new WeakMap();this.leakAnchor=new T.Vector3();
  const leakGeometry=new T.BufferGeometry();
  const skin=new T.PointsMaterial({color:0xc5e9f3,transparent:true,opacity:.85,depthWrite:false,size:1});
  skin.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float width;\n'+shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * width;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_particle_fragment>',`
    vec2 cell=gl_PointCoord-0.5;
    float r=2.*length(cell);
    if(r>1.)discard;
    float rim=smoothstep(.52,.81,r)*(1.-smoothstep(.81,1.,r));
    float glint=1.-smoothstep(.01,.20,length(cell-vec2(-.19,.23)));
    diffuseColor.a*=.12+.62*rim+.24*glint;
   `);
  };
  this.leakMist=new T.Points(leakGeometry,skin);this.leakMist.frustumCulled=false;this.scene.add(this.leakMist);
  this.sternSpray=new SternSpray();
  const sprayGeometry=new T.BufferGeometry();
  sprayGeometry.setAttribute('position',new T.BufferAttribute(this.sternSpray.positions,3).setUsage(T.DynamicDrawUsage));
  sprayGeometry.setAttribute('opacity',new T.BufferAttribute(this.sternSpray.opacity,1).setUsage(T.DynamicDrawUsage));
  sprayGeometry.setAttribute('width',new T.BufferAttribute(this.sternSpray.widths,1).setUsage(T.DynamicDrawUsage));
  this.spray=new T.Points(sprayGeometry,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{brightness:{value:1}},
   vertexShader:`attribute float opacity;attribute float width;varying float fade;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);fade=opacity;gl_Position=projectionMatrix*p;gl_PointSize=clamp(150.*width/max(.1,-p.z),1.,24.);}`,
   fragmentShader:`uniform float brightness;varying float fade;
    void main(){float r=2.*length(gl_PointCoord-.5);if(r>1.)discard;gl_FragColor=vec4(vec3(.82,.92,.98)*brightness,(1.-smoothstep(.35,1.,r))*.9*fade);}`
  }));
  this.spray.frustumCulled=false;this.scene.add(this.spray);
  this.light=new T.SpotLight(0xd5e5ea,ROV_LAMP_INTENSITY,240,Math.PI/3,.8,2);this.scene.add(this.light,this.light.target);
  const particles=new T.BufferGeometry(),pts: number[]=[];for(let i=0;i<800;i++)pts.push((hash01(904,i)-.5)*600,(hash01(905,i)-.5)*220,(hash01(906,i)-.5)*600);particles.setAttribute('position',new T.Float32BufferAttribute(pts,3));this.particles=new T.Points(particles,new T.PointsMaterial({size:.4,color:0x9fc6b2,transparent:true,opacity:.35}));this.scene.add(this.particles);
  const drifting=new T.BufferGeometry();drifting.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(72*3),3));
  this.driftingBubbles=new T.Points(drifting,new T.PointsMaterial({map:this.glowTexture(),size:.55,color:0xc2eaf4,transparent:true,opacity:.55,depthWrite:false}));
  this.driftingBubbles.frustumCulled=false;this.scene.add(this.driftingBubbles);
 }
 mat(color: number){return new T.MeshStandardMaterial({color,roughness:.86,metalness:.12});}
 box(g: T.Object3D,size: Triple,pos: Triple,mat: T.Material){const m=new T.Mesh(new T.BoxGeometry(...size),mat);m.position.set(...pos);g.add(m);return m;}
 glowTexture(): T.CanvasTexture {if(this.glow)return this.glow;const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const c=canvas.getContext('2d');if(!c)throw new Error('Glow canvas is unavailable');const gradient=c.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.12,'#ffffffe0');gradient.addColorStop(.4,'#ffffff44');gradient.addColorStop(1,'#ffffff00');c.fillStyle=gradient;c.fillRect(0,0,32,32);this.glow=new T.CanvasTexture(canvas);return this.glow;}
 updateTubeDoors(model: T.Object3D,shots: World['projectiles'],launcher: string | null){
  for(const [i,tube] of model.userData.tubes.entries()){
   const side=i*2-1,shot=shots.find(p=>p.tubeSide===side&&p.age<1.8&&(launcher===null?p.owner==='player':p.launcher===launcher));
   tube.rotation.y=shot?-side*1.5*Math.min(1,(1.8-shot.age)*4):0;
  }
 }
 makeShip(ship: ShipSpec): T.Object3D {
  if(ship.kind==='carrier')return makeCarrier(T);
  if(ship.kind==='sub')return this.makeSub();
  if(!isShipClass(ship.kind))throw unknownVessel(ship.kind);
  const root=surfaceShip(T,ship.kind),{body:g,lights,flagAt,signalAt,bridgeAt}=root.userData;
  if(ship.side){
   const friendly=ship.side==='friendly',pennant=new T.BufferGeometry();
   const points=friendly?[0,3,0, 1,3,10, .5,0,6, 0,3,0, .5,0,6, 0,-2,0, 0,-2,0, .5,0,6, 1,-2,10]
                        :[0,3,0, 1,.5,10, 0,-2,0];
   pennant.setAttribute('position',new T.Float32BufferAttribute(points,3));pennant.computeVertexNormals();
   const flag=new T.Mesh(pennant,new T.MeshStandardMaterial({color:friendly?0x679acf:0xd98c43,side:T.DoubleSide}));
   flag.position.set(...(flagAt as Triple));g.add(flag);
  }
  const [beam,y,z]=bridgeAt,[,mastY,mastZ]=signalAt;
  for(const [x,h,along,color,size] of [[-beam,y,z,0xff5c43,28],[beam,y,z,0x6cff9c,28],[0,mastY+4,mastZ,0xffdda5,36],[0,y+2,z+8,0xffd493,25]]){
   const sprite=new T.Sprite(new T.SpriteMaterial({map:this.glowTexture(),color,transparent:true,depthWrite:false,fog:false,toneMapped:false,blending:T.AdditiveBlending}));
   sprite.position.set(x,h,along);sprite.scale.set(size,size,1);lights.add(sprite);
  }
  if(ship.wreck){damageWreck(T,root,false);lights.visible=false;}
  return root;
 }
 updateFloodBubbles(s: World|ReplayPicture,time: number,env: Environment){
  let stream=this.floodStreams.get(s);
  if(!stream){stream=new FloodBubbles();this.floodStreams.set(s,stream);}
  const geo=this.leakMist.geometry;
  if(this.currentFloodStream!==stream){
   if(this.currentFloodStream)geo.dispose();
   geo.setAttribute('position',new T.BufferAttribute(stream.positions,3).setUsage(T.DynamicDrawUsage));
   geo.setAttribute('width',new T.BufferAttribute(stream.sizes,1).setUsage(T.DynamicDrawUsage));
   this.currentFloodStream=stream;
  }
  const leaks: Leak[]=[];
  const addLeak=(id: string,mesh: T.Object3D | null | undefined,rate: number)=>{
   if(!mesh||!(rate>0)||mesh.position.distanceToSquared(this.camera.position)>450**2)return;
   // The breach is on the outer plating, below the surfaced waterline.
   const side=id.length%2?1:-1,z=-12+id.length%5*3;
   const p=mesh.localToWorld(this.leakAnchor.set(side*4.98,.65,z));
   leaks.push({id,rate,x:p.x,y:p.y,z:p.z});
  };
  if(!s.imploded)addLeak('player',this.own,s.flood);
  for(const v of s.ships)if(v.kind==='sub'&&!v.settled&&!v.collapsed)
   addLeak(v.id,this.ships.get(v.id),v.flood||(v.sunkAt!==undefined?3:0));
  const count=stream.update(time,leaks,(x,z)=>surfaceHeight(x,-z,time,env));
  geo.setDrawRange(0,count);this.leakMist.visible=count>0;
  if(count){geo.attributes.position.needsUpdate=true;geo.attributes.width.needsUpdate=true;}
 }
 updateTerrain(x: number,y: number,seed?: number){
  const tile=FLOOR_WIDTH/2,east=Math.round(x/tile)*tile,north=Math.round(y/tile)*tile;
  if(this.terrainSeed===seed&&this.terrainEast===east&&this.terrainNorth===north)return;
  this.terrainSeed=seed;this.terrainEast=east;this.terrainNorth=north;
  const g=this.terrain.geometry,p=g.attributes.position,colors=g.attributes.color,color=new T.Color();
  for(let i=0;i<p.count;i++){
   const x=east+p.getX(i),y=north+p.getY(i),depth=bottom(x,y,seed);
   const patch=Math.sin(x/95+Math.cos(y/140))*Math.cos(y/81+x/300);
   p.setZ(i,-depth);color.setHex(depth<0?0x81917d:0x9eb1a7).multiplyScalar(.88+.12*patch);
   colors.setXYZ(i,color.r,color.g,color.b);
  }
  p.needsUpdate=true;colors.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  this.terrain.position.set(east,0,-north);
 }
 makeSub(){return createSubmarine(T);}
 resize(w: number,h: number){if(this.canvas.width!==Math.floor(w*this.renderer.getPixelRatio())||this.canvas.height!==Math.floor(h*this.renderer.getPixelRatio())){this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}}
 clear(){this.renderer.setClearColor(0x0a171b);this.renderer.clear();}
 render(s:ReplayPicture,view:'replay',zoom:number,time:number,orbit:Orbit|null|undefined,frameSeconds?:number):void;
 render(s:World,view:string,zoom:number,time:number,orbit:Orbit|null|undefined,frameSeconds?:number):void;
 render(s:World|ReplayPicture,view:string,zoom:number,time:number,orbit:Orbit|null|undefined,frameSeconds=time){
  this.lampView=view;this.lampSource=null;
  // Only live patrols carry a save version and can supply gameplay readings.
  const liveWorld='version' in s?s:null;
  if(view!=='replay'){
   if(!liveWorld)throw new Error('A live view requires a patrol world');
   if(!feedActive(liveWorld,view)){this.clear();return;}
  }
  // Orbit and replay views always arrive with their camera.
  const orbitAt=()=>{if(!orbit)throw new Error('An orbiting view needs its orbit camera');return orbit;};
  const orbiting=view==='orbit'||view==='replay',e=environmentAt(s),drone=view==='drone',tower=view==='tower',gun=view==='gun';
  // A followed torpedo can be far from the boat. Center the rendered area there.
  const viewOrigin=orbiting?orbitAt().focus??s:drone?s.drone:s;
  this.updateTerrain(viewOrigin.x,viewOrigin.y,s.environment.chartSeed);
  const hull=boatSurfacePose(s,e,time),hullY=-hull.depth;
  const motionDt=this.motionState===s&&this.motionTime!==undefined?time-this.motionTime:0;
  this.motionState=s;this.motionTime=time;
  if(orbiting){
   const orbit=orbitAt(),focus=orbit.focus??{x:s.x,y:s.y,depth:hull.depth};
   const offset=orbit.distance*Math.cos(orbit.pitch),x=focus.x+offset*Math.sin(orbit.yaw),y=focus.y+offset*Math.cos(orbit.yaw);
   let elevation=-focus.depth+orbit.distance*Math.sin(orbit.pitch);
   elevation=Math.max(-bottom(x,y,s.environment.chartSeed)+1,elevation);
   this.camera.position.set(x,elevation,-y);this.camera.lookAt(focus.x,-focus.depth,-focus.y);
   this.camera.fov=orbitVerticalFov(this.camera.aspect);
   this.light.position.copy(this.camera.position);this.light.target.position.set(focus.x,-focus.depth,-focus.y);this.particles.position.copy(this.camera.position);
  }
  // Keep the virtual orbit light readable as the camera moves away from the hull.
  this.light.distance=view==='replay'?Math.max(240,orbitAt().distance*3):240;
  this.light.intensity=orbiting?2.8*orbitAt().distance**2:ROV_LAMP_INTENSITY;
  this.own.visible=drone||tower||gun||orbiting;this.own.position.set(s.x,hullY,-s.y);this.own.rotation.set(hull.pitch,-rad(s.heading),hull.roll,'YXZ');
  let pose;
  if(drone){
   const d=s.drone,a=rad(d.heading),pitch=droneCameraPitch(d.verticalSpeed,d.nosePitch),reach=100*Math.cos(pitch);
   this.camera.position.set(d.x,d.depth<.5?.8:-d.depth,-d.y);
   pose=cameraEuler(d.heading,pitch);
   this.light.position.copy(this.camera.position);
   this.light.target.position.set(d.x+Math.sin(a)*reach,this.camera.position.y+100*Math.sin(pitch),-d.y-Math.cos(a)*reach);
   this.particles.position.copy(this.camera.position);
   this.camera.fov=65;
  }
  else if(!orbiting){
   let yaw: number,pitch: number;
   if(tower){
    this.own.localToWorld(this.camera.position.set(0,D.bridgeEye,D.bridgeZ));
    yaw=s.towerAngle;pitch=s.towerPitch;this.camera.fov=65/zoom;
   }else if(gun){
    this.own.localToWorld(this.camera.position.set(0,6,-16));
    yaw=s.gun.angle;pitch=rad(s.gun.elevation);this.camera.fov=55/zoom;
   }else{
    const eye=scopePosition(hull,s);this.camera.position.set(eye.x,-eye.depth,-eye.y);
    yaw=s.scopeAngle;pitch=0;this.camera.fov=38/zoom;
   }
   this.camera.rotation.set(pitch,-rad(yaw),0,'YXZ');
   this.camera.quaternion.premultiply(this.own.quaternion);
  }
  if(pose)this.camera.rotation.set(pose.x,pose.y,pose.z,pose.order);
  const camera=this.camera.position;
  const cameraDepth=surfaceHeight(camera.x,-camera.z,time,e)-camera.y;
  this.listener={view,depth:cameraDepth};
  const underwater=view==='scope'?cameraDepth>=-.15:cameraDepth>0;
  const light=underwater?waterColumnLight(cameraDepth,e):null;
  const sceneFog=this.scene.fog as T.FogExp2,fog=sceneFog.color;
  let ambient: number,direct: number;
  if(light){
   fog.setHex(0x040b1c);
   fog.r+=light.red*.025;
   fog.g+=light.green*.24;
   fog.b+=light.blue*.43;
   ambient=.025+.8*(light.red+light.green+2*light.blue)/4;
   direct=.52*light.blue*(1-e.cloud*.8);
  }else{
   fog.setHex(0x061022).lerp(new T.Color(e.cloud>.6?0x526373:0x98b9ce),e.daylight);
   if(e.fog>0)fog.lerp(new T.Color(0xa4afac),e.fog*.85);
   ambient=.15+1.8*e.daylight;
   direct=2.7*e.daylight*(1-e.cloud*.7);
  }
  this.caustics.causticTime.value=time*(.7+e.waveScale*.2);
  this.caustics.causticStrength.value=(light?.direct??0)*.63*Math.exp(-Math.max(0,s.depth)/37);
  this.water.position.set(viewOrigin.x,0,-viewOrigin.y);
  const water=this.waterUniforms;
  water.time.value=time;water.wavePhase.value=wavePhaseAt(time,e);
  water.underwater.value=underwater?1:0;
  water.underwaterSun.value=light?.direct??0;
  water.origin.value.set(viewOrigin.x,viewOrigin.y);
  for(const k of ['waveScale','daylight','cloud','twilight'] as const)water[k].value=e[k];
  water.fogColor.value.copy(fog);
  water.fogDensity.value=sceneFog.density=underwater?(view==='replay'?Math.min(.006,.60/orbitAt().distance):.009):1.1/e.opticalRange;
  water.sunDir.value.set(e.sunDirection.x,e.sunDirection.y,e.sunDirection.z).normalize();
  this.renderer.setClearColor(fog);
  this.hemi.intensity=(view==='replay'&&underwater?Math.max(.52,ambient):ambient)+e.flash*(underwater?.2:2);
  this.sun.intensity=direct;
  this.sun.color.setHex(underwater?0x9ac9ff:0xffd6a0);
  this.hemi.color.setHex(underwater?0xa2c9f0:0xd4d9c8);
  this.sun.position.set(e.sunDirection.x*5000,e.sunDirection.y*5000,e.sunDirection.z*5000);
  water.moonDir.value.set(e.moonDirection.x,e.moonDirection.y,e.moonDirection.z).normalize();
  water.moonLight.value=e.moonLight;water.clearLight.value=e.clearLight;
  this.moon.position.copy(water.moonDir.value).multiplyScalar(5000);
  this.moon.intensity=e.moonLight*(underwater?.025:.28);
  this.particles.visible=underwater;this.light.visible=underwater;
  const liveShipIds=new Set(s.ships.map(v=>v.id));for(const [id,mesh] of this.ships)if(!liveShipIds.has(id)){this.scene.remove(mesh);mesh.traverse(node=>{const o=node as Disposable;o.geometry?.dispose();if(o.material)o.material.dispose();});this.ships.delete(id);}
  for(const ship of s.ships){
   const sub=ship.kind==='sub',sunk=ship.hull<=0,wreck=wreckVisible(ship,time);
   let mesh=this.ships.get(ship.id);
   if(mesh?.userData.wreck&&!wreck){this.scene.remove(mesh);mesh.traverse(node=>{const o=node as Disposable;o.geometry?.dispose();o.material?.dispose();});mesh=undefined;}
   if(!mesh){mesh=this.makeShip(ship);this.ships.set(ship.id,mesh);this.scene.add(mesh);}
   if(mesh.userData.parked){
    const launched=s.airSupport.status==='airborne'||s.airSupport.status==='spent';
    const vacant=launched&&s.airSupport.launchAt!==null?ship.fighterCount??0:0;
    mesh.userData.parked.children.forEach((plane: T.Object3D,i: number)=>plane.visible=!wreck&&i>=vacant);
   }
   if(wreck&&!mesh.userData.wreck)damageWreck(T,mesh,sub);
   const d=Math.hypot(viewOrigin.x-ship.x,viewOrigin.y-ship.y),drop=ship.sinkDepth||0;
   mesh.visible=(drone||orbiting||!sub)&&d<(underwater?350:e.opticalRange);
   if(mesh.userData.lights)mesh.userData.lights.visible=!sunk&&!underwater&&e.navigationLights&&ship.lights!==false&&!ship.blackout&&d<e.lightRange;
   if(!underwater&&!sunk&&!sub&&d<e.lightRange&&mesh.userData.body){mesh.visible=true;mesh.userData.body.visible=d<e.opticalRange;}
   else if(mesh.userData.body)mesh.userData.body.visible=true;
   const message=view==='replay'||!liveWorld?null:stationLamp(liveWorld);
   if(message&&ship.id===message.estimate.sender&&!sunk&&!underwater&&d<=lampRange(s)){
    let lamp=mesh.userData.signalLamp;
    if(!lamp){
     lamp=new T.Sprite(new T.SpriteMaterial({map:this.glowTexture(),color:0xfff1bd,fog:false,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
     lamp.position.set(...mesh.userData.signalAt);lamp.scale.setScalar(46);mesh.add(lamp);mesh.userData.signalLamp=lamp;
    }
    mesh.visible=true;lamp.visible=lampLit(s);
   }else if(mesh.userData.signalLamp)mesh.userData.signalLamp.visible=false;
   mesh.rotation.order='YXZ';mesh.rotation.y=-rad(ship.heading);
   const swellRoll=Math.sin(time*.8+ship.x)*.012*e.waveScale,swellPitch=Math.sin(time*.55+ship.y)*.008*e.waveScale;
   if(sub){
    mesh.position.set(ship.x,-ship.depth-drop,-ship.y);
    mesh.rotation.z=sunk?Math.min(1.38,.18+drop*.018):swellRoll+Math.min(.35,(ship.flood||0)*.012);
    mesh.rotation.x=sunk?.06:swellPitch;
   }else{
    if(!isSurfaceShip(ship.kind))throw unknownVessel(ship.kind);
    const {roll,pitch,wave}=founderingPose(ship.kind,drop);
    mesh.position.set(ship.x,wave*surfaceHeight(ship.x,ship.y,time,e)*.65-drop,-ship.y);
    mesh.rotation.z=roll+wave*swellRoll;mesh.rotation.x=pitch+wave*swellPitch;
   }
   if(mesh.userData.prop)mesh.userData.prop.rotation.z=time*ship.speed*.8;
   if(sub){
    const crush=ship.collapsedAt===undefined?0:Math.min(1,Math.max(0,(time-ship.collapsedAt)*5));
    mesh.scale.set(1-.48*crush,1-.67*crush,1-.12*crush);
    this.updateTubeDoors(mesh,s.projectiles,ship.id);
   }
  }
  const screw=this.own.userData.prop;
  const rpm=s.propRpm??0;
  screw.rotation.z=renderedScrewAngle(screw.rotation.z,rpm,motionDt);
  const drops=this.sternSpray.update(s,time,hull,rpm,e);
  this.spray.visible=drops>0&&!underwater;
  this.spray.geometry.setDrawRange(0,drops);
  if(this.spray.visible){
   for(const attribute of Object.values(this.spray.geometry.attributes))attribute.needsUpdate=true;
   this.spray.material.uniforms.brightness.value=.2+.8*e.daylight+e.flash;
  }
  this.own.userData.foreplanes.rotation.x=-s.planes;this.own.userData.aftplanes.rotation.x=s.planes;this.own.userData.rudder.rotation.y=s.rudder*.5;
  applyScopePose(this.own.userData.mast,s);
  this.own.userData.gun.visible=!gun;this.own.userData.gun.rotation.y=-rad(s.gun.angle);this.own.userData.gunElevation.rotation.x=rad(s.gun.elevation);
  this.updateTubeDoors(this.own,s.projectiles,null);
  this.own.userData.rescueHatch.rotation.z=s.mission==='undersea-rescue'&&s.operation?.active?1.1:0;
  const cavitation=s.cavitation??0;
  this.bubbles.visible=cavitation>.01;this.bubbleUniforms.strength.value=cavitation;
  this.bubbleUniforms.clock.value=time;this.bubbleUniforms.trailLength.value=Math.abs(s.speed)*1.4;
  this.life.update(s,e);this.updateFloodBubbles(s,time,e);this.combat.update(s,e,orbiting,time);
  const cable=tetherPoints(s,time,48,hull);this.cable.visible=!!cable.length;if(cable.length){const p=this.cable.geometry.attributes.position;cable.forEach((v,i)=>p.setXYZ(i,v.x,-v.depth,-v.y));p.needsUpdate=true;this.cable.geometry.setDrawRange(0,cable.length);this.cable.geometry.computeBoundingSphere();}
  this.rov.visible=this.cable.visible&&!drone;
  if(this.rov.visible){
   const d=s.drone;
   this.rov.position.set(d.x,-d.depth,-d.y);
   this.rov.rotation.set(droneCameraPitch(d.verticalSpeed,d.nosePitch),-rad(d.heading),0,'YXZ');
  }

  this.driftingBubbles.visible=underwater;
  if(underwater){
   const positions=this.driftingBubbles.geometry.attributes.position;
   const origin=[this.camera.position.x,this.camera.position.y,this.camera.position.z].map(value=>Math.floor(value/80)*80);
   let count=0;
   for(let i=0;i<72;i++){
    const seed=s.patrol.seed+i,cycle=hash01(seed,732)*28,age=(time+cycle)%28;
    if(age>18)continue;
    const x=origin[0]+(hash01(seed,733)-.25)*160+Math.sin(time*.8+i)*.7;
    const y=origin[1]+(hash01(seed,734)-.25)*95+age*.45;
    const z=origin[2]+(hash01(seed,735)-.25)*160+Math.cos(time*.75+i)*.7;
    if(y<surfaceHeight(x,-z,time,e)&&y>-bottom(x,-z,s.environment.chartSeed))positions.setXYZ(count++,x,y,z);
   }
   positions.needsUpdate=true;this.driftingBubbles.geometry.setDrawRange(0,count);
  }
  this.camera.updateProjectionMatrix();const blastFlash=this.atmosphere.update(s,e,this.camera,underwater,frameSeconds);this.waterUniforms.flash.value=Math.max(blastFlash*.45,e.flash*(underwater?.05:.35));this.renderer.render(this.scene,this.camera);
  const signal=(view==='scope'||view==='tower')&&!underwater&&liveWorld?stationLamp(liveWorld):null;
  if(signal){
   const id=signal.estimate.sender,mesh=this.ships.get(id),lamp=mesh?.userData.signalLamp;
   if(mesh?.visible&&lamp){
    const position=lamp.getWorldPosition(this.lampPosition),p=this.lampScreen.copy(position).project(this.camera);
    if(p.z>=-1&&p.z<=1&&Math.abs(p.x)<1&&Math.abs(p.y)<1){
     const direction=position.sub(this.camera.position);
     this.lampRay.far=direction.length();this.lampRay.set(this.camera.position,direction.normalize());
     const blocked=(tower&&((this.own.userData.mast.visible&&this.lampRay.intersectObject(this.own.userData.mast).length>0)||
      this.lampRay.intersectObject(this.own.userData.fixedMasts).length>0))||
      [...this.ships.values()].some(other=>other!==mesh&&other.visible&&other.userData.body?.visible&&this.lampRay.intersectObject(other.userData.body).length>0);
     if(!blocked)this.lampSource=id;
    }
   }
  }
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));this.boltVisible=[...this.atmosphere.strikes.values()].some(group=>group.visible&&(group.children[1] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material.opacity>.2&&frustum.intersectsObject(group.children[1]));
 }
}
