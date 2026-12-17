import {cloudVolume} from './cloud-volume.js';
import {marchClouds} from './cloud-march.js';

// A shared 360-degree light field keeps the reflections in step with the sky
// without tracing the volume again for every patch of water.
export class CloudDome {
  constructor(T,cloudNoise){
    this.eye=new T.Vector3();
    this.light=new T.Vector3();
    this.maps=[0,1].map(()=>({
      target:new T.WebGLRenderTarget(1,1,{depthBuffer:false,wrapS:T.RepeatWrapping}),
      eye:new T.Vector3(),light:new T.Vector3(),time:-Infinity,
    }));
    this.uniforms={
      cloudsA:{value:null},cloudsB:{value:null},cloudShiftA:{value:new T.Vector3()},
      cloudShiftB:{value:new T.Vector3()},cloudMix:{value:0},cloudNoise,
    };
    this.pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthTest:false,depthWrite:false,
      uniforms:{cloudNoise,billows:{value:cloudVolume(T)},eye:{value:null},phase:{value:0},
        lightDir:{value:null},cloud:{value:0},shear:{value:0}},
      vertexShader:'varying vec2 uvSky;void main(){uvSky=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:marchClouds,
    }));
    this.pass.frustumCulled=false;
  }

  invalidate(){
    this.maps[0].time=-Infinity;
  }

  draw(renderer,camera,map,start,end){
    const u=this.pass.material.uniforms;
    u.lightDir.value=map.light;
    u.eye.value=map.eye;
    u.phase.value=map.time;
    u.cloud.value=map.cloud;
    u.shear.value=map.shear;
    const target=map.target;
    target.scissorTest=true;
    target.scissor.set(start,0,end-start,target.height);
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);
      renderer.render(this.pass,camera);
    }finally{
      renderer.setRenderTarget(previous);
    }
  }

  update(renderer,camera,sky,time,phase,seed,wind){
    const cloud=sky.cloud.value;
    const wide=renderer.domElement.width>=960&&renderer.capabilities.maxTextureSize>=2304;
    const width=wide?2304:1536;
    // The integrated wave clock advances faster in poor weather. Using it
    // for transport keeps wind changes continuous and permits replay seeks.
    const drift=.019*phase-.009*time;
    this.eye.copy(camera.position).multiplyScalar(.001);
    this.eye.x+=drift+(seed%997)*3.179;
    this.eye.z+=.21*drift+(seed%457)*1.771;
    this.light.copy(sky.sunDir.value.y>-.125?sky.sunDir.value:sky.moonDir.value);
    this.light.y=Math.max(.06,this.light.y);
    this.light.normalize();
    const capture=map=>{
      map.eye.copy(this.eye);
      map.light.copy(this.light);
      map.time=time;
      map.seed=seed;
      map.cloud=cloud;
      map.shear=.33+.008*wind;
      map.target.setSize(width,width/4);
    };
    let [a,b]=this.maps;
    if(a.seed!==seed||a.target.width!==width||time<this.last||time-a.time>14||
       a.eye.distanceToSquared(this.eye)>.16||Math.abs(a.cloud-cloud)>.1||a.light.dot(this.light)<.98){
      capture(a);
      this.draw(renderer,camera,a,0,width);
      this.column=0;
      this.last=time;
    }
    // Move the lookups with the wind on every frame. Trace the next view
    // in narrow strips, then crossfade complete maps without exposing seams.
    if(time!==this.last&&time-a.time>=1.5){
      if(!this.column)capture(b);
      if(this.column<width){
        // Cover more columns per frame during accelerated patrols, so a
        // 20x passage can finish each map before the next refresh.
        const strips=Math.min(4,Math.ceil((time-this.last)*5));
        const end=Math.min(width,this.column+strips*(width/24));
        this.draw(renderer,camera,b,this.column,end);
        this.column=end;
        if(end===width)this.ready=time;
      }else if(time-this.ready>=1){
        this.maps.reverse();
        [a,b]=this.maps;
        this.column=0;
      }
    }
    this.last=time;
    const u=this.uniforms,complete=this.column===width;
    u.cloudsA.value=a.target.texture;
    u.cloudsB.value=complete?b.target.texture:a.target.texture;
    u.cloudShiftA.value.subVectors(this.eye,a.eye);
    u.cloudShiftB.value.subVectors(this.eye,complete?b.eye:a.eye);
    u.cloudMix.value=complete?Math.max(0,Math.min(1,time-this.ready)):0;
  }
}
