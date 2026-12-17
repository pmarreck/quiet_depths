// Common radiance for the dome and the ocean. The two surfaces use the
// same direction, layer motion and occlusion across the azimuth seam.
export const skyLight=`
uniform sampler2D cloudsA,cloudsB,cloudNoise;
uniform vec3 cloudShiftA,cloudShiftB;
uniform float cloudMix,mist;
vec2 skyUV(vec3 d,vec3 shift){
 // Reproject onto the mean cloud deck as the eye and the air move.
 d=normalize(d+shift*d.y/mix(1.32,.83,smoothstep(.18,1.,cloud)));
 float h=asin(clamp(d.y,0.,1.))*.63661977;
 return vec2(.5+atan(d.x,d.z)*.159154943,(sqrt(.3025+1.8*h)-.55)/.9);
}
vec4 cloudSample(sampler2D atlas,vec2 uv){
 #ifdef SKY_DOME
 // A small tent filter suppresses the integration dither in magnified
 // views. The ocean already breaks up reflections at the scale of a pixel.
 vec2 r=.61/vec2(textureSize(atlas,0));
 return .25*(texture2D(atlas,uv+r)+texture2D(atlas,uv-r)+
             texture2D(atlas,uv+vec2(r.x,-r.y))+texture2D(atlas,uv+vec2(-r.x,r.y)));
 #else
 return texture2D(atlas,uv);
 #endif
}
vec4 cloudLayer(vec3 d){
 if(cloud<=0.||d.y<.01)return vec4(0.);
 vec4 a=cloudSample(cloudsA,skyUV(d,cloudShiftA));
 if(cloudMix>0.)a=mix(a,cloudSample(cloudsB,skyUV(d,cloudShiftB)),cloudMix);
 return a;
}
vec3 skyRadiance(vec3 d,out float transmission){
 float h=clamp(d.y,0.,1.);
 float alignment=clamp(dot(d,sunDir),0.,1.);
 float lunar=clamp(dot(d,moonDir),0.,1.);
 float gray=smoothstep(.19,1.,cloud);
 float low=1.-smoothstep(.01,.48,sunDir.y);
 float gold=low*smoothstep(-.19,.01,sunDir.y);
 float dusk=1.-smoothstep(-.16,.065,sunDir.y);
 float glow=gold*(.18+.82*pow(alignment,4.));
 float back=pow(alignment,22.);
 vec3 zenith=mix(vec3(.006,.014,.042),vec3(.094,.309,.602),daylight);
 vec3 rim=mix(vec3(.056,.087,.15),vec3(.74,.835,.9),daylight);
 zenith=mix(zenith,vec3(.222,.224,.38),gold*.73);
 rim=mix(rim,vec3(1.,.58,.32),gold*.82);
 vec3 sky=mix(rim,zenith,1.-exp(-3.9*h));
 sky+=vec3(.35,.18,.075)*glow*exp(-h*2.5);
 sky+=vec3(.8,.74,.58)*daylight*(.19*back+.43*pow(alignment,310.));
 sky+=vec3(.19,.26,.38)*moonLight*pow(lunar,65.);
 sky=mix(sky,mix(vec3(.032,.057,.09),vec3(.45,.54,.62),daylight),gray*.67);

 // Thin, stretched veils of ice above the lower cloud deck.
 vec2 high=d.xz/(.18+h)*.115+vec2(.00054,.00008)*time;
 high.y+=.09*texture2D(cloudNoise,high).r;
 float veilNoise=texture2D(cloudNoise,high*vec2(.8,3.5)).r;
 float ice=smoothstep(.54,.82,veilNoise)*(.16+.22*back)*smoothstep(.04,.26,h);
 sky=mix(sky,vec3(1.,.947,.91)-vec3(.04,.24,.38)*gold,ice*daylight);
 vec4 layer=cloudLayer(d);
 vec3 base=mix(vec3(.035,.051,.09),vec3(.335,.375,.459),daylight);
 base=mix(base,vec3(.29,.23,.33),gold*.8);
 vec3 ambient=base*layer.a+mix(vec3(.045,.075,.13),vec3(.29,.314,.327),daylight)*layer.g;
 vec3 lit=mix(vec3(.93,.80,.585),vec3(1.,.624,.314),gold);
 float sunStrength=smoothstep(-.15,.025,sunDir.y);
 vec3 light=lit*sunStrength*(.87+.33*back+.91*pow(alignment,165.));
 light+=vec3(.25,.32,.44)*moonLight*dusk*(.58+.76*pow(lunar,18.));
 vec3 color=ambient+light*layer.r;
 color*=1.-gray*.23-.27*smoothstep(.82,1.,cloud);
 float haze=layer.b/max(.001,layer.a);
 color=mix(color,sky*layer.a,haze);
 transmission=1.-layer.a;
 vec3 result=sky*transmission+color;
 #ifdef SKY_DOME
 // Light shafts fan out from breaks in a backlit bank. Sample angular
 // coverage toward the sun, wrapping across the panorama seam.
 if(alignment>.76&&cloud>0.&&sunStrength>.01){
  vec2 here=skyUV(d,cloudShiftA),toward=skyUV(sunDir,cloudShiftA)-here;
  toward.x-=floor(toward.x+.5);
  float shadow=0.;
  for(int i=1;i<=9;i++){
   vec2 at=here+toward*(float(i)*.098);
   float shade=texture2D(cloudsA,at).a;
   if(cloudMix>0.)shade=mix(shade,texture2D(cloudsB,at).a,cloudMix);
   shadow+=shade/9.;
  }
  float shafts=smoothstep(.76,1.,alignment)*sunStrength*(1.-gray)*(.11+.23*gold);
  result+=lit*shafts*(.54-shadow)*(.54+.46*transmission);
 }
 #endif
 float veil=mist*(1.-smoothstep(.02,.46,h))*.95;
 transmission*=1.-veil;
 return mix(result,mix(vec3(.065,.095,.14),vec3(.65,.7,.69),daylight),veil);
}`;

export const skyFragment=`
#define SKY_DOME
varying vec3 vPos;
uniform float time,daylight,cloud,flash,lunarCos,clearLight,moonLight,starTime;
uniform vec3 strikeDir,sunDir,moonDir;
uniform sampler2D moonMap;
${skyLight}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec3 d=normalize(vPos);
 float h=max(d.y,0.);
 float transmission;
 vec3 col=skyRadiance(d,transmission);
 float sunDot=clamp(dot(d,sunDir),0.,1.);
 float disk=smoothstep(.99988,.99994,sunDot)*smoothstep(-.025,.01,sunDir.y);
 col+=vec3(1.,.91,.66)*disk*transmission*(1.-smoothstep(.74,1.,cloud));
vec2 stars=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*380.;vec2 cell=floor(stars);float seed=hash(cell);
float star=step(.9977,seed)*(1.-smoothstep(.13,.53,length(fract(stars)-.5)));
col+=transmission*vec3(.38,.48,.63)*star*(1.-daylight)*smoothstep(.02,.3,h)*clearLight*(.96+.04*sin(starTime*.30+seed*3000.));
float alignment=dot(d,moonDir);
if(alignment>.99983 && d.y>0.){
 vec3 disc=(d-alignment*moonDir)/.016;
 float r2=dot(disc,disc),rim=1.-smoothstep(.88,1.,r2);
 float facing=sqrt(max(0.,1.-r2));
 vec3 north=abs(moonDir.y)>.999?vec3(0.,0.,1.):vec3(0.,1.,0.);
 vec3 east=normalize(cross(north,moonDir));
 vec3 localUp=cross(moonDir,east);
 vec2 lunarUV=vec2(.5+atan(dot(disc,east),max(.0001,facing))/6.2831853,.5+asin(clamp(dot(disc,localUp),-1.,1.))/3.1415927);
 vec3 albedo=mix(vec3(.36),vec3(1.44),texture2D(moonMap,lunarUV).rgb);
 vec3 towardSun=sunDir-dot(sunDir,moonDir)*moonDir;
 float normalLight=dot(disc,towardSun/max(.0001,length(towardSun)))*sqrt(max(0.,1.-lunarCos*lunarCos))-facing*lunarCos;
 col+=transmission*vec3(.72,.79,.94)*albedo*rim*smoothstep(-.035,.035,normalLight)*clearLight*(1.-.6*daylight);
}
 float bolt=pow(max(0.,dot(d,strikeDir)),80.);
 col+=vec3(.7,.8,1.)*flash*(.13+.83*(1.-transmission)+bolt*cloud);
 gl_FragColor=vec4(col,1.);
}`;
