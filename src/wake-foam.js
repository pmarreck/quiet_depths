import {WakeRibbons} from './wake-ribbons.js';
import {uploadPrefix} from './geometry-upload.js';

// The live waterline can be much narrower than one sea grid cell. Rasterize
// its coverage from above at 25 cm per texel. Only the ocean draws the foam.
// The larger, traveling crests use the displaced surface even beyond this map.
const texels=512, span=128;
export class WakeFoam {
  ribbons=new WakeRibbons(true);

  /** @param {typeof import('./vendor/three.module.js')} T */
  constructor(T){
    this.target=new T.WebGLRenderTarget(texels,texels,{format:T.RedFormat,depthBuffer:false});
    this.background=new T.Color();
    const wakeMap={value:new T.Vector3(0,0,1/span)};
    const geometry=new T.BufferGeometry();
    this.mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:{wakeMap},side:T.DoubleSide,depthWrite:false,depthTest:false,
      blending:T.CustomBlending,blendEquation:T.MaxEquation,
      vertexShader:`
        attribute float foam;
        varying float coverage;
        uniform vec3 wakeMap;
        void main(){
          coverage=foam;
          gl_Position=vec4((position.xz-wakeMap.xy)*wakeMap.z*2.,0.,1.);
        }`,
      fragmentShader:`
        varying float coverage;
        void main(){gl_FragColor=vec4(coverage,0.,0.,1.);}`,
    }));
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.waterUniforms={wakeMap,wakeMask:{value:this.target.texture},wakeMaskActive:{value:0},wakeLight:{value:0}};
    geometry.setAttribute('position',new T.BufferAttribute(this.ribbons.positions,3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('foam',new T.BufferAttribute(this.ribbons.foam,1).setUsage(T.DynamicDrawUsage));
    geometry.setIndex(new T.BufferAttribute(this.ribbons.indices,1).setUsage(T.DynamicDrawUsage));
    geometry.setDrawRange(0,0);
  }

  get geometry(){return this.mesh.geometry;}

  update(s,sea,underwater,light){
    const count=underwater?0:this.ribbons.update(s,sea);
    const g=this.geometry;
    g.setDrawRange(0,count);
    this.mesh.visible=count>0;
    const {wakeMaskActive,wakeMap,wakeLight}=this.waterUniforms;
    wakeMaskActive.value=0;
    wakeLight.value=underwater||!s.wake?.length?0:light;
    if(!this.mesh.visible)return;
    // Keep the texel grid stationary in the world as the boat moves.
    const cells=texels/span;
    wakeMap.value.set(Math.round(s.x*cells)/cells,Math.round(-s.y*cells)/cells,1/span);
    // Each connected row ends with its highest vertex index, even when
    // earlier strips were disconnected. Omit the unused buffer tails.
    const vertices=g.index.array[count-1]+1;
    uploadPrefix(g.index,count);
    uploadPrefix(g.attributes.position,vertices);
    uploadPrefix(g.attributes.foam,vertices);
  }

  drawMask(renderer,camera){
    if(!this.mesh.visible)return;
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(this.background);
    try{
      renderer.setRenderTarget(this.target);
      renderer.setClearColor(0,0);
      renderer.render(this.mesh,camera);
      this.waterUniforms.wakeMaskActive.value=1;
    }finally{
      renderer.setRenderTarget(previous);
      renderer.setClearColor(this.background,alpha);
    }
  }
}
