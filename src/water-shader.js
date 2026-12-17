import {skyLight} from './sky-shader.js';
import {WAKE_GLSL} from './wake-field.js';
import {SEA_SAMPLE_GLSL} from './sea-shading.js';

export const waterVertex=`
uniform float time;uniform vec2 origin;uniform float waveScale;uniform float wavePhase;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vSlope;
varying vec3 vWake;
${SEA_SAMPLE_GLSL}
${WAKE_GLSL}
void main(){
 vec3 p=position;
 vec3 wake=wakeSample(p.xy+origin);
 vec3 sea=seaSample(p.xy+origin)+wake;
 p.z=sea.x;
 vec4 world=modelMatrix*vec4(p,1.);
 vWorld=world.xyz;
 vWake=wake;
 vSlope=sea.yz;
 vNormal=normalize(vec3(-sea.y,1.,sea.z));
 gl_Position=projectionMatrix*viewMatrix*world;
}`;
export const waterFragment=`
uniform float time;uniform vec3 sunDir;uniform float underwater;uniform float daylight;uniform float cloud;uniform float twilight;uniform float waveScale;uniform float wavePhase;uniform vec3 fogColor;uniform float fogDensity;uniform float flash;
uniform float underwaterSun;uniform vec3 moonDir;uniform float moonLight;uniform float clearLight;uniform float wind;
varying vec3 vWorld;varying vec3 vNormal;
varying vec2 vSlope;
varying vec3 vWake;
uniform float wakeLight,wakeMaskActive;
uniform sampler2D wakeMask;
uniform vec3 wakeMap;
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
// Sparse directional Fourier bands and displacement gradients adapted from
// Algis et al., Arc Blanc, section 3. https://jcgt.org/published/0014/01/05/
${skyLight}

// Four traveling Fourier modes. k in rad/m, time in patrol seconds.
// Derivatives of horizontal displacement form a symmetric 2x2 matrix.
// Its entries are stored as (xx, xz, zz), in world east/south axes.
void band(vec4 kx,vec4 kz,vec4 seed,float energy,inout vec2 pos,inout vec2 slope,inout vec3 compression){
 vec4 k=sqrt(kx*kx+kz*kz);
 vec4 x=kx/k,z=kz/k;
 vec4 angle=pos.x*kx+pos.y*kz;
 // Gradually remove waves too small to resolve along either screen axis.
 vec4 base=vWorld.x*kx+vWorld.z*kz;
 vec4 spread=max(abs(dFdx(base)),abs(dFdy(base)));
 vec4 strength=energy*(1.-smoothstep(.83,3.14,spread));
 angle+=seed+sqrt(9.80665*k)*time;
 vec4 rise=cos(angle)*strength;
 vec4 squeeze=sin(angle)*strength;
 slope+=vec2(dot(x,rise),dot(z,rise));
 pos-=1.3*vec2(dot(x,rise/k),dot(z,rise/k));
 compression+=vec3(dot(x*x,squeeze),dot(x*z,squeeze),dot(z*z,squeeze));
}

vec3 detailNormal(float breeze,out float folding){
 vec2 pos=vWorld.xz-vec2(vSlope.x,-vSlope.y)*6.;
 vec2 slope=vec2(0.);
 vec3 squeeze=vec3(0.);
 // Nonoverlapping bands above the last simulated component (0.31 rad/m).
 // Prevailing wind drives waves to the west. Longer waves travel faster.
 band(vec4(.38,.44,.58,.61),vec4(-.055,.206,-.30,.4),vec4(2.3,1.2,4.1,.86),mix(.012,.048,breeze),pos,slope,squeeze);
 band(vec4(.86,.69,1.18,1.32),vec4(.19,-.76,.47,-.62),vec4(1.28,4.72,2.56,5.42),mix(.018,.052,breeze),pos,slope,squeeze);
 band(vec4(1.66,1.83,1.42,2.9),vec4(-.33,1.11,-2.08,.37),vec4(3.96,2.66,5.05,.6),mix(.023,.048,breeze),pos,slope,squeeze);
 band(vec4(3.24,2.9,4.52,3.55),vec4(-.88,2.8,-2.25,4.68),vec4(.7,2.8,5.76,2.01),mix(.025,.045,breeze),pos,slope,squeeze);
 band(vec4(6.2,7.85,5.43,10.9),vec4(2.94,-1.9,-8.38,4.72),vec4(1.7,4.75,3.15,.31),mix(.021,.037,breeze),pos,slope,squeeze);
 band(vec4(12.2,8.8,19.72,16.55),vec4(-5.6,13.92,4.3,-17.86),vec4(2.17,.81,5.6,2.85),mix(.02,.034,breeze),pos,slope,squeeze);
 band(vec4(26.2,27.4,17.6,49.),vec4(13.1,-19.3,36.7,-6.74),vec4(3.28,1.1,4.5,5.23),mix(.019,.03,breeze),pos,slope,squeeze);
 // Inverse transpose of the horizontal map sharpens crests in the lighting only.
 squeeze*=1.36;
 vec2 diagonal=1.-squeeze.xz;
 float area=diagonal.x*diagonal.y-squeeze.y*squeeze.y;
 folding=1.-area;
 vec2 sharp=(diagonal.yx*slope+squeeze.y*slope.yx)/max(.34,area);
 return normalize(vec3(-vSlope.x-sharp.x,1.,vSlope.y-sharp.y));
}

// Approximate the silhouette in the water with two soft ellipsoids.
// Work in the boat's local axes so reflection follows its heave and roll.
uniform mat4 boat;
uniform float hullEta;
float silhouette(vec3 p,vec3 ray,vec3 radius){
 p/=radius;
 ray/=radius;
 float t=max(0.,-dot(p,ray)/dot(ray,ray));
 vec3 nearest=p+t*ray;
 float blur=.18+.016*t;
 return (1.-smoothstep(1.-blur,1.+blur,length(nearest)))*(1.-smoothstep(24.,100.,t));
}
float hullReflection(vec3 ray){
 vec3 local=(vWorld-boat[3].xyz)*mat3(boat);
 if(dot(local,local)>14400.||boat[3].y< -18.)return 0.;
 vec3 r=ray*mat3(boat);
 float hull=silhouette(local+vec3(0.,0.,3.),r,vec3(5.3,5.3,31.));
 float sail=silhouette(local-vec3(0.,7.5,-5.),r,vec3(2.4,5.9,5.6));
 return max(hull,sail)*smoothstep(-.04,.065,ray.y)*(1.-smoothstep(88.,120.,length(local)));
}

// Follow a transmitted ray into the hull's local frame. The spindle has
// a full midsection, a shorter bow and a long taper aft. Depth softens the
// outline and the distance through water determines the loss of contrast.
float immersedShape(vec3 p,vec3 ray,vec3 radius){
 vec3 q=p/radius,r=ray/radius;
 float inverse=1./dot(r,r);
 float t=max(0.,-dot(q,r)*inverse);
 vec3 nearest=q+t*r;
 float d=dot(nearest,nearest);
 float path=max(0.,t-sqrt(max(0.,1.-d)*inverse));
 float blur=.045+.023*path;
 return (1.-smoothstep(1.-blur,1.+blur,d))*exp(-.055*path);
}
float submergedHull(vec3 view,vec3 normal){
 vec3 offset=vWorld-boat[3].xyz;
 if(hullEta<=0.||offset.y>=15.||dot(offset,offset)>4096.)return 0.;
 // Small ripples scatter light. The larger waves carry the silhouette.
 vec3 n=normalize(mix(normal,normalize(vNormal),.22));
 float facing=dot(view,n);
 if(facing<=0.)return 0.;
 vec3 ray=refract(-view,n,hullEta)*mat3(boat);
 vec3 p=offset*mat3(boat);
 float bow=immersedShape(p+vec3(0.,0.,12.),ray,vec3(5.,5.,20.5));
 float stern=immersedShape(p-vec3(0.,0.,3.),ray,vec3(5.,5.,28.));
 float sail=immersedShape(p-vec3(0.,8.,-5.),ray,vec3(2.1,5.,5.25));
 float visibility=(1.-smoothstep(9.,15.,offset.y))*smoothstep(.03,.32,facing);
 return max(sail,max(bow,stern))*visibility*mix(.34,.88,daylight);
}

// The moving wake supplies the breaking crest and its steep shoulders.
// The mask fills the live bow and fine mast cuts between the grid samples.
float wakeFroth(float folding,float dist){
 if(wakeLight<=0.)return 0.;
 // Filter bubble scales below the pixel footprint at grazing angles.
 float pixel=max(length(dFdx(vWorld.xz)),length(dFdy(vWorld.xz)));
 if(dist>440.)return 0.;
 vec2 offset=(vWorld.xz-wakeMap.xy)*wakeMap.z;
 float edge=max(abs(offset.x),abs(offset.y));
 float hint=0.;
 if(wakeMaskActive>.5&&edge<.5){
  hint=texture2D(wakeMask,.5+offset).r*(1.-smoothstep(.39,.5,edge));
 }
 float face=length(vWake.yz);
 float crest=sqrt(max(0.,vWake.x+.24*face));
 float skirt=sqrt(abs(vWake.x)+.48*face);
 float energy=1.04*crest+.28*skirt;
 if(energy+hint<.015)return 0.;
 // World-anchored, moving patches. Large eddies tear holes in the crest,
 // leaving a lace of bubbles that dissolves into the surrounding water.
 vec2 p=vWorld.xz+vec2(.08+wind*.004,-.045)*time;
 vec2 curl=vec2(noise(p*.45+time*.08),noise(p*.52-vec2(time*.09,0.)))-.5;
 vec2 churn=p+curl*1.35+vWake.yz*.65;
 float holes=noise(churn*1.55+vec2(.06,.19)*time);
 float bubbles=mix(noise(churn*3.6+curl*.86),.5,smoothstep(.09,.3,pixel));
 float grain=mix(noise(churn*9.1-vec2(.24,.05)*time),.5,smoothstep(.04,.14,pixel));
 float froth=energy*(.81+1.21*curl.x+.22*folding)+hint*(.5-.35*energy);
 float lace=1.-smoothstep(.02,.15,abs(holes-.52));
 float dense=smoothstep(.26,.72,froth+.65*(holes-.5)+.3*(bubbles-.5))*smoothstep(.015,.16,energy+hint);
 float flecks=smoothstep(.045,.44,froth)*(.32*lace+.68*smoothstep(.34,.81,bubbles+.5*(grain-.5)));
 return min(.97,dense*(.17+.48*grain+.33*bubbles)+.52*flecks)*(1.-smoothstep(250.,440.,dist));
}

float breakingFoam(float whitecaps,float dist,float folding){
 if(whitecaps<=0.)return 0.;
 vec2 p=vWorld.xz;
 float crest=smoothstep(.18,1.3,vWorld.y/max(waveScale,.1));
 float steep=smoothstep(.016,.24,vSlope.x);
 float windTime=time*wind*.066;
 float foam=noise(vec2((p.x+windTime)*.60,p.y*.49));
 float streak=noise(vec2((p.x+windTime*1.7)*.09+.36*foam,p.y*1.13+.63*foam));
 float details=1.-smoothstep(45.,350.,dist);
 float broken=folding+.28*steep+.16*crest+.17*(foam-.5);
 float crushed=smoothstep(.23,.52,broken);
 return whitecaps*min(1.,crushed*mix(.18,1.,crest)*(.59+.48*foam)+crest*steep*(.12+.49*streak*foam*details));
}

void main(){
 vec3 V=normalize(cameraPosition-vWorld),N=normalize(vNormal);
 float dist=length(cameraPosition-vWorld);
 float whitecaps=smoothstep(17.,63.,wind);
 if(underwater>.5){
  float chop=mix(.45,1.95,whitecaps)*(1.-smoothstep(55.,700.,dist));
  N.x+=chop*(sin(vWorld.x*.64+vWorld.z*.25+time*2.6)*.055+(noise(vWorld.xz*.85+vec2(time*.26,0.))-.5)*.14);
  N.z+=chop*sin(vWorld.z*.52-vWorld.x*.27-time*2.2)*.062;
  gl_FragColor=linearToOutputTexel(vec4(underside(V,normalize(N)),1.));return;
 }
 float folding;
 float breeze=smoothstep(3.,52.,wind);
 N=detailNormal(breeze,folding);
 vec3 R=reflect(-V,N);
 float facing=clamp(dot(V,N),0.,1.);
 float fres=.0204+.9796*pow(1.-facing,5.);
 vec3 deep=mix(vec3(.003,.012,.023),mix(vec3(.017,.137,.196),vec3(.044,.111,.147),cloud),daylight);
 float crest=smoothstep(-.24,1.7,vWorld.y/max(.1,waveScale)+folding);
 deep+=vec3(.005,.146,.147)*daylight*crest*(.48+.52*clearLight);
 // Aerated water scatters more light at the wake crest, less in its trough.
 deep*=1.-.32*smoothstep(.0,.12,-vWake.x);
 deep+=vec3(.045,.19,.16)*daylight*smoothstep(.015,.3,vWake.x);
 deep*=1.-submergedHull(V,N);
 float transmission;
 vec3 sky=skyRadiance(R,transmission);
 // Grazing reflections of another wave are darker than the sky.
 float visible=smoothstep(-.16,.09,R.y);
 float weight=fres*mix(.07,1.,visible)*mix(1.,.82,breeze);
 vec3 col=sqrt(mix(deep*deep,sky*sky,weight));
 float sun=clamp(dot(R,sunDir),0.,1.);
 float moon=clamp(dot(R,moonDir),0.,1.);
 float glare=.14*pow(sun,110.)+2.25*pow(sun,2150.);
 col+=mix(vec3(1.,.92,.75),vec3(1.,.58,.23),twilight)*glare*clearLight*transmission*step(-.013,sunDir.y)*visible;
 col+=vec3(.62,.72,.96)*(.42*pow(moon,130.)+1.8*pow(moon,1600.))*moonLight*visible*transmission;
 col*=1.-.84*hullReflection(R);
 float foam=breakingFoam(whitecaps,dist,folding);
 col=mix(col,mix(vec3(.07,.11,.14),vec3(.80,.88,.92),daylight),foam);
 float froth=wakeFroth(folding,dist);
 vec3 spume=vec3(.84,.94,.98)*min(1.,wakeLight*(.78+.36*daylight));
 col=mix(col,max(col,spume),froth);
 vec3 haze=mix(fogColor,vec3(.61,.66,.65),mist*.76);
 col=mix(col,haze,1.-exp(-pow(dist*fogDensity,2.)));
 col+=vec3(.32,.43,.6)*flash;
 gl_FragColor=vec4(col,1.);
}`;
