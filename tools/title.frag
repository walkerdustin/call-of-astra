// Coordinates are in picture heights. All light and grain here are
// display-referred so the black levels agree with the rest of the film.
varying vec2 v;
uniform sampler2D ink;
uniform sampler2D noiseMap;
uniform sampler2D stone;
uniform float clock;
const vec2 span=vec2(16./9.,1.);
const vec2 px=1./vec2(3840.,2160.);
const vec3 copper=vec3(1.,.275,.054);
const vec3 ice=vec3(.69,.85,.96);

float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float glow(vec2 p, vec2 radius) {
  p/=radius;
  return exp(-dot(p,p));
}
float cloud(vec2 p,float t) {
  vec2 shift=vec2(-.024*t,-.061*t);
  vec2 r=texture2D(noiseMap,p*.41+shift*.16).rg;
  float billow=texture2D(noiseMap,p*.62+r.xy*.126+shift*.41).r;
  float dust=texture2D(noiseMap,p*1.36+r.xx*.04+billow*.12+shift*.46).r;
  return .34*r.x+.36*billow+.3*dust;
}
float sparks(vec2 p,float layer,float t) {
  float scale=12.-layer*2.445;
  float amount=layer*.093+.096;
  vec2 travel=vec2(.337,.559)*amount;
  vec2 q=(p-travel*t)*scale+layer*7.981;
  vec2 cell=floor(q);
  float seed=hash(cell+1.481*layer);
  float depth=hash(cell+241.7);
  float phase=seed*117.6+t*(2.+.41*layer);
  vec2 center=vec2(.19+depth*.62,.5+.28*sin(seed*18.6))+
     vec2(.051*sin(phase),.115*cos(phase*.527));
  vec2 d=(fract(q)-center)/scale;
  d.x-=d.y*(.46+.36*cos(phase));
  float r=.00032+layer*layer*.000178;
  float spark=glow(d,vec2(.81*r, r*(2.+depth*2.37)));
  spark+=.187*glow(d,vec2(r*4.,r*5.));
  spark+=.068*glow(d,vec2(r*11.,r*12.));
  return spark*(.62+.38*cos(phase*1.41))*smoothstep(.59,.91,seed)/(layer*.59+.33);
}
void main() {
  float t=clock;
  float punch=exp(-t*19.7);
  float heat=exp(-t*4.6);
  float fade=1.-smoothstep(2.16,2.483,t);
  float zoom=.986+1.05*punch+.098*exp(-t*1.7);
  vec2 shake=vec2(sin(t*196.),cos(t*123.))*.019*exp(-14.4*t);
  vec2 p=(v-.5)*span+shake;
  vec2 point=p/zoom;
  vec2 uv=point/span+.5;

  // Several densities of smoke catch the backlight at different heights.
  float fog=cloud(p+vec2(.45,.37),t);
  float soot=cloud(p*1.256+vec2(.487,1.57),t+.71);
  float top=glow(p-vec2(-.125,.43),vec2(.77,.336));
  float back=glow(p-vec2(.57,.05),vec2(.65,.46));
  float fire=glow(p-vec2(-.49,-.53),vec2(.74,.313));
  vec3 bg=vec3(.009,.015,.022)+ice*(.027+.171*top+.13*back)*fog;
  bg+=vec3(.34,.58,.75)*soot*soot*.187;
  bg+=copper*fire*soot*.38;
  bg+=ice*.137*glow(p,vec2(.58,.166))*fog;
  bg*=1.-.76*smoothstep(.494,1.014,length(p*vec2(1.,1.36)));
  float dust=sparks(p,0.,t)+sparks(p,1.,t)+sparks(p,2.,t);
  bg+=copper*dust*(.78+heat*1.81);

  vec3 mask=texture2D(ink,uv).rgb;
  float mark=mask.r;
  float inner=texture2D(ink,uv+vec2(0.,1.)*px*4.).r;
  float outer=texture2D(ink,uv-vec2(0.,1.)*px*4.).r;
  float left=texture2D(ink,uv-vec2(1.,0.)*px*3.).r;
  float right=texture2D(ink,uv+vec2(1.,0.)*px*3.).r;
  float depth=texture2D(ink,(uv-.5)*.993+.5+vec2(.0,px.y*10.)).r;
  vec2 id=point*1.617+vec2(.49,.67);
  vec3 grit=texture2D(noiseMap,id).rgb;
  float chips=texture2D(noiseMap,id*3.48).b;
  float grain=texture2D(stone,id*2.82).g;
  float worn=smoothstep(.578,.767,grit.b*.842+chips*.36);
  float speck=smoothstep(.33,.51,texture2D(noiseMap,id*5.3).b*.7+.21*grit.b+.08*grit.g);
  float edge=(1.-inner)*.27+(1.-left)*.164-(1.-right)*.166-(1.-outer)*.24;
  float brushed=grit.g*.067+grit.r*.113+grain*.427+chips*.127;
  vec3 metal=vec3(.509,.536,.563)+.644*point.y+.44*edge+brushed;
  metal+=vec3(.131,.124,.111)*glow(point-vec2(-.35,.17),vec2(.33,.25));
  metal+=ice*.138*glow(point-vec2(.51,.081),vec2(.3,.15));
  metal-=worn*.46+speck*.226;
  metal+=edge*.722;
  float streak=.598*t-.713;
  float shine=glow(point-vec2(streak,.061),vec2(.274,.283));
  metal+=.159*shine;
  metal+=copper*.288*glow(point-vec2(-.497,-.188),vec2(.28,.071));
  bg=mix(bg,vec3(.037,.062,.083)+ice*.13*grit.r,depth);
  vec3 color=mix(bg,metal,mark);
  float logo=smoothstep(.075,.185,t);
  color=mix(color,vec3(.879,.912,.944),mask.g*logo);
  color=mix(color,vec3(1.,.392,.103),mask.b*logo);
  color+=copper*(sparks(p,3.,t)+sparks(p,4.,t))*(.48+heat*1.622);

  // The passing edge glint and the blast flash are deliberately short.
  vec2 flare=point-vec2(streak,.0615);
  float facing=textureLod(ink,vec2(.5+streak/span.x,.537),6.82).r;
  float amplitude=smoothstep(.12,.79,facing)*smoothstep(.13,.21,t);
  float amount=exp(-abs(point.x-streak)*4.57)*amplitude;
  color+=ice*.156*amount*exp(-abs(flare.y)*251.);
  color+=ice*glow(flare,vec2(.028,.007))*.479*amplitude;
  color+=vec3(1.,.542,.21)*heat*(.281+glow(p-vec2(-.552,.06),vec2(.413,.51))*.878);
  // Keep the fine dither anchored so it survives inter-frame compression.
  color+=(hash(gl_FragCoord.xy)-.5)*.014;
  color+=(hash(gl_FragCoord.xy+fract(t*12.17)*418.32)-.5)*.0027;
  gl_FragColor=vec4(color*fade,1.);
}
