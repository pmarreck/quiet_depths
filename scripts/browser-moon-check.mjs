// Inspect the actual sky shader and lunar texture in WebGL.
import assert from 'node:assert/strict';
import {heardSince,openPage} from './cdp.mjs';

const [cdp,site]=process.argv.slice(2);
const page=await openPage(cdp);
try{
  await page.load(site);
  await page.evaluate(`(async()=>{
    const [{Atmosphere},T]=await Promise.all([import('./atmosphere.js'),import('./vendor/three.module.js')]);
    const scene=new T.Scene(), atmosphere=new Atmosphere(scene);
    const camera=new T.PerspectiveCamera(4,1,.5,23000);
    const renderer=new T.WebGLRenderer({canvas:document.createElement('canvas'),preserveDrawingBuffer:true});
    renderer.setSize(128,128,false);
    const uniforms=atmosphere.uniforms;
    uniforms.daylight.value=0;
    uniforms.moonDir.value.set(0,.5,-Math.sqrt(3)/2);
    uniforms.sunDir.value.set(.8,-.3,.4).normalize();
    camera.lookAt(uniforms.moonDir.value);
    window.moonProbe={renderer,scene,camera,uniforms};
  })()`);
  await page.until("window.moonProbe.uniforms.moonMap.value.image?.naturalWidth===1024");
  const result=await page.evaluate(`(()=>{
    const {renderer,scene,camera,uniforms}=window.moonProbe;
    const gl=renderer.getContext(),size=128;
    function exposure(phase){
      const pixels=new Uint8Array(size*size*4);
      uniforms.lunarCos.value=phase;
      renderer.render(scene,camera);
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    }
    try{
      const dark=exposure(1), full=exposure(-1), quarter=exposure(0);
      const surface=[], halves=[0,0], count=[0,0];
      for(let y=42;y<86;y++)for(let x=42;x<86;x++){
        if(Math.hypot(x-64,y-64)>20)continue;
        const offset=4*(y*size+x), side=x<64?0:1;
        surface.push(full[offset]-dark[offset]);
        halves[side]+=quarter[offset]-dark[offset];
        count[side]++;
      }
      return {textureRange:Math.max(...surface)-Math.min(...surface),
        fullMean:surface.reduce((sum,value)=>sum+value,0)/surface.length,
        litHalves:halves.map((sum,i)=>sum/count[i])};
    }finally{renderer.dispose();}
  })()`);
  console.log('lunar texture and phases',JSON.stringify(result));
  assert.ok(result.fullMean>40 && result.textureRange>8,'a full moon shows variation across its surface');
  assert.ok(Math.max(...result.litHalves)>20 && Math.min(...result.litHalves)<8,'a quarter moon illuminates one half of the disk');
  assert.equal(heardSince(page.heard),'quiet');
}finally{await page.close();}
