// Integrate from the cloud base toward the top, in kilometers. The panorama
// stores premultiplied direct and ambient light, aerial haze and opacity.
// The final palette, sun disk, moon, stars and lightning stay at screen resolution.
export const marchClouds=`
varying vec2 uvSky;
uniform highp sampler3D billows;
uniform sampler2D cloudNoise;
uniform vec3 eye, lightDir;
uniform float cloud, phase, shear;
const float pi=3.14159265359;

float field(vec3 p,bool detail){
 float gray=smoothstep(.18,1.,cloud);
 float h=(p.y-mix(.83,.44,gray))/mix(2.45,1.85,gray);
 if(h<0.||h>1.)return 0.;
 // Stronger flow aloft pulls the cap to leeward. The broad weather map
 // leaves open sea between groups of vertically growing cells.
 p.x+=shear*h;
 float bank=texture2D(cloudNoise,p.xz*.039).r;
 vec3 q=p*vec3(.121,.142,.121);
 vec2 churn=texture(billows,p*.285+vec3(0.,-phase*.001,0.)).rg-.6;
 q.xz+=churn*.055;
 q.y+=churn.x*.045;
 float lobe=texture(billows,q).r;
 float shape=1.03*(bank-.49)+lobe-.769+.316*gray;
 shape-=.245*h*h+.32*(1.-smoothstep(0.,.135,h));
 if(detail&&shape>-.085){
  vec2 wisps=texture(billows,p*.46+vec3(0.,-phase*.0017,0.)).rg;
  shape+=.218*(wisps.r-.61)+.127*(wisps.g-.61);
  shape+=.103*(texture(billows,p*1.74+vec3(phase*.002,0.,0.)).g-.61);
 }
 return smoothstep(-.052,.105,shape)*smoothstep(0.,.07,h)*(1.-smoothstep(.8,1.,h));
}

float sunlight(vec3 p){
 // A nearby billow casts a sharper shadow than the rest of the bank.
 float depth=.15*field(p+.095*lightDir,true)
            +.31*field(p+.32*lightDir,false)
            +.64*field(p+.79*lightDir,false)
            +1.12*field(p+1.61*lightDir,false);
 return .79*exp(-6.*depth)+.21*exp(-1.55*depth);
}

void main(){
 float az=(uvSky.x-.5)*2.*pi;
 float elevation=(.55+.45*uvSky.y)*uvSky.y*pi*.5;
 vec3 d=vec3(sin(az)*cos(elevation),sin(elevation),cos(az)*cos(elevation));
 float gray=smoothstep(.18,1.,cloud);
 float base=mix(.83,.44,gray);
 float lo=max(0.,(base-eye.y)/d.y);
 float hi=min(30.,(base+mix(2.45,1.85,gray)-eye.y)/d.y);
 if(lo>=hi){gl_FragColor=vec4(0.);return;}
 // Progressively lengthen the interval in the distance. Offset each ray
 // within its intervals to break up the otherwise visible sampling planes.
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 int steps=int(mix(80.,42.,smoothstep(.08,.64,d.y)));
 float width=(hi-lo)/float(steps);
 vec3 sum=vec3(0.);
 float remaining=1.;
 for(int i=0;i<steps;i++){
  float fraction=(float(i)+jitter)/float(steps);
  float t=lo+(hi-lo)*fraction*(.56+.44*fraction);
  float stepKm=width*(.56+.88*fraction);
  vec3 p=eye+d*t;
  float mass=field(p,true);
  if(mass<=.002)continue;
  float weight=remaining*(1.-exp(-9.7*mass*stepKm));
  float direct=sunlight(p);
  float sky=.16+.57*smoothstep(.04,1.5,p.y-base)+.16*(1.-mass);
  float air=1.-exp(-.065*t);
  sum+=vec3(direct,sky,air)*weight;
  remaining-=weight;
  if(remaining<.012)break;
 }
 gl_FragColor=vec4(sum,1.-remaining)*(1.-smoothstep(16.,30.,lo));
}`;
