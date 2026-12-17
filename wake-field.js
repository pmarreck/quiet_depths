import {renderMath} from './render-math-elm.js';

const capacity=renderMath({operation:'wakeRibbons',kind:'pulseCapacity'});

// Each scene shares one upload between the water, foam and hull materials.
export class WakeField {
  uniforms={
    wakeCount:{value:0},
    wakeBounds:{value:new Float32Array(4)},
    wakeSources:{value:new Float32Array(4*capacity)},
    wakeAxes:{value:new Float32Array(4*capacity)},
  };

  update(wake,time){
    const {wakeCount,wakeSources,wakeAxes}=this.uniforms;
    wakeCount.value=0;
    if(!wake?.length)return;
    const {sources,axes}=renderMath({operation:'wakeRibbons',kind:'pulses',wake,time});
    wakeSources.value.set(sources);
    wakeAxes.value.set(axes);
    wakeCount.value=sources.length/4;
    // In the local frame |along| < 1/axis.w and the two arms reach at
    // most radius + wedge*|along| + 1/axis.z across. The sum bounds either
    // world axis at any heading. Pad by a meter for shader rounding.
    let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity;
    for(let i=0;i<sources.length;i+=4){
      const reach=sources[i+2]+1/axes[i+2]+1.36/axes[i+3]+1;
      left=Math.min(left,sources[i]-reach);
      bottom=Math.min(bottom,sources[i+1]-reach);
      right=Math.max(right,sources[i]+reach);
      top=Math.max(top,sources[i+1]+reach);
    }
    if(sources.length)this.uniforms.wakeBounds.value.set([left,bottom,right,top]);
  }
}

// Height, east slope and north slope of Sim.WakeField's compact packets.
// Each source is (east, north, spread, amplitude). Each axis holds the
// starboard unit vector and the two reciprocal support lengths.
export const WAKE_GLSL=`
uniform int wakeCount;
uniform vec4 wakeBounds;
uniform vec4 wakeSources[${capacity}],wakeAxes[${capacity}];
vec3 wakeSample(vec2 point){
 if(wakeCount==0||any(lessThan(point,wakeBounds.xy))||any(greaterThan(point,wakeBounds.zw)))return vec3(0.);
 vec3 result=vec3(0.);
 for(int i=0;i<wakeCount;i++){
  vec4 s=wakeSources[i],axis=wakeAxes[i];
  vec2 d=point-s.xy,forward=vec2(-axis.y,axis.x);
  float along=dot(d,forward);
  float v=along*axis.w;
  if(abs(v)>=1.)continue;
  const float wedge=.3535533905932738;
  float radius=s.z-wedge*along;
  vec2 u=(dot(d,axis.xy)+vec2(-radius,radius))*axis.z;
  vec2 square=u*u;
  vec2 window=max(vec2(0.),1.-square);
  vec2 h=window*window*(1.-7.*square);
  vec2 du=-6.*u*window*(3.-7.*square);
  float w=1.-v*v;
  float rise=s.w*(h.x+h.y)*w;
  result.x+=rise*w;
  vec2 slopes=s.w*w*w*axis.z*du;
  result.yz+=axis.xy*(slopes.x+slopes.y)+forward*(wedge*(slopes.x-slopes.y)-4.*v*rise*axis.w);
 }
 if(abs(result.x)>1.)return vec3(sign(result.x),0.,0.);
 return result;
}`;
