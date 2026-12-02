import {applyScopePose} from './periscope.js';
import {lensFilter} from './instrument-damage.js';
import {WEATHER, isWeather, surfaceHeight} from './environment.js';
import {exposePhoto, flipPhotoRows, renderMath} from './render-math-elm.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
/** @typedef {import('./vendor/three.module.js').Object3D} RenderObject */
/** @typedef {Readonly<import('./worker-readings.ts').WorkerReadings['equipment']['optics']['scope']>} LensCondition */
/** @typedef {{renderer: import('./vendor/three.module.js').WebGLRenderer, canvas?: HTMLCanvasElement}} OpticsRig */
/** @typedef {OpticsRig & {THREE: Three, makeSub: () => import('./vendor/three.module.js').Group}} PortraitRig */
/** @typedef {{id:string,x:number,y:number,heading:number,speed:number,hull:number,kind:string}} PlannedShip */
/** @typedef {OpticsRig & {THREE?:Three,scene:import('./vendor/three.module.js').Scene,water:import('./vendor/three.module.js').Mesh,
 *   terrain?:RenderObject,waterUniforms:Record<string,import('./vendor/three.module.js').IUniform>,hemi?:import('./vendor/three.module.js').HemisphereLight,
 *   sun?:import('./vendor/three.module.js').DirectionalLight,moon?:import('./vendor/three.module.js').DirectionalLight,
 *   glowTexture:()=>import('./vendor/three.module.js').Texture,makeShip:(ship:PlannedShip)=>RenderObject,
 *   updateTerrain?:(x:number,y:number,seed?:number)=>void}} SatelliteRig */
/** @typedef {{width:number,height:number,area:{x:number,y:number,size:number},capturedAt:number,night:boolean,ships:PlannedShip[],
 *   coverage:number,quality:number,weather:{id?:string,daylight?:number,hour?:number},id:string}} SatellitePlan */
/** @typedef {{depth:number,pitch:number,planes:number,gun:{angle:number}} & Parameters<typeof applyScopePose>[1]} PortraitPatrol */

const photo = input => renderMath({operation: 'photoCapture', ...input});
const {maximumCharacters, sizes, qualities} = photo({kind: 'sizeConfig'});

/** @param {number | undefined} width @param {number | undefined} height @param {number} [limit] @returns {{width:number,height:number} | null} */
export function captureSize(width, height, limit = sizes[0]) {
  return photo({kind: 'size', width, height, limit});
}

/** @param {Uint8Array | Uint8ClampedArray} bytes @param {number} width @param {number} height */
export function flipRgbaRows(bytes, width, height) {
  return flipPhotoRows(bytes, width, height);
}

/** @param {any} packet @returns {SatellitePlan} */
export function planSatelliteCapture(packet) {
  const plan = photo({kind: 'satellite', packet: {
    area: packet?.area,
    capturedAt: packet?.capturedAt,
    night: !!packet?.night,
    sceneShips: packet?.sceneShips,
    coverage: +(packet?.coverage ?? 1),
    quality: +(packet?.quality ?? 1),
    weather: {...packet?.weather},
    id: String(packet?.photoId || packet?.id || 'satellite'),
  }});
  if (!plan) throw new RangeError('Invalid frozen reconnaissance photograph');
  // A packet with no kind still carries an undefined kind at the host boundary.
  for (const ship of plan.ships) if (!Object.hasOwn(ship, 'kind')) ship.kind = undefined;
  return plan;
}

/** @param {SatellitePlan} plan @param {Three} T */
export function satelliteCamera(plan, T) {
  const frame = photo({kind: 'camera', area: plan.area});
  const camera = new T.OrthographicCamera(...frame.limits);
  camera.position.set(...frame.location);
  camera.up.set(0, 0, -1);
  camera.lookAt(...frame.target);
  camera.updateProjectionMatrix();
  return camera;
}

function available(o) {return !!o?.renderer&&!!o.renderer.getContext()&&!o.renderer.getContext().isContextLost();}
function canvas2d(width, height) {const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw new Error('Photographic canvas is unavailable');return{canvas,context};}
function encode(canvas) {
 let current=canvas;
 for(const side of sizes){
  if(Math.max(current.width,current.height)>side){const size=captureSize(current.width,current.height,side);if(!size)return null;const next=canvas2d(size.width,size.height);next.context.drawImage(current,0,0,size.width,size.height);current=next.canvas;}
  for(const quality of qualities){const image=current.toDataURL('image/jpeg',quality);if(/^data:image\/jpeg;base64,/.test(image)&&image.length<maximumCharacters)return image;}
 }
 return null;
}
function finish(canvas, context, {seed = 1972, grayscale = .32, stamp = ''} = {}) {
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  exposePhoto(pixels.data, seed, grayscale);
  context.putImageData(pixels, 0, 0);
  const stage = photo({kind: 'stage', width: canvas.width, height: canvas.height, stamp});
  context.strokeStyle = 'rgba(12,15,13,.72)';
  context.lineWidth = 2;
  context.strokeRect(...stage.frame);
  if (stage.label) {
    context.font = '10px ui-monospace,monospace';
    context.fillStyle = 'rgba(12,15,13,.76)';
    context.fillRect(...stage.label.background);
    context.fillStyle = '#deded2';
    context.fillText(stamp, ...stage.label.position);
  }
  return encode(canvas);
}

/** @param {OpticsRig | null | undefined} o @param {LensCondition} quality */
export function captureOptics(o, quality = {condition: 100, online: true}) {
 if(!quality.online)return null;
 const health=quality.condition;
 if(!available(o))return null;const source=o.canvas||o.renderer.domElement,size=captureSize(source?.width,source?.height);if(!size)return null;
 const {canvas,context}=canvas2d(size.width,size.height);
 // Asked without narrowing, which would type the old-canvas branch as impossible.
 const filters=Reflect.has(context,'filter');
 if(health<100&&!filters){
  // Older WebKit canvases lack filter. Re-enlarge a reduced exposure to
  // retain the soft detail of the live lens in the archived photograph.
  const fallback=photo({kind: 'fallbackLens', health, width: size.width, height: size.height});
  const reduced=canvas2d(fallback.width,fallback.height);
  reduced.context.drawImage(source,0,0,reduced.canvas.width,reduced.canvas.height);
  context.drawImage(reduced.canvas,0,0,size.width,size.height);
 }else{
  context.filter=lensFilter(health)||'none';
  context.drawImage(source,0,0,size.width,size.height);
  context.filter='none';
 }
 return finish(canvas,context,{seed:source.width*31+source.height});
}
function photoEnvironment(plan) {
  const weather = plan.weather;
  const preset = isWeather(weather.id) ? WEATHER[weather.id] : WEATHER.clear;
  const light = photo({kind: 'lighting', night: plan.night, daylight: weather.daylight, hour: weather.hour});
  return {...preset, ...weather, ...light};
}
function disposeGroup(group){
 const geometries=new Set(),materials=new Set();group.traverse(node=>{const o=node;if(o.geometry&&!o.isSprite)geometries.add(o.geometry);if(o.material)for(const material of Array.isArray(o.material)?o.material:[o.material])materials.add(material);});
 for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();group.removeFromParent();
}

// Frame just this boat with an independent orbit camera. A save from sonar or
// a dark station still has a recognizable portrait and reveals no contacts.
/** @param {PortraitRig | null | undefined} o @param {PortraitPatrol} s */
export function captureSlotPortrait(o, s) {
 if(!o||!available(o))return '';
 const T=o.THREE,r=o.renderer,width=240,height=104;
 const world=new T.Scene(),boat=o.makeSub(),camera=new T.PerspectiveCamera(32,width/height,.1,200);
 const target=new T.WebGLRenderTarget(width,height);
 target.texture.colorSpace=T.SRGBColorSpace;
 const previous=r.getRenderTarget(),viewport=r.getViewport(new T.Vector4()),scissor=r.getScissor(new T.Vector4()),scissorTest=r.getScissorTest();
 const clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
 try{
  world.background=new T.Color(s.depth<5?0x375d68:0x183c4b);
  boat.rotation.x=s.pitch;
  applyScopePose(boat.userData.mast,s);
  boat.userData.gun.rotation.y=-s.gun.angle*Math.PI/180;
  boat.userData.foreplanes.rotation.x=-s.planes;boat.userData.aftplanes.rotation.x=s.planes;
  const sun=new T.DirectionalLight(0xffe8bf,3.2);sun.position.set(28,50,-36);
  world.add(boat,new T.HemisphereLight(0xd4ebf0,0x497180,2.6),sun);
  camera.position.set(56,19,-14);camera.lookAt(0,2,0);
  r.setRenderTarget(target);r.setScissorTest(false);r.setViewport(0,0,width,height);r.render(world,camera);
  const bytes=new Uint8Array(width*height*4);r.readRenderTargetPixels(target,0,0,width,height,bytes);
  const {canvas,context}=canvas2d(width,height),image=context.createImageData(width,height);
  image.data.set(flipRgbaRows(bytes,width,height));context.putImageData(image,0,0);
  return canvas.toDataURL('image/jpeg',.8);
 }finally{
  r.setRenderTarget(previous);r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(scissorTest);
  r.setClearColor(clear,alpha);target.dispose();disposeGroup(boat);
 }
}
function clouds(canvas, context, plan) {
  const layout = photo({kind: 'clouds', frame: {...plan, width: canvas.width, height: canvas.height}});
  if (!layout) return;
  const layer = canvas2d(canvas.width, canvas.height), c = layer.context;
  // Only the contacts included in the frozen plan have cloud apertures.
  c.fillStyle = 'rgba(194,197,190,' + layout.haze + ')';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (const {x, y, radius} of layout.clouds) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(209,211,204,' + layout.opacity + ')');
    gradient.addColorStop(1, 'rgba(209,211,204,0)');
    c.fillStyle = gradient;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  c.globalCompositeOperation = 'destination-out';
  for (const {x, y, radius} of layout.apertures) {
    const gradient = c.createRadialGradient(x, y, 3, x, y, radius);
    gradient.addColorStop(0, 'rgba(0,0,0,.9)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gradient;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  c.globalCompositeOperation = 'source-over';
  context.drawImage(layer.canvas, 0, 0);
}

/** @param {SatelliteRig | null | undefined} o @param {{environment?: {chartSeed?: number}}} s @param {unknown} packet */
export function captureSatellite(o, s, packet) {
 if(!o||!available(o))return null;
 const T=o.THREE;if(!T)throw new Error('Photographic renderer namespace is unavailable');
 const plan=planSatelliteCapture(packet),world=o.scene,renderer=o.renderer,environment=photoEnvironment(plan),camera=satelliteCamera(plan,T),group=new T.Group();
 const visibility=new Map(world.children.map(child=>[child,child.visible])),fog=world.fog,background=world.background,position=o.water.position.clone(),liveWater=o.water.material;
 // The low-altitude wave mesh aliases badly over a 10 km orthographic frame.
 // Individual waves are below the plate's resolution; use their mean sea tone.
 const photoWater=new T.MeshBasicMaterial({color:plan.night?0x070b0e:0x344047,side:T.DoubleSide});
 const uniforms=Object.fromEntries(Object.entries(o.waterUniforms).map(([key,u])=>[key,u.value?.clone?.()??u.value]));
 const lights=[o.hemi,o.sun,o.moon].filter(Boolean).map(light=>({light,intensity:light.intensity,position:light.position.clone()}));
 const previous={target:renderer.getRenderTarget(),clear:renderer.getClearColor(new T.Color()),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,viewport:renderer.getViewport(new T.Vector4()),scissor:renderer.getScissor(new T.Vector4()),scissorTest:renderer.getScissorTest()};
 const target=new T.WebGLRenderTarget(plan.width,plan.height,{format:T.RGBAFormat,type:T.UnsignedByteType,depthBuffer:true,stencilBuffer:false});target.texture.colorSpace=T.SRGBColorSpace;
 try{
  o.updateTerrain?.(plan.area.x,plan.area.y,s.environment?.chartSeed);
  o.water.material=photoWater;
  const keep=new Set([o.water,o.terrain,o.hemi,o.sun,o.moon]);for(const child of world.children)child.visible=keep.has(child);world.fog=null;world.background=null;world.add(group);
  o.water.position.set(plan.area.x,0,-plan.area.y);
  const setUniform=(key,value)=>{const u=o.waterUniforms[key];if(!u)return;if(u.value?.set&&Array.isArray(value))u.value.set(...value);else u.value=value;};
  setUniform('origin',[plan.area.x,plan.area.y]);setUniform('time',plan.capturedAt);setUniform('underwater',0);setUniform('flash',0);setUniform('fogDensity',0);
  for(const key of ['daylight','cloud','twilight','waveScale'])setUniform(key,environment[key]);setUniform('sunDir',[environment.sunDirection.x,environment.sunDirection.y,environment.sunDirection.z]);
  if(o.hemi)o.hemi.intensity=.18+1.8*environment.daylight;
  if(o.sun){o.sun.intensity=environment.daylight*(1-environment.cloud*.7)*2.7;o.sun.position.set(environment.sunDirection.x*5000,environment.sunDirection.y*5000,environment.sunDirection.z*5000);}
  if(o.moon){o.moon.intensity=(1-environment.daylight)*.28;o.moon.position.set(-environment.sunDirection.x*5000,-environment.sunDirection.y*5000,-environment.sunDirection.z*5000);}
  for(const ship of plan.ships){
   let model;
   if(plan.night||ship.kind==='light'){model=new T.Sprite(new T.SpriteMaterial({map:o.glowTexture(),color:0xf2f0d8,transparent:true,depthWrite:false,toneMapped:false}));model.scale.set(35,35,1);}
   else{model=o.makeShip(ship);if(model.userData.lights)model.userData.lights.visible=false;model.rotation.y=-ship.heading*Math.PI/180;}
   model.position.set(ship.x,surfaceHeight(ship.x,ship.y,plan.capturedAt,environment)*.65+1,-ship.y);group.add(model);
  }
  renderer.setRenderTarget(target);renderer.setViewport(new T.Vector4(0,0,plan.width,plan.height));renderer.setScissorTest(false);renderer.setClearColor(plan.night?0x060a0d:0x81979b,1);renderer.autoClear=true;renderer.clear();renderer.render(world,camera);
  if(!available(o))return null;
  const bytes=new Uint8Array(plan.width*plan.height*4);renderer.readRenderTargetPixels(target,0,0,plan.width,plan.height,bytes);if(!available(o))return null;
  let rendered=false;for(let i=3;i<bytes.length;i+=4)if(bytes[i]){rendered=true;break;}if(!rendered)return null;
  const {canvas,context}=canvas2d(plan.width,plan.height),image=context.createImageData(plan.width,plan.height);image.data.set(flipRgbaRows(bytes,plan.width,plan.height));context.putImageData(image,0,0);clouds(canvas,context,plan);
  const stamp=photo({kind: 'stamp', id: plan.id, time: plan.capturedAt});
  return finish(canvas,context,{seed:stamp.seed,grayscale:.96,stamp:stamp.text});
 }finally{
  o.water.material=liveWater;photoWater.dispose();
  disposeGroup(group);target.dispose();for(const [child,visible]of visibility)child.visible=visible;world.fog=fog;world.background=background;o.water.position.copy(position);
  for(const [key,value]of Object.entries(uniforms)){const uniform=o.waterUniforms[key];if(uniform.value?.copy&&value?.clone)uniform.value.copy(value);else uniform.value=value;}
  for(const entry of lights){entry.light.intensity=entry.intensity;entry.light.position.copy(entry.position);}
  renderer.setRenderTarget(previous.target);renderer.setClearColor(previous.clear,previous.alpha);renderer.autoClear=previous.autoClear;renderer.setViewport(previous.viewport);renderer.setScissor(previous.scissor);renderer.setScissorTest(previous.scissorTest);
 }
}
