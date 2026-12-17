// The hot plume is a filtered 4 x 4 x 4 atlas of simulated 3D fields.
// Integrate from front to back, stopping at the first piece of geometry.
uniform highp sampler3D billow;
uniform highp sampler3D grain;
uniform sampler2D depth;
uniform mat4 inverseVP;
uniform vec3 eye;
uniform float plumeAge;
varying vec2 vUv;
const vec3 cell=vec3(72.,60.,72.);
const vec3 span=cell*.085;
const vec3 lower=vec3(.143,2.55,14.116)-span*.5;

vec3 block(float i){
  return floor(vec3(mod(i,4.),mod(i*.25,4.),i*.0625))*.25;
}
void main(){
  gl_FragColor=vec4(0.);
  float z=texture2D(depth,vUv).x;
  if(z<.46)return;
  vec4 p=inverseVP*vec4(vUv*2.-1.,z*2.-1.,1.);
  vec3 ray=p.xyz/p.w-eye;
  float dst=length(ray);
  ray/=max(.0001,dst);
  vec3 a=(lower-eye)/ray,b=(lower+span-eye)/ray;
  vec3 lo=min(a,b),hi=max(a,b);
  float nearT=max(0.,max(lo.x,max(lo.y,lo.z)));
  float farT=min(dst,min(hi.x,min(hi.y,hi.z)));
  if(farT<=nearT)return;
  float age=plumeAge;
  float frame=clamp(63.*(sqrt(.765*.765+7.34*age)-.765)/3.67,0.,62.999);
  vec3 tex0=block(floor(frame));
  vec3 tex1=block(floor(frame)+1.);
  float extinction=6.9*(1.-smoothstep(.776,2.591,age));
  float heat=1.-smoothstep(.115,.716,age);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float ds=(farT-nearT)/48.;
  vec3 pos=eye+ray*(nearT+ds*jitter);
  float trans=1.;
  vec3 acc=vec3(0.);
  for(int i=0;i<48;i++){
    vec3 local=pos-lower;
    vec3 uvw=local/span;
    vec3 drift=local-vec3(.26,1.52,-.088)*age;
    vec3 ripple=textureLod(grain,drift*.139,0.).xyz-.5;
    float noise=textureLod(grain,drift*.413+.077*ripple,0.).r-.5;
    vec3 st=clamp(uvw+.068*ripple+.012*noise,.501/cell,1.-.501/cell)*.25;
    vec4 raw=mix(textureLod(billow,tex0+st,0.),textureLod(billow,tex1+st,0.),fract(frame));
    float density=raw.r*raw.r*(1.55+1.05*noise+.563*ripple.b);
    float hot=max(0.,raw.g*(1.04+noise*.521+ripple.x*.367)-.036);
    float weight=1.-exp(-density*extinction*ds);
    vec3 light=mix(vec3(.016,.017,.021),vec3(.147,.191,.227),raw.b*raw.b*raw.b);
    light+=vec3(.065,.08,.096)*smoothstep(.16,.974,raw.b);
    float scatter=raw.a*raw.a*(.41+.38*raw.b);
    light+=vec3(3.742,.433,.026)*scatter*heat;
    vec3 fire=mix(vec3(2.33,.086,.005),vec3(8.43,2.17,.145),smoothstep(.31,.77,hot));
    fire=mix(fire,vec3(13.45,8.32,2.96),smoothstep(.677,.978,hot));
    light+=fire*hot*hot*2.114*heat;
    acc+=light*trans*weight;
    trans*=1.-weight;
    if(trans<.005)break;
    pos+=ray*ds;
  }
  gl_FragColor=vec4(acc,1.-trans);
}
