import {SEA_SAMPLE_GLSL} from './sea-shading.js';

const vertex = `
uniform float time;uniform float waveScale;uniform float wavePhase;uniform float waveSpeed;uniform float wind;
uniform vec2 sprayOrigin;
attribute vec2 grain;
varying float opacity;
${SEA_SAMPLE_GLSL}
void main(){
  float age=fract(grain.x+time*.62), life=1.-age;
  float winds=smoothstep(25.,76.,wind);
  vec2 start=sprayOrigin+position.xz;
  // A particle was lifted off the wave at the start of its own short life.
  vec3 sea=seaSampleAt(start,wavePhase-age*waveSpeed/.62);
  float face=smoothstep(.11,.34,sea.y)*smoothstep(.65,1.45,sea.x/max(waveScale,.1));
  vec3 point=vec3(start.x-(3.+winds*9.)*age,sea.x+sin(age*2.7)*(.7+1.8*winds),-start.y);
  point.z+=(grain.y-.5)*5.*age;
  vec4 view=modelViewMatrix*vec4(point,1.);
  float edge=1.-smoothstep(58.,104.,length(point.xz-cameraPosition.xz));
  gl_Position=projectionMatrix*view;
  gl_PointSize=clamp((58.+grain.y*55.)/max(2.,-view.z),1.,12.);
  opacity=face*winds*edge*life*smoothstep(0.,.18,age)*.34;
}`;

const fragment = `
uniform float daylight;uniform float flash;
varying float opacity;
void main(){
  vec2 p=(gl_PointCoord-.5)*vec2(1.1,2.5);
  float alpha=(1.-smoothstep(.07,.53,length(p)))*opacity;
  gl_FragColor=vec4(mix(vec3(.16,.22,.26),vec3(.83,.91,.95),daylight)+flash*.36,alpha);
}`;

/** Wind tears drifting drops from the steep faces of the same waves we draw. */
export function createSpindrift(T, waterUniforms) {
  const positions=[], grains=[], width=54, span=220;
  for(let row=0;row<width;row++)for(let column=0;column<width;column++){
    const i=row*width+column;
    const a=(i*1259%2917)/2917,b=(i*2333%2909)/2909;
    positions.push((column+a)*span/width-span/2,0,(row+b)*span/width-span/2);
    grains.push(a,b);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('grain',new T.Float32BufferAttribute(grains,2));
  const origin={value:new T.Vector2()};
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,
    uniforms:{...waterUniforms,sprayOrigin:origin}});
  const points=new T.Points(geometry,material);
  points.name='Spindrift';
  points.frustumCulled=false;
  points.visible=false;
  return {points, update(camera, submerged){
    points.visible=!submerged&&waterUniforms.wind.value>25;
    if(points.visible)origin.value.set(Math.floor(camera.x/11)*11,Math.floor(-camera.z/11)*11);
  }};
}
