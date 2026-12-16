// Use the packaged worker and renderer. Read the light field and final
// framebuffer independently, so drawing clouds only in the sky cannot pass.
import assert from 'node:assert/strict';
import {heardSince,openPage} from './cdp.mjs';

async function renderSky(){
  const {OceanScene}=await import('./scene.js');
  const {elmSimulation,workerTransport}=await import('./elm-simulation.js');
  const worker=new Worker('sim-worker-core-math.js');
  const sim=await elmSimulation(workerTransport(worker));
  const canvas=document.createElement('canvas'), ocean=new OceanScene(canvas);
  const {renderer,atmosphere,camera,scene,THREE:T}=ocean;
  const gl=renderer.getContext();
  const dome=atmosphere.clouds;
  if(!dome)throw Error('No volumetric light field');
  const width=390,height=844;
  ocean.resize(width,height);
  const pixels=()=>{
    renderer.render(scene,camera);
    const bytes=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return bytes;
  };
  const field=map=>{
    const {target}=map;
    const data=new Uint8Array(target.width*target.height*4);
    renderer.readRenderTargetPixels(target,0,0,target.width,target.height,data);
    return data;
  };
  const passes=[];
  dome.pass.onBeforeRender=()=>passes.push(renderer.getRenderTarget().scissor.z);
  try{
    const world=await sim.create('recon',2,{timeOfDay:'day',weather:'clear',changing:false});
    Object.assign(world,{x:712,y:420,depth:0,targetDepth:0,heading:0,towerAngle:0,towerPitch:.12});
    const patrol=await sim.restore(JSON.stringify(world));
    const render=()=>ocean.render(patrol,'tower',1,patrol.time);
    render();
    const initial=dome.maps[0];
    const panorama=field(initial);
    let lit=0,shadow=0,open=0;
    for(let i=0;i<panorama.length;i+=4){
      const alpha=panorama[i+3];
      if(alpha===0)open++;
      if(alpha>195&&panorama[i]<40)shadow++;
      if(alpha>195&&panorama[i]>140)lit++;
    }
    // Hold sun, water, fog and camera constant, replacing just the cloud bank.
    const live=pixels(),u=dome.uniforms;
    const empty=new T.DataTexture(new Uint8Array(4),1,1);
    empty.needsUpdate=true;
    u.cloudsA.value=empty;
    const clear=pixels();
    u.cloudsA.value=initial.target.texture;
    empty.dispose();
    let sky=0,sea=0;
    for(let i=0;i<live.length;i+=4){
      if(Math.abs(live[i]-clear[i])<6)continue;
      if(i>live.length*.7)sky++;
      if(i<live.length*.3)sea++;
    }
    patrol.towerAngle=170;
    render();
    if(passes.length!==1)throw Error('A camera turn retraced the volume');
    // Advance only the projected wind. Compare a complete strip refresh
    // with an independent full render at that same instant.
    const update=time=>dome.update(renderer,camera,atmosphere.uniforms,time,.75*time,2,4);
    const first=initial.target.width;
    let t=2;
    for(;passes.length<=1||dome.column<first;t+=1/60){
      if(t>4)throw Error('Cloud refresh did not complete');
      if(u.cloudMix.value!==0)throw Error('Exposed a partial panorama');
      update(t);
    }
    const built=field(dome.maps[1]);
    if(passes.slice(1).some(w=>w>=first)||passes.slice(1).reduce((a,b)=>a+b,0)!==first)
      throw Error('Volume refresh must cover one panorama in bounded strips');
    update(t+.5);
    if(!(u.cloudMix.value>0&&u.cloudMix.value<1))throw Error('No interpolation between complete banks');
    update(t+1.1);
    if(dome.maps[0]===initial)throw Error('Finished panorama was never displayed');
    update(0);
    const fieldAtStart=field(dome.maps[0]);
    if(!panorama.every((v,i)=>v===fieldAtStart[i]))throw Error('Replay seek did not restore the initial sky');
    // The context-restoration path must also redraw even if paused.
    dome.invalidate();
    const previous=passes.length;
    update(0);
    if(passes.length!==previous+1||passes.at(-1)!==first)throw Error('No sky after invalidation');
    if(!field(dome.maps[0]).every((v,i)=>v===panorama[i]))throw Error('Lost the paused sky');
    update(20);
    update(2);
    const fresh=field(dome.maps[0]);
    const changed=built.reduce((n,v,i)=>n+(Math.abs(v-panorama[i])>5),0);
    if(!fresh.every((v,i)=>v===built[i]))throw Error('Strip refresh does not match a complete sky');
    // Relighting the same formation changes direct light without
    // changing its silhouette or its transparency.
    atmosphere.uniforms.sunDir.value.set(-.98,.2,0).normalize();
    update(2);
    const relit=field(dome.maps[0]);
    let lighting=0;
    for(let i=0;i<fresh.length;i+=4){
      if(fresh[i+3]!==relit[i+3])throw Error('Moving the sun changed cloud density');
      if(Math.abs(fresh[i]-relit[i])>40)lighting++;
    }
    if(gl.getError()!==0)throw Error('Sky WebGL error');
    return {lit,shadow,open,sky,sea,changed,lighting};
  }finally{
    worker.terminate();
    renderer.dispose();
  }
}

const [cdp,site]=process.argv.slice(2);
const page=await openPage(cdp);
try{
  await page.load(site);
  const result=await page.evaluate('('+renderSky.toString()+')()');
  console.log('volumetric sky pixels',result);
  for(const key of ['lit','shadow','open','sky','sea','changed','lighting'])assert.ok(result[key]>100,key+' '+JSON.stringify(result));
  assert.equal(heardSince(page.heard),'quiet');
}finally{await page.close();}
