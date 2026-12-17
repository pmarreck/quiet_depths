// Compare the actual GPU surface to the packaged CPU sampler in and around
// a rough-water group, then render the wind effects in the game scene.
import assert from 'node:assert/strict';
import {heardSince, openPage} from './cdp.mjs';

const [cdp,site]=process.argv.slice(2);
const page=await openPage(cdp);

async function sampleSea(){
  const {SEA_SAMPLE_GLSL}=await import('./sea-shading.js');
  const {WakeField,WAKE_GLSL}=await import('./wake-field.js');
  const {surfaceHeight}=await import('./surface-motion.js');
  const gl=document.createElement('canvas').getContext('webgl2');
  if(!gl)throw new Error('WebGL 2 is required');
  function shader(type,source){
    const compiled=gl.createShader(type);
    gl.shaderSource(compiled,source);
    gl.compileShader(compiled);
    if(!gl.getShaderParameter(compiled,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(compiled));
    return compiled;
  }
  const vertex=[
    '#version 300 es','precision highp float;',
    'uniform float waveScale, wavePhase; in vec2 location; out vec3 answer;',
    SEA_SAMPLE_GLSL,WAKE_GLSL,'void main(){answer=seaSample(location)+wakeSample(location);gl_Position=vec4(0.,0.,0.,1.);}'
  ].join('\n');
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 pixel;void main(){pixel=vec4(1.);}'));
  gl.transformFeedbackVaryings(program,['answer'],gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const input=gl.createBuffer(), output=gl.createBuffer(), feedback=gl.createTransformFeedback();
  const location=gl.getAttribLocation(program,'location');
  gl.bindBuffer(gl.ARRAY_BUFFER,input);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);
  gl.enable(gl.RASTERIZER_DISCARD);
  const worst={height:0,slope:0};
  const field=new WakeField();
  const trail=[{time:0,x:712,y:420,heading:0,width:3,strength:.8},
    {time:1,x:714,y:428,heading:31,width:2.8,strength:.68}];
  let count=0,displaced=0;
  for(const [scale,phase,wake] of [[0.8,0],[3.4,0],[0,2.25,trail],[3.4,47],[4.1,850]]){
    const xy=[];
    field.update(wake,phase);
    const {wakeCount,wakeSources,wakeAxes,wakeBounds}=field.uniforms;
    gl.uniform4fv(gl.getUniformLocation(program,'wakeBounds'),wakeBounds.value);
    gl.uniform1i(gl.getUniformLocation(program,'wakeCount'),wakeCount.value);
    gl.uniform4fv(gl.getUniformLocation(program,'wakeSources[0]'),wakeSources.value);
    gl.uniform4fv(gl.getUniformLocation(program,'wakeAxes[0]'),wakeAxes.value);
    for(let i=-8;i<=8;i++)for(let j=-7;j<=7;j++){
      if(wake)xy.push(712+i*2,424+j*2);
      else xy.push(700-4.4*phase+i*18,420+j*29);
    }
    const points=new Float32Array(xy),result=new Float32Array(points.length/2*3);
    gl.uniform1f(gl.getUniformLocation(program,'waveScale'),scale);
    gl.uniform1f(gl.getUniformLocation(program,'wavePhase'),phase);
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,result.byteLength,gl.DYNAMIC_READ);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
    const probe=destination=>{
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,points.length/2);
      gl.endTransformFeedback();
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,destination);
    };
    probe(result);
    if(wake){
      const full=new Float32Array(result.length);
      gl.uniform4f(gl.getUniformLocation(program,'wakeBounds'),-1e6,-1e6,1e6,1e6);
      probe(full);
      if(!full.every((v,i)=>v===result[i]))throw Error('Wake bounds clipped a crest or slope');
    }
    const level=(x,y)=>surfaceHeight(x,y,phase,{waveScale:scale,waveSpeed:1,wake});
    for(let i=0;i<result.length/3;i++){
      const x=points[2*i],y=points[2*i+1],d=.01;
      const expected=[level(x,y),(level(x+d,y)-level(x-d,y))/(2*d),(level(x,y+d)-level(x,y-d))/(2*d)];
      worst.height=Math.max(worst.height,Math.abs(result[3*i]-expected[0]));
      worst.slope=Math.max(worst.slope,Math.abs(result[3*i+1]-expected[1]),Math.abs(result[3*i+2]-expected[2]));
      if(wake&&Math.abs(result[3*i])>.02)displaced++;
      count++;
    }
  }
  if(gl.getError()!==gl.NO_ERROR)throw new Error('Failed to read GPU sea probes');
  return {count,worst,displaced};
}

async function renderSea(){
  const {OceanScene}=await import('./scene.js');
  const {elmSimulation,workerTransport}=await import('./elm-simulation.js');
  const worker=new Worker('sim-worker-core-math.js');
  const sim=await elmSimulation(workerTransport(worker));
  const canvas=document.createElement('canvas');
  const ocean=new OceanScene(canvas);
  ocean.resize(720,460);
  const difference=(switchOff,compare=(before,after)=>before!==after)=>{
    const gl=ocean.renderer.getContext();
    const pixels=()=>{
      const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      return bytes;
    };
    const before=pixels();
    switchOff();
    ocean.renderer.render(ocean.scene,ocean.camera);
    const after=pixels();
    let changed=0;
    for(let i=1;i<before.length;i+=4)if(compare(before[i],after[i]))changed++;
    return changed;
  };
  // Draw exactly the same frame twice, switching off only the projected light.
  // A trough exposes the upper hull below mean sea level in the first view.
  const caustics=async(depth,distance,pitch)=>{
    const {environmentAt}=await import('./environment.js');
    const world=await sim.create('recon',10,{timeOfDay:'day',weather:'clear',changing:false});
    const focus={x:712,y:420,depth};
    Object.assign(world,{...focus,heading:2,speed:0,time:31,wavePhase:31*environmentAt(world).waveSpeed});
    const restored=await sim.restore(JSON.stringify(world));
    ocean.render(restored,'orbit',1,31,{focus,distance,pitch,yaw:1.14});
    const changed=difference(()=>{ocean.caustics.causticStrength.value=0;});
    return {changed,submerged:ocean.waterUniforms.underwater.value};
  };
  // Keep light, pose and water fixed. Index matching removes the ray bend,
  // and zero switches off only the silhouette beneath the water.
  const throughWater=async(depth,pitch)=>{
    const focus={x:712,y:420,depth};
    const world=await sim.create('recon',2,{timeOfDay:'day',weather:'clear',changing:false});
    Object.assign(world,{...focus,heading:0,speed:0,time:31});
    const restored=await sim.restore(JSON.stringify(world));
    ocean.render(restored,'orbit',1,31,{focus,distance:80,pitch,yaw:1.09});
    const eta=ocean.water.material.uniforms.hullEta;
    const actual=eta.value;
    const bent=difference(()=>{eta.value=1;},(a,b)=>Math.abs(a-b)>4);
    eta.value=actual;
    ocean.renderer.render(ocean.scene,ocean.camera);
    const shadow=difference(()=>{eta.value=0;},(a,b)=>a+5<b);
    return {bent,shadow,underwater:ocean.waterUniforms.underwater.value};
  };
  const partedLine=async()=>{
    const world=await sim.create('recon',2,{timeOfDay:'day',weather:'clear',changing:false});
    Object.assign(world,{x:0,y:0,depth:60,targetDepth:60,speed:0,targetSpeed:0});
    Object.assign(world.drone,{mode:'remote',x:101,y:0,depth:60,targetDepth:60});
    const lost=await sim.restore(JSON.stringify(world));
    await sim.step(lost,5);
    const {x,y,depth}=lost.drone;
    ocean.render(lost,'orbit',1,lost.time,{focus:{x,y,depth},distance:12,pitch:.28,yaw:1.95});
    const cable=difference(()=>{ocean.cable.visible=false;});
    const rov=difference(()=>{ocean.rov.visible=false;});
    return {cable,rov,mode:lost.drone.mode,depth,vertices:ocean.cable.geometry.drawRange.count};
  };
  const wakeLayers=async()=>{
    const world=await sim.create('recon',2,{timeOfDay:'day',weather:'clear',changing:false});
    Object.assign(world,{x:712,y:420,depth:0,targetDepth:0,heading:0,targetHeading:0,speed:16,targetSpeed:16});
    const sailing=await sim.restore(JSON.stringify(world));
    await sim.step(sailing,6);
    const {x,y,depth}=sailing;
    ocean.resize(390,844);
    ocean.render(sailing,'orbit',1,sailing.time,{focus:{x,y,depth},distance:92,pitch:.46,yaw:2.8});
    const {wakeLight,wakeMaskActive}=ocean.water.material.uniforms;
    if(ocean.scene.getObjectById(ocean.atmosphere.wake.mesh.id))throw Error('Wake still overlays the water as a separate mesh');
    // Keep the pose and surface fixed. Remove the fine waterline detail,
    // then require bright foam even with only the physical wake present.
    const bright=(before,after)=>before>155&&before-after>32;
    const bounds=ocean.wakeField.uniforms.wakeBounds.value;
    const limited=bounds.slice();
    if(difference(()=>bounds.set([-1e6,-1e6,1e6,1e6])))throw Error('Wake culling altered the rendered sea');
    bounds.set(limited);
    const detail=difference(()=>{wakeMaskActive.value=0;});
    const crests=difference(()=>{wakeLight.value=0;},bright);
    const displacement=difference(()=>ocean.wakeField.update([],sailing.time));
    // A raised scope alone makes a finer wake than the sea grid can resolve.
    Object.assign(world,{depth:14,targetDepth:14,speed:8,targetSpeed:8,scope:true,scopeTravel:1});
    const raised=await sim.restore(JSON.stringify(world));
    await sim.step(raised,6);
    const orbit={focus:{x:raised.x,y:raised.y,depth:0},distance:32,pitch:.46,yaw:2.85};
    ocean.render(raised,'orbit',1,raised.time,orbit);
    const mast=difference(()=>{wakeMaskActive.value=0;},(before,after)=>before-after>8);
    ocean.render(raised,'orbit',1,raised.time,orbit);
    if(!wakeMaskActive.value)throw Error('Missing waterline detail on the next frame');
    raised.wake=[];
    ocean.render(raised,'orbit',1,raised.time,orbit);
    if(wakeMaskActive.value||wakeLight.value||ocean.wakeField.uniforms.wakeCount.value)throw Error('Stale wake on an empty sea');
    // Crossing the wreck boundary and seeking back must rebuild the
    // fittings from the original transforms, without damaging them twice.
    const index=raised.ships.findIndex(ship=>ship.kind==='merchant');
    const intact=raised.ships[index];
    const shape=()=>{
      ocean.render(raised,'orbit',1,raised.time,orbit);
      const model=ocean.ships.get(intact.id);
      const deck=model.getObjectByName('Deck fittings');
      if(!deck)throw Error('Missing batched merchant fittings');
      return deck.geometry.attributes.position.array;
    };
    const start=shape();
    raised.ships[index]={...intact,hull:0,settled:true,sinkDepth:150,sunkAt:null};
    const wreck=shape();
    if(start.every((n,i)=>wreck[i]===n))throw Error('The wreck retained its intact fittings');
    raised.ships[index]=intact;
    const restored=shape();
    if(!start.every((n,i)=>restored[i]===n))throw Error('Seeking back retained damaged fittings');
    ocean.resize(720,460);
    return {detail,crests,displacement,mast};
  };
  const render=async (seed,weather)=>{
    const world=await sim.create('recon',seed,{timeOfDay:'day',weather,changing:false});
    const focus={x:712,y:420,depth:0};
    Object.assign(world,{...focus,speed:0});
    ocean.render(world,'orbit',1,0,{focus,distance:70,pitch:.32,yaw:2});
    return {wind:ocean.waterUniforms.wind.value,whitewater:ocean.spindrift.points.visible,
      draws:ocean.renderer.info.render.calls};
  };
  try{
    const lost=await partedLine();
    const wakePixels=await wakeLayers();
    const dry=await caustics(0,56,.07),wet=await caustics(8,16,.24);
    const hull={shallow:await throughWater(6,1.1),scope:await throughWater(12,1.1),
      angled:await throughWater(12,.66),deep:await throughWater(18,1.1)};
    const still=await render(2,'clear'), windy=await render(10,'clear'), gale=await render(2,'storm');
    const nocturnal=await sim.create('survey',1972,{timeOfDay:'night',weather:'clear',changing:false});
    const nightFocus={x:-3250,y:2850,depth:0};
    Object.assign(nocturnal,{...nightFocus,speed:0});
    ocean.render(nocturnal,'orbit',1,0,{focus:nightFocus,distance:180,pitch:.25,yaw:Math.PI/2});
    const navigation=ocean.navigation;
    const pieces=navigation.harbor.children;
    const structures=pieces.reduce((total,piece)=>total+(piece.isInstancedMesh?piece.count:1),0);
    const harbor={structures,meshes:pieces.length,racers:nocturnal.ships.filter(s=>s.id.startsWith('regatta-')).length,
      buoys:navigation.buoys.filter(b=>b.hull.visible).length,light:navigation.lighthouse.light.visible};
    const subFocus={x:-2515,y:3460,depth:8};
    ocean.render(nocturnal,'orbit',1,2,{focus:subFocus,distance:15,pitch:-.45,yaw:0});
    const underwaterMoorings=navigation.buoys.filter(b=>b.ground.visible).length;

    const birdFocus={x:-1850,y:3850,depth:0};
    const orbit={focus:birdFocus,distance:60,pitch:.24,yaw:0};
    const birdPatrol=async weather=>Object.assign(
      await sim.create('survey',2,{timeOfDay:'day',weather,changing:false}),{...birdFocus,heading:0,speed:0});
    const fair=await birdPatrol('clear'),poor=await birdPatrol('storm');
    const birds=ocean.seabirds.group;
    ocean.render(fair,'orbit',1,22,orbit);
    const flew=birds.visible,startX=birds.position.x;
    ocean.camera.lookAt(birds.position);
    ocean.renderer.render(ocean.scene,ocean.camera);
    const withBirds=ocean.renderer.info.render.calls;
    birds.visible=false;
    ocean.renderer.render(ocean.scene,ocean.camera);
    const birdDraws=withBirds-ocean.renderer.info.render.calls;
    ocean.render(poor,'orbit',1,23,orbit);
    const fled=birds.visible&&birds.position.x<startX;
    ocean.render(poor,'orbit',1,123,orbit);
    return {lost,wakePixels,dry,wet,hull,still,windy,gale,harbor,underwaterMoorings,birds:{flew,birdDraws,fled,landed:!birds.visible}};
  }finally{
    worker.terminate();
    ocean.renderer.dispose();
  }
}

async function harborSounds(){
  const {NavigationAudio}=await import('./navigation-audio.js');
  const {navigationLayout}=await import('./navigation-layout.js');
  const {renderMath}=await import('./render-math-elm.js');
  const testTone=async (point,time,sea,running)=>{
    const context=new OfflineAudioContext(2,48000*3,48000),audio=new NavigationAudio();
    const patrol={x:point[0],y:point[1],heading:90,depth:0,time:time-.1};
    audio.update(patrol,sea,running,context,context.destination);
    patrol.time=time;
    audio.update(patrol,sea,running,context,context.destination);
    const buffer=await context.startRendering();
    return buffer.getChannelData(0).reduce((peak,sample)=>Math.max(peak,Math.abs(sample)),0);
  };
  const fog={waveScale:0,waveSpeed:1,fog:.96};
  const sea={waveScale:1.4,waveSpeed:1,fog:0};
  const [bell]=navigationLayout.marks.filter(mark=>mark.bell);
  const observer={x:bell.point[0],y:bell.point[1],heading:90,depth:0};
  const pulse=Array.from({length:800},(_,i)=>(i+1)*.1).find(time=>
    renderMath({operation:'navigationAids',kind:'sounds',previous:time-.1,time,observer,sea}).some(sound=>sound.gain>.6));
  if(pulse===undefined)throw new Error('the bell never sounded in moving water');
  return {
    bell:await testTone(bell.point,pulse,sea,true),
    horn:await testTone(navigationLayout.lighthouse,8,fog,true),
    paused:await testTone(navigationLayout.lighthouse,8,fog,false),
  };
}

try{
  await page.load(site);
  const {count,worst,displaced}=await page.evaluate('('+sampleSea.toString()+')()');
  assert.equal(count,1275);
  assert.ok(displaced>30,'the wake must move the GPU surface');
  assert.ok(worst.height<.003 && worst.slope<.001,JSON.stringify(worst));
  console.log('GPU/CPU wave samples',count,worst,{displaced});
  const view=await page.evaluate('('+renderSea.toString()+')()');
  console.log('hull caustics',view.dry,view.wet,'wake pixels',view.wakePixels);
  assert.ok(view.wakePixels.displacement>100,JSON.stringify(view.wakePixels));
  assert.ok(view.wakePixels.crests>100,JSON.stringify(view.wakePixels));
  assert.ok(view.wakePixels.detail>100,JSON.stringify(view.wakePixels));
  assert.ok(view.wakePixels.mast>100,JSON.stringify(view.wakePixels));
  assert.equal(view.lost.mode,'lost');
  assert.ok(view.lost.depth>60 && view.lost.vertices===17,JSON.stringify(view.lost));
  assert.ok(view.lost.rov>100 && view.lost.cable>10,JSON.stringify(view.lost));
  assert.deepEqual(view.dry,{changed:0,submerged:0});
  assert.ok(view.wet.submerged===1&&view.wet.changed>100,JSON.stringify(view.wet));
  const {shallow,scope,angled,deep}=view.hull;
  assert.ok(shallow.shadow>100 && scope.shadow>100 && angled.shadow>100,JSON.stringify(view.hull));
  assert.ok(angled.bent>100 && scope.bent>100,JSON.stringify(view.hull));
  assert.deepEqual(deep,{bent:0,shadow:0,underwater:0});
  assert.ok(view.still.draws>1 && view.gale.draws>1,JSON.stringify(view));
  assert.equal(view.still.whitewater,false);
  assert.equal(view.windy.whitewater,true);
  assert.equal(view.gale.whitewater,true);
  assert.ok(view.harbor.structures>50 && view.harbor.buoys===7,JSON.stringify(view.harbor));
  assert.equal(view.harbor.structures,182,'all individual harbor structures and fittings survive batching');
  assert.ok(view.harbor.meshes<=25,'harbor fittings share draws');
  assert.equal(view.harbor.racers,3);
  assert.equal(view.harbor.light,true);
  assert.ok(view.underwaterMoorings>=1);
  assert.ok(view.birds.flew&&view.birds.birdDraws>0&&view.birds.fled&&view.birds.landed,JSON.stringify(view.birds));
  const sounds=await page.evaluate('('+harborSounds.toString()+')()');
  assert.ok(sounds.bell>.01&&sounds.horn>.01&&sounds.paused===0,JSON.stringify(sounds));
  assert.equal(page.heard.length,0,heardSince(page.heard));
  console.log('clear and storm render states',view);
}finally{
  await page.close();
}
