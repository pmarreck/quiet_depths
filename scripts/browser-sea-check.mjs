// Compare the actual GPU surface to the packaged CPU sampler in and around
// a rough-water group, then render the wind effects in the game scene.
import assert from 'node:assert/strict';
import {heardSince, openPage} from './cdp.mjs';

const [cdp,site]=process.argv.slice(2);
const page=await openPage(cdp);

async function sampleSea(){
  const {SEA_SAMPLE_GLSL}=await import('./sea-shading.js');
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
    SEA_SAMPLE_GLSL,'void main(){answer=seaSample(location);gl_Position=vec4(0.,0.,0.,1.);}'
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
  let count=0;
  for(const [scale,phase] of [[0.8,0],[3.4,0],[3.4,47],[4.1,850]]){
    const xy=[];
    for(let i=-8;i<=8;i++)for(let j=-7;j<=7;j++)xy.push(700-4.4*phase+i*18,420+j*29);
    const points=new Float32Array(xy),result=new Float32Array(points.length/2*3);
    gl.uniform1f(gl.getUniformLocation(program,'waveScale'),scale);
    gl.uniform1f(gl.getUniformLocation(program,'wavePhase'),phase);
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,result.byteLength,gl.DYNAMIC_READ);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS,0,points.length/2);
    gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,result);
    const level=(x,y)=>surfaceHeight(x,y,phase,{waveScale:scale,waveSpeed:1});
    for(let i=0;i<result.length/3;i++){
      const x=points[2*i],y=points[2*i+1],d=.01;
      const expected=[level(x,y),(level(x+d,y)-level(x-d,y))/(2*d),(level(x,y+d)-level(x,y-d))/(2*d)];
      worst.height=Math.max(worst.height,Math.abs(result[3*i]-expected[0]));
      worst.slope=Math.max(worst.slope,Math.abs(result[3*i+1]-expected[1]),Math.abs(result[3*i+2]-expected[2]));
      count++;
    }
  }
  if(gl.getError()!==gl.NO_ERROR)throw new Error('Failed to read GPU sea probes');
  return {count,worst};
}

async function renderSea(){
  const {OceanScene}=await import('./scene.js');
  const {elmSimulation,workerTransport}=await import('./elm-simulation.js');
  const worker=new Worker('sim-worker-core-math.js');
  const sim=await elmSimulation(workerTransport(worker));
  const canvas=document.createElement('canvas');
  const ocean=new OceanScene(canvas);
  ocean.resize(720,460);
  const render=async (seed,weather)=>{
    const world=await sim.create('recon',seed,{timeOfDay:'day',weather,changing:false});
    const focus={x:712,y:420,depth:0};
    Object.assign(world,{...focus,speed:0});
    ocean.render(world,'orbit',1,0,{focus,distance:70,pitch:.32,yaw:2});
    return {wind:ocean.waterUniforms.wind.value,whitewater:ocean.spindrift.points.visible,
      draws:ocean.renderer.info.render.calls};
  };
  try{
    const still=await render(2,'clear'), windy=await render(10,'clear'), gale=await render(2,'storm');
    const nocturnal=await sim.create('survey',1972,{timeOfDay:'night',weather:'clear',changing:false});
    const nightFocus={x:-3250,y:2850,depth:0};
    Object.assign(nocturnal,{...nightFocus,speed:0});
    ocean.render(nocturnal,'orbit',1,0,{focus:nightFocus,distance:180,pitch:.25,yaw:Math.PI/2});
    const navigation=ocean.navigation;
    const harbor={structures:navigation.harbor.children.length,racers:nocturnal.ships.filter(s=>s.id.startsWith('regatta-')).length,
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
    return {still,windy,gale,harbor,underwaterMoorings,birds:{flew,birdDraws,fled,landed:!birds.visible}};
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
  const {count,worst}=await page.evaluate('('+sampleSea.toString()+')()');
  assert.equal(count,1020);
  assert.ok(worst.height<.003 && worst.slope<.001,JSON.stringify(worst));
  console.log('GPU/CPU wave samples',count,worst);
  const view=await page.evaluate('('+renderSea.toString()+')()');
  assert.ok(view.still.draws>1 && view.gale.draws>1,JSON.stringify(view));
  assert.equal(view.still.whitewater,false);
  assert.equal(view.windy.whitewater,true);
  assert.equal(view.gale.whitewater,true);
  assert.ok(view.harbor.structures>50 && view.harbor.buoys===7,JSON.stringify(view.harbor));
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
