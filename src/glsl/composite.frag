varying vec2 vUv;
uniform sampler2D source;
uniform sampler2D depth;
uniform sampler2D bloom1;
uniform sampler2D bloom2;
uniform sampler2D bloom3;
uniform sampler2D shafts;
uniform sampler2D contact;
uniform float aoLevel;
uniform vec2 pixel;
uniform float time;
uniform float brightness;
uniform float chroma;
uniform float vignette;
uniform float hit;
uniform float fade;
uniform float focus;
uniform float aperture;
uniform float blur;
uniform float bars;
uniform float flash;
uniform float scatter;
uniform float optic;
uniform float clarity;
uniform float inside;
uniform float shock;
float sat(float v){return clamp(v,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 film(vec3 x){
  // Soft highlight rolloff with a little room left for muzzle light.
  return clamp((x*(2.08*x+.043))/(x*(2.016*x+.578)+.183),0.,1.);
}
vec3 tap(vec2 p){return texture2D(source,p).rgb;}
vec3 edgeAA(vec2 p,vec3 center){
  vec3 n=tap(p+vec2(0.,pixel.y)),s=tap(p-vec2(0.,pixel.y));
  vec3 e=tap(p+vec2(pixel.x,0.)),w=tap(p-vec2(pixel.x,0.));
  vec4 sides=sqrt(max(vec4(0.),vec4(lum(n),lum(s),lum(e),lum(w))));
  float hi=max(max(sides.r,sides.g),max(sides.b,sides.a));
  float lo=min(min(sides.r,sides.g),min(sides.b,sides.a));
  float c=sqrt(lum(center));
  float span=max(hi,c)-min(lo,c);
  if(span<max(.042,max(c,hi)*.128))return max(vec3(0.),center+clarity*(center-.25*(n+s+e+w)));
  vec2 dir=vec2(sides.y-sides.x,sides.z-sides.w);
  dir=dir/(max(abs(dir.x),abs(dir.y))+.0002);
  vec3 aa=(tap(p-dir*pixel*.625)+tap(p+dir*pixel*.625))*.5;
  float contrast=abs(.25*dot(sides,vec4(1.))-c)/span;
  return mix(mix(center,aa,.61),.25*(n+s+e+w),clamp(contrast*.55,.08,.381));
}
void main(){
  vec2 p=vUv;
  vec2 cs=p*2.-1.;
  float r2=dot(cs,cs);
  float z=texture2D(depth,p).x;
  bool rig=z<.46;
  float dist=.04/(1.-z*(1.-.04/160.));
  float dof=aperture*min(1.,abs(dist-focus)/max(.02,dist));
  float lensBlur=rig?optic*smoothstep(.051,.33,r2)*1.01:0.;
  float radius=max(blur,max(rig?0.:dof,lensBlur));
  vec3 c;
  if(radius>.64) {
    vec2 scale=pixel*radius;vec2 dir=vec2(.62,.78);
    c=tap(p);
    for(int i=0;i<14;i++){
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      c+=tap(p+dir*scale*sqrt((float(i)+1.)*.0714286));
    }
    c/=15.;
  } else c=edgeAA(p,tap(p));
  vec2 shift=cs*pixel*(chroma+.34*r2);
  c.r+=.57*(tap(p+shift).r-tap(p).r);
  c.b+=.57*(tap(p-shift).b-tap(p).b);
  vec2 stepAO=pixel*1.52;
  float ao=texture2D(contact,p).r*.36;
  ao+=.16*(texture2D(contact,p+stepAO).r+texture2D(contact,p-stepAO).r+
    texture2D(contact,p+vec2(stepAO.x,-stepAO.y)).r+texture2D(contact,p-vec2(stepAO.x,-stepAO.y)).r);
  c*=1.-aoLevel*ao;
  vec3 bloom=texture2D(bloom1,p).rgb*.137+texture2D(bloom2,p).rgb*.177+texture2D(bloom3,p).rgb*.211;
  c=max(c,vec3(0.))+bloom;
  if(!rig){
    vec2 dr=pixel*2.7;
    vec4 sum=texture2D(shafts,p+dr)+texture2D(shafts,p-dr)+texture2D(shafts,p+dr*vec2(-1.,1.))+texture2D(shafts,p+dr*vec2(1.,-1.));
    c+=sum.r*.25*scatter*vec3(1.,.807,.565);
  }
  float vig=1.-smoothstep(.159,1.86,r2)*vignette;
  c=film(c*brightness*vig);
  c=mix(vec3(lum(c)),c,1.086);
  c+=vec3(-.004,.003,.011)*(1.-c)*exp(-c*4.4);
  c=pow(max(c,vec3(.0003)),vec3(.46));
  c=max(vec3(.0),(c-.417)*1.047+.417);
  c+=vec3(1.,.142,.022)*smoothstep(.24,1.46,r2)*hit;
  c+=vec3(.945,.855,.711)*flash;
  c+=(noise(gl_FragCoord.xy+fract(time)*452.43)-.5)*.021;
  c=mix(c,vec3(.029,.039,.043),fade);
  if(abs(p.y-.5)>.5-bars)c=vec3(.004);
  gl_FragColor=vec4(c,1.);
}
