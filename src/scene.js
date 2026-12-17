import {applyScopePose} from './periscope.js';
import {lampLit,lampRange,stationLamp} from './worker-readings.js';
import {surfaceShip,isShipClass} from './surface-ship.js';
import {batchFittings} from './model-parts.js';
import {makeCarrier} from './carrier-model.js';
import {damageWreck} from './wrecks.js';
import * as T from './vendor/three.module.js';
import {rad} from './mechanics.js';
import {chartFor} from './coast.js';
import {feedActive,droneCameraPitch} from './controls.js';
import {environmentAt,wavePhaseAt,surfaceHeight,boatSurfacePose} from './environment.js';
import {uploadPrefix} from './geometry-upload.js';
import {WakeField,WAKE_GLSL} from './wake-field.js';
import {SEA_SAMPLE_GLSL} from './sea-shading.js';
import {waterVertex,waterFragment} from './water-shader.js';
import {createSpindrift} from './spindrift.js';
import {NavigationScene} from './navigation-scene.js';
import {FloodBubbles} from './flood-bubbles.js';
import {SternSpray} from './stern-spray.js';
import {Atmosphere} from './atmosphere.js';
import {Seabirds} from './seabirds.js';
import {UnderseaLife} from './undersea.js';
import {FLOOR_WIDTH,FLOOR_SEGMENTS} from './seafloor.js';
import {createSubmarine,renderedScrewAngle} from './submarine-model.js';
import {SUB_DESIGN as D} from './page-catalog.js';
import {CombatScene} from './combat-scene.js';
import {tetherPoints} from './tether.js';
import {makeRov} from './rov-model.js';
import {renderMath,sceneLighting,sceneVessels,paintTerrain,stretchWaterCoordinate,driftingBubbles} from './render-math-elm.js';

// The orbit camera: distance, pitch and yaw around a focus, which defaults to the sub.

const unknownVessel = kind => new Error('No model for vessel kind ' + kind);
/** @typedef {{distance:number,pitch:number,yaw:number,focus?:{x:number,y:number,depth:number}}} Orbit */
/** @typedef {{kind:string,side?:string,wreck?:boolean}} ShipSpec */
/** @typedef {object} World */
/** @typedef {import('./instant-replay.js').ReplayPicture} ReplayPicture */
/** @typedef {import('./environment.js').Environment} Environment */
/** @typedef {T.Object3D & {geometry?:T.BufferGeometry,material?:T.Material}} Disposable */
const terrain = (kind, values = {}) => renderMath({operation:'sceneTerrain',kind,...values});
const fittings = (kind, values) => renderMath({operation:'sceneFittings',kind,...values});
const seeds = terrain('seeds');
const ROV_LAMP_INTENSITY=1100;

function makeNoisemaker(){
 const marker=new T.Group();
 const body=new T.Mesh(new T.CylinderGeometry(.38,.38,1.65,12),new T.MeshStandardMaterial({color:0x53746e}));
 const collar=new T.CylinderGeometry(.41,.41,.13,12);
 const paint=new T.MeshStandardMaterial({color:0xeab356,emissive:0x422811,emissiveIntensity:.35});
 marker.add(body);
 for(const height of [-.62,.62]){
  const band=new T.Mesh(collar,paint);
  band.position.y=height;
  marker.add(band);
 }
 marker.rotation.z=.22;
 marker.visible=false;
 return marker;
}
export class OceanScene {
 /** @type {boolean|undefined} */
 boltVisible;
 /** @param {HTMLCanvasElement} canvas */
 constructor(canvas){
  this.THREE=T;this.canvas=canvas;this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1));this.renderer.setClearColor(0x687a78);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene=new T.Scene();this.scene.matrixAutoUpdate=false;this.scene.fog=new T.FogExp2(0x627475,.00015);this.camera=new T.PerspectiveCamera(38,1,.5,23000);
  this.hemi=new T.HemisphereLight(0xd4d9c8,0x18353e,2);this.scene.add(this.hemi);this.sun=new T.DirectionalLight(0xffd6a0,2.7);this.scene.add(this.sun);this.moon=new T.DirectionalLight(0xb8d3ff,.2);this.scene.add(this.moon);
  this.waterUniforms={time:{value:0},origin:{value:new T.Vector2()},sunDir:{value:new T.Vector3(-.5,.12,-1).normalize()},underwater:{value:0},underwaterSun:{value:0},moonLight:{value:0},clearLight:{value:1},moonDir:{value:new T.Vector3()},waveScale:{value:1},wavePhase:{value:0},waveSpeed:{value:1},wind:{value:0},daylight:{value:1},cloud:{value:0},twilight:{value:0},fogColor:{value:new T.Color()},fogDensity:{value:.0002},flash:{value:0}};
  const geo=new T.PlaneGeometry(30000,30000,320,320);
  const waterPositions=geo.attributes.position;
  const stride=geo.parameters.widthSegments+1;
  const axis=Array.from({length:stride},(_,i)=>stretchWaterCoordinate(waterPositions.getX(i)));
  for(let i=0;i<waterPositions.count;i++){
   waterPositions.setX(i,axis[i%stride]);
   waterPositions.setY(i,-axis[Math.floor(i/stride)]);
  }
  this.water=new T.Mesh(geo,new T.ShaderMaterial({uniforms:this.waterUniforms,vertexShader:waterVertex,fragmentShader:waterFragment,side:T.DoubleSide}));
  this.water.rotation.x=-Math.PI/2;
  this.scene.add(this.water);
  this.spindrift=createSpindrift(T,this.waterUniforms);
  this.scene.add(this.spindrift.points);
  this.wakeField=new WakeField();
  this.atmosphere=new Atmosphere(this.scene,this.glowTexture());
  canvas.addEventListener('webglcontextrestored',()=>this.atmosphere.clouds.invalidate());
  this.seabirds=new Seabirds(T,this.scene);
  this.navigation=new NavigationScene(T,this.scene,this.glowTexture());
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
  // Reference live transforms and sky uniforms separately from the photo snapshot.
  this.water.material.uniforms={...this.waterUniforms,...this.wakeField.uniforms,...this.atmosphere.wake.waterUniforms,
   boat:{value:this.own.matrixWorld},hullEta:{value:0},...this.atmosphere.clouds.uniforms,mist:this.atmosphere.uniforms.mist};
  this.rov=makeRov(T);this.rov.visible=false;this.scene.add(this.rov);
  this.noisemaker=makeNoisemaker();this.scene.add(this.noisemaker);
  this.caustics={causticTime:{value:0},causticStrength:{value:0},causticBlur:{value:0},causticHullY:{value:0}};
  this.own.traverse(part=>{
   const material=(part).material;
   if(!material?.isMeshStandardMaterial)return;
   material.onBeforeCompile=shader=>{
    const {wavePhase,waveScale,underwater}=this.waterUniforms;
    Object.assign(shader.uniforms,this.caustics,this.wakeField.uniforms,{wavePhase,waveScale,underwater});
    shader.vertexShader='varying vec3 causticPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
     '#include <worldpos_vertex>\ncausticPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader=`uniform float wavePhase,waveScale,underwater;
    ${SEA_SAMPLE_GLSL}
    ${WAKE_GLSL}
    `+'varying vec3 causticPoint;\nuniform float causticTime;\nuniform float causticStrength;\nuniform float causticBlur;\nuniform float causticHullY;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
     `#include <emissivemap_fragment>
     // The surface is opaque. Only an underwater eye sees submerged plating.
     if (underwater > 0.5 && causticStrength > 0.0 && causticPoint.y > causticHullY) {
         vec2 location = vec2(causticPoint.x, -causticPoint.z);
         float immersion = seaSample(location).x + wakeSample(location).x - causticPoint.y;
         float skyFacing = smoothstep(0.22, 1.0, inverseTransformDirection(nonPerturbedNormal, viewMatrix).y);
         vec2 ray = causticPoint.xz * 0.66;
         ray += vec2(sin(ray.y * 0.7 + causticTime), sin(ray.x * 0.85 - causticTime)) * 0.55;
         float ridges = abs(sin(ray.x + causticTime * 0.43) + sin(ray.y - causticTime * 0.27));
         float pattern = 1.0 - smoothstep(mix(0.015, 0.0, causticBlur), mix(0.27, 0.73, causticBlur), ridges);
         float wet = smoothstep(0.0, 0.2, immersion);
         totalEmissiveRadiance += vec3(0.09, 0.22, 0.24) * pattern * causticStrength * skyFacing * wet;
     }`);
   };
  });
  this.life=new UnderseaLife(this.scene,()=>this.makeSub(),ship=>this.makeShip(ship));
  this.combat=new CombatScene(this.scene,this.glowTexture());const cableGeo=new T.BufferGeometry();cableGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(48*3),3));this.cable=new T.Line(cableGeo,new T.LineBasicMaterial({color:0x879183,transparent:true,opacity:.8}));this.scene.add(this.cable);
  const bubbles=new T.BufferGeometry();
  bubbles.setAttribute('position',new T.Float32BufferAttribute(seeds.cavitation,3));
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
  const particles=new T.BufferGeometry();
  particles.setAttribute('position',new T.Float32BufferAttribute(seeds.dust,3));
  this.particles=new T.Points(particles,new T.PointsMaterial({size:.4,color:0x9fc6b2,transparent:true,opacity:.35}));
  this.scene.add(this.particles);
  const drifting=new T.BufferGeometry();
  drifting.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(seeds.driftCount*3),3));
  this.driftingBubbles=new T.Points(drifting,new T.PointsMaterial({map:this.glowTexture(),size:.55,color:0xc2eaf4,transparent:true,opacity:.55,depthWrite:false}));
  this.driftingBubbles.frustumCulled=false;this.scene.add(this.driftingBubbles);
 }
 glowTexture(){if(this.glow)return this.glow;const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const c=canvas.getContext('2d');if(!c)throw new Error('Glow canvas is unavailable');const gradient=c.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.12,'#ffffffe0');gradient.addColorStop(.4,'#ffffff44');gradient.addColorStop(1,'#ffffff00');c.fillStyle=gradient;c.fillRect(0,0,32,32);this.glow=new T.CanvasTexture(canvas);return this.glow;}
 /** @param {T.Object3D} model @param {World['projectiles']} shots @param {string|null} launcher */
 updateTubeDoors(model,shots,launcher){
  const doors=fittings('doors',{launcher,shots});
  for(const [i,tube] of model.userData.tubes.entries())tube.rotation.y=doors[i];
 }
 /** @param {ShipSpec} ship @returns {T.Object3D} */
 makeShip(ship){
  if(ship.kind==='carrier')return makeCarrier(T);
  if(ship.kind==='sub')return this.makeSub();
  if(!isShipClass(ship.kind))throw unknownVessel(ship.kind);
  const root=surfaceShip(T,ship.kind),{body:g,lights,flagAt,signalAt,bridgeAt}=root.userData;
  if(ship.side){
   const plan=fittings('pennant',{side:ship.side}),pennant=new T.BufferGeometry();
   pennant.setAttribute('position',new T.Float32BufferAttribute(plan.positions,3));
   pennant.computeVertexNormals();
   const flag=new T.Mesh(pennant,new T.MeshStandardMaterial({color:plan.color,side:T.DoubleSide}));
   flag.position.set(...flagAt);
   g.add(flag);
  }
  const navigation=root.userData.navigation??fittings('shipLights',{bridge:bridgeAt,signal:signalAt});
  for(const lamp of navigation){
   const sprite=new T.Sprite(new T.SpriteMaterial({map:this.glowTexture(),color:lamp.color,transparent:true,depthWrite:false,fog:false,toneMapped:false,blending:T.AdditiveBlending}));
   sprite.position.set(...lamp.position);
   sprite.scale.set(lamp.size,lamp.size,1);
   sprite.userData.sector=lamp.sector;
   lights.add(sprite);
  }
  if(ship.wreck){damageWreck(T,root,false);lights.visible=false;}
  return root;
 }
 /** @param {World|ReplayPicture} s @param {number} time @param {Environment} env */
 updateFloodBubbles(s,time,env){
  let stream=this.floodStreams.get(s);
  if(!stream){stream=new FloodBubbles();this.floodStreams.set(s,stream);}
  const geo=this.leakMist.geometry;
  if(this.currentFloodStream!==stream){
   if(this.currentFloodStream)geo.dispose();
   geo.setAttribute('position',new T.BufferAttribute(stream.positions,3).setUsage(T.DynamicDrawUsage));
   geo.setAttribute('width',new T.BufferAttribute(stream.sizes,1).setUsage(T.DynamicDrawUsage));
   this.currentFloodStream=stream;
  }
  const leaks=[];
  const addLeak=(id,mesh,rate)=>{
   if(!mesh||!(rate>0)||mesh.position.distanceToSquared(this.camera.position)>450**2)return;
   // The breach is on the outer plating, below the surfaced waterline.
   const local=fittings('breach',{units:id.length});
   const p=mesh.localToWorld(this.leakAnchor.set(...local));
   leaks.push({id,rate,x:p.x,y:p.y,z:p.z});
  };
  if(!s.imploded)addLeak('player',this.own,s.flood);
  for(const v of s.ships)if(v.kind==='sub'&&!v.settled&&!v.collapsed)
   addLeak(v.id,this.ships.get(v.id),v.flood||(v.sunkAt!==undefined?3:0));
  const count=stream.update(time,leaks,(x,z)=>surfaceHeight(x,-z,time,env));
  geo.setDrawRange(0,count);this.leakMist.visible=count>0;
  if(count){uploadPrefix(geo.attributes.position,count);uploadPrefix(geo.attributes.width,count);}
 }
 /** @param {number} x @param {number} y @param {number|undefined} seed */
 updateTerrain(x,y,seed){
  const {east,north}=terrain('tile',{x,y});
  if(this.terrainSeed===seed&&this.terrainEast===east&&this.terrainNorth===north)return;
  this.terrainSeed=seed;this.terrainEast=east;this.terrainNorth=north;
  const g=this.terrain.geometry,p=g.attributes.position,colors=g.attributes.color,color=new T.Color();
  paintTerrain(chartFor(seed),east,north,p,(index,height,base,shade)=>{
   p.setZ(index,height);
   color.setHex(base).multiplyScalar(shade);
   colors.setXYZ(index,color.r,color.g,color.b);
  });
  p.needsUpdate=true;colors.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  this.terrain.position.set(east,0,-north);
 }
 makeSub(){return createSubmarine(T);}
 /** @param {number} w @param {number} h */
 resize(w,h){if(this.canvas.width!==Math.floor(w*this.renderer.getPixelRatio())||this.canvas.height!==Math.floor(h*this.renderer.getPixelRatio())){this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}}
 clear(){this.renderer.setClearColor(0x0a171b);this.renderer.clear();}

 /** @param {World|ReplayPicture} s @param {string} view @param {number} zoom @param {number} time @param {Orbit|null|undefined} orbit @param {number} frameSeconds */
 render(s,view,zoom,time,orbit,frameSeconds=time){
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
  const mount=renderMath({operation:'sceneCamera',view,zoom,state:s,hull,aspect:this.camera.aspect,orbit,seed:s.environment.chartSeed});
  this.own.visible=drone||tower||gun||orbiting;
  this.own.position.set(s.x,hullY,-s.y);
  this.own.rotation.set(hull.pitch,-rad(s.heading),hull.roll,'YXZ');
  this.camera.position.set(...mount.position);
  if(mount.local)this.own.localToWorld(this.camera.position);
  if(mount.look)this.camera.lookAt(...mount.look);
  else{
   this.camera.rotation.set(...mount.rotation,'YXZ');
   if(!drone)this.camera.quaternion.premultiply(this.own.quaternion);
  }
  this.camera.fov=mount.fov;
  this.light.distance=mount.lightRange;
  this.light.intensity=mount.light;
  if(mount.lightTarget){
   this.light.position.copy(this.camera.position);
   this.light.target.position.set(...mount.lightTarget);
   this.particles.position.copy(this.camera.position);
  }
  this.wakeField.update(s.wake,time);
  const localSea=s.wake?.length?{...e,wake:s.wake}:e;
  const lighting=sceneLighting({view,camera:this.camera.position,depth:s.depth,sea:localSea,time,distance:orbit?.distance});
  const {underwater}=lighting;
  this.navigation.update(this.camera.position,time,localSea,underwater);
  this.seabirds.update(s,e,time,underwater,view==='replay');
  this.listener={view,depth:lighting.depth};
  const sceneFog=this.scene.fog,fog=sceneFog.color,paint=lighting.fog;
  fog.setHex(paint.base);
  if(underwater){
   fog.r+=paint.add[0];fog.g+=paint.add[1];fog.b+=paint.add[2];
  }else{
   fog.lerp(new T.Color(paint.tint),paint.tintWeight);
   if(paint.mistWeight>0)fog.lerp(new T.Color(0xa4afac),paint.mistWeight);
  }
  this.caustics.causticTime.value=lighting.causticTime;
  this.caustics.causticStrength.value=lighting.causticStrength;
  this.caustics.causticBlur.value=lighting.causticBlur;
  this.caustics.causticHullY.value=hullY;
  this.water.position.set(viewOrigin.x,0,-viewOrigin.y);
  const water=this.waterUniforms;
  water.time.value=time;water.wavePhase.value=wavePhaseAt(time,e);
  water.underwater.value=underwater?1:0;
  this.water.material.uniforms.hullEta.value=orbiting&&!underwater?1/1.333:0;
  water.underwaterSun.value=lighting.beam;
  water.origin.value.set(viewOrigin.x,viewOrigin.y);
  for(const k of ['waveScale','waveSpeed','wind','daylight','cloud','twilight'])water[k].value=e[k];
  this.spindrift.update(this.camera.position,underwater);
  water.fogColor.value.copy(fog);
  water.fogDensity.value=sceneFog.density=paint.density;
  water.sunDir.value.set(e.sunDirection.x,e.sunDirection.y,e.sunDirection.z).normalize();
  this.renderer.setClearColor(fog);
  this.hemi.intensity=lighting.ambient;
  this.sun.intensity=lighting.sun;
  this.sun.color.setHex(lighting.sunColor);
  this.hemi.color.setHex(lighting.ambientColor);
  const skyLight=(light,direction)=>light.position.set(direction.x*(underwater?1500:5000),
   (underwater?1:direction.y)*5000,direction.z*(underwater?1500:5000));
  skyLight(this.sun,e.sunDirection);
  water.moonDir.value.set(e.moonDirection.x,e.moonDirection.y,e.moonDirection.z).normalize();
  water.moonLight.value=e.moonLight;water.clearLight.value=e.clearLight;
  skyLight(this.moon,e.moonDirection);
  this.moon.intensity=lighting.moon;
  this.particles.visible=underwater;this.light.visible=underwater;
  const liveShipIds=new Set(s.ships.map(v=>v.id));for(const [id,mesh] of this.ships)if(!liveShipIds.has(id)){this.scene.remove(mesh);mesh.traverse(node=>{const o=node;o.geometry?.dispose();if(o.material)o.material.dispose();});this.ships.delete(id);}
  const message=liveWorld&&s.ships.length?stationLamp(liveWorld):null;
  const plans=sceneVessels({
   time,origin:viewOrigin,underwater,seeSubs:drone||orbiting,sea:localSea,ships:s.ships,support:s.airSupport,
   sender:message?.estimate.sender??null,lampRange:message?lampRange(s):0,
  });
  for(const [index,ship] of s.ships.entries()){
   const plan=plans[index];
   let mesh=this.ships.get(ship.id);
   // Surface fittings are baked in their intact or damaged poses. On a
   // transition in either direction start with the original authored parts.
   if(mesh && (mesh.userData.wreck ? !plan.wreck : plan.wreck&&!plan.sub)){
    this.scene.remove(mesh);
    mesh.traverse(node=>{node.geometry?.dispose();node.material?.dispose();});
    mesh=undefined;
   }
   if(!mesh){
    mesh=this.makeShip(ship);
    if(mesh.userData.body){
     if(plan.wreck&&!mesh.userData.wreck)damageWreck(T,mesh,false);
     batchFittings(T,mesh);
    }
    this.ships.set(ship.id,mesh);this.scene.add(mesh);
   }
   if(mesh.userData.parked){
    mesh.userData.parked.children.forEach((plane,i)=>{plane.visible=!plan.wreck&&i>=plan.vacant;});
   }
   if(plan.sub&&plan.wreck&&!mesh.userData.wreck)damageWreck(T,mesh,true);
   const {body,lights}=mesh.userData;
   mesh.visible=plan.normalVisible||!!(body&&plan.revealLights)||plan.signal;
   if(lights){
    lights.visible=plan.navigation;
    if(plan.lightSectors)for(const lamp of lights.children)lamp.visible=plan.lightSectors.includes(lamp.userData.sector);
   }
   if(body)body.visible=plan.showBody;
   if(plan.signal){
    let lamp=mesh.userData.signalLamp;
    if(!lamp){
     lamp=new T.Sprite(new T.SpriteMaterial({map:this.glowTexture(),color:0xfff1bd,fog:false,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
     lamp.position.set(...mesh.userData.signalAt);
     lamp.scale.setScalar(46);
     mesh.add(lamp);
     mesh.userData.signalLamp=lamp;
    }
    lamp.visible=lampLit(s);
   }else if(mesh.userData.signalLamp)mesh.userData.signalLamp.visible=false;
   mesh.position.set(...plan.position);
   mesh.rotation.set(...plan.rotation,'YXZ');
   if(mesh.userData.sails)mesh.userData.sails.rotation.y=ship.sailing?.sheet??0;
   if(mesh.userData.prop)mesh.userData.prop.rotation.z=plan.screw;
   if(plan.scale){
    mesh.scale.set(...plan.scale);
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
   for(const attribute of Object.values(this.spray.geometry.attributes))uploadPrefix(attribute,drops);
   this.spray.material.uniforms.brightness.value=lighting.sprayBrightness;
  }
  const parts=fittings('hull',{state:s}),own=this.own.userData;
  own.foreplanes.rotation.x=-parts.planes;
  own.aftplanes.rotation.x=parts.planes;
  own.rudder.rotation.y=parts.rudder;
  applyScopePose(own.mast,s);
  own.gun.visible=!gun;
  own.gun.rotation.y=parts.yaw;
  own.gunElevation.rotation.x=parts.elevation;
  this.updateTubeDoors(this.own,s.projectiles,null);
  own.rescueHatch.rotation.z=parts.hatch;
  this.bubbles.visible=parts.bubbling;
  this.bubbleUniforms.strength.value=parts.cavitation;
  this.bubbleUniforms.clock.value=time;
  this.bubbleUniforms.trailLength.value=parts.trailLength;
  this.life.update(s,e);this.updateFloodBubbles(s,time,e);this.combat.update(s,e,orbiting,time);
  const cable=tetherPoints(s,time,48,hull);this.cable.visible=!!cable.length;if(cable.length){const p=this.cable.geometry.attributes.position;cable.forEach((v,i)=>p.setXYZ(i,v.x,-v.depth,-v.y));p.needsUpdate=true;this.cable.geometry.setDrawRange(0,cable.length);this.cable.geometry.computeBoundingSphere();}
  this.rov.visible=this.cable.visible&&!drone;
  const device=liveWorld?.noisemaker;
  this.noisemaker.visible=!!device&&(orbiting||drone);
  if(this.noisemaker.visible)this.noisemaker.position.set(device.x,-device.depth,-device.y);
  if(this.rov.visible){
   const d=s.drone;
   this.rov.position.set(d.x,-d.depth,-d.y);
   this.rov.rotation.set(droneCameraPitch(d.verticalSpeed,d.nosePitch),-rad(d.heading),0,'YXZ');
  }

  this.driftingBubbles.visible=underwater;
  if(underwater){
   const positions=this.driftingBubbles.geometry.attributes.position;
   const count=driftingBubbles(chartFor(s.environment.chartSeed),
    {seed:s.patrol.seed,time,camera:this.camera.position,sea:e},positions);
   // A partial overwrite of this tiny buffer forces extra render passes
   // on ANGLE Vulkan. A full replacement lets the driver rename it.
   positions.needsUpdate=true;
   this.driftingBubbles.geometry.setDrawRange(0,count);
  }
  this.camera.updateProjectionMatrix();
  const blast=this.atmosphere.update(s,e,this.camera,underwater,frameSeconds);
  this.waterUniforms.flash.value=fittings('waterFlash',{underwater,blast,flash:e.flash});
  if(!underwater)this.atmosphere.clouds.update(this.renderer,this.camera,this.atmosphere.uniforms,time,water.wavePhase.value,s.environment.seed,e.wind);
  this.atmosphere.wake.drawMask(this.renderer,this.camera);
  this.renderer.render(this.scene,this.camera);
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
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));this.boltVisible=[...this.atmosphere.strikes.values()].some(group=>group.visible&&(group.children[1]).material.opacity>.2&&frustum.intersectsObject(group.children[1]));
 }
}
