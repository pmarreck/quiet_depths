import {SEA_SAMPLE_GLSL} from './sea-shading.js';

export const waterVertex=`
uniform float time;uniform vec2 origin;uniform float waveScale;uniform float wavePhase;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vSlope;
${SEA_SAMPLE_GLSL}
void main(){vec3 p=position;vec3 sea=seaSample(p.xy+origin);p.z=sea.x;vec4 world=modelMatrix*vec4(p,1.);vWorld=world.xyz;vSlope=sea.yz;vNormal=normalize(vec3(-sea.y,1.,sea.z));gl_Position=projectionMatrix*viewMatrix*world;}`;
export const waterFragment=`
uniform float time;uniform vec3 sunDir;uniform float underwater;uniform float daylight;uniform float cloud;uniform float twilight;uniform float waveScale;uniform float wavePhase;uniform vec3 fogColor;uniform float fogDensity;uniform float flash;
uniform float underwaterSun;uniform vec3 moonDir;uniform float moonLight;uniform float clearLight;uniform float wind;
varying vec3 vWorld;varying vec3 vNormal;
varying vec2 vSlope;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
float waveFocus(vec2 p){
 float phase=wavePhase*1.6;
 float a=sin(dot(p,vec2(.53,.19))+phase+sin(p.y*.24)*.8);
 float b=sin(dot(p,vec2(-.33,.71))-phase*.68);
 return 1.-smoothstep(.04,.42,abs(a+.65*b));
}
vec3 underside(vec3 view,vec3 normal){
 float distanceToSurface=length(cameraPosition-vWorld);
 // Snell's window: the sky is visible inside a cone about 49 degrees
 // from the downward-facing surface normal.
 float window=smoothstep(.60,.72,dot(view,-normal));
 float swell=.65+.35*sin(dot(normal.xz,vec2(23.,35.))+vWorld.y*1.4);
 float ripple=sin(dot(vWorld.xz,vec2(.36,.82))+sin(vWorld.x*.71-time)*1.4-time*1.25);
 float exposure=daylight*(1.-.53*cloud);
 vec3 ceiling=mix(vec3(.034,.15,.23),vec3(.20,.49,.66),window);
 ceiling=vec3(.003,.009,.020)+ceiling*exposure*swell*(.87+.13*ripple);
 float visibleThroughWater=exp(-distanceToSurface*.023-pow(distanceToSurface*fogDensity,2.));
 vec3 color=mix(fogColor,ceiling,visibleThroughWater);
 if(underwaterSun>.01){
  vec3 sunRay=refract(-sunDir,vec3(0.,1.,0.),1./1.333);
  float shafts=0.;
  for(int i=0;i<3;i++){
   float fraction=(float(i)+.5)/3.;
   vec3 point=mix(cameraPosition,vWorld,fraction);
   vec2 source=point.xz+sunRay.xz*(min(point.y,0.)/max(-sunRay.y,.2));
   float path=-min(point.y,0.)/max(-sunRay.y,.2)+fraction*distanceToSurface;
   shafts+=waveFocus(source)*exp(-.045*path);
  }
  float surfaceGlints=waveFocus(vWorld.xz*1.8)*window*visibleThroughWater;
  color+=vec3(.045,.21,.31)*underwaterSun*(shafts*.48*(1.-exp(-distanceToSurface*.15))+.38*surfaceGlints);
 }
 return color+vec3(.05,.13,.24)*flash;
}
float breakingFoam(float whitecaps,float dist){
 if(whitecaps<=0.)return 0.;
 vec2 p=vWorld.xz;
 // White water starts on the steep face just below the top and washes leeward.
 float crest=smoothstep(.38,1.48,vWorld.y/max(waveScale,.1));
 float steep=smoothstep(mix(.23,.06,whitecaps),mix(.39,.21,whitecaps),vSlope.x);
 float windTime=time*wind*.066;
 float foam=smoothstep(.28,.77,noise(vec2((p.x+windTime)*.60,p.y*.49)));
 float streak=smoothstep(.54,.81,noise(vec2((p.x+windTime*1.7)*.09+.36*foam,p.y*1.13+.63*foam)));
 float details=1.-smoothstep(40.,400.,dist);
 return whitecaps*crest*(steep*mix(.60,foam,details)*.78+streak*foam*details*.26);
}
void main(){
 vec3 V=normalize(cameraPosition-vWorld),N=normalize(vNormal);
 float dist=length(cameraPosition-vWorld);
 float whitecaps=smoothstep(17.,63.,wind);
 float chop=mix(.45,1.95,whitecaps)*(1.-smoothstep(55.,700.,dist));
 N.x+=chop*(sin(vWorld.x*.64+vWorld.z*.25+time*2.6)*.055+(noise(vWorld.xz*.85+vec2(time*.26,0.))-.5)*.14);
 N.z+=chop*sin(vWorld.z*.52-vWorld.x*.27-time*2.2)*.062;
 N=normalize(N);
 if(underwater>.5){gl_FragColor=linearToOutputTexel(vec4(underside(V,N),1.));return;}
 float fres=pow(1.-max(dot(V,N),0.),3.);
 float spec=pow(max(dot(reflect(-sunDir,N),V),0.),mix(90.,64.,whitecaps));
 vec3 deep=mix(vec3(.005,.014,.026),mix(vec3(.025,.16,.23),vec3(.035,.10,.13),cloud),daylight);
 vec3 reflection=mix(vec3(.025,.05,.085),mix(vec3(.43,.60,.72),vec3(.27,.34,.39),cloud),daylight);
 vec3 col=mix(deep,reflection,fres*.85);
 col+=vec3(1.,.69,.35)*spec*daylight*clearLight*step(0.,sunDir.y);
 float silver=pow(max(dot(reflect(-moonDir,N),V),0.),78.);
 col+=vec3(.62,.72,.96)*silver*moonLight;
 col+=vec3(.2,.075,.025)*twilight*pow(fres,2.)*.4;
 float foam=breakingFoam(whitecaps,dist);
 col=mix(col,mix(vec3(.07,.11,.14),vec3(.77,.87,.90),daylight),foam);
 col=mix(col,fogColor,1.-exp(-pow(dist*fogDensity,2.)));
 col+=vec3(.32,.43,.6)*flash;
 gl_FragColor=vec4(col,1.);
}`;
