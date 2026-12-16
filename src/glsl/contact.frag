varying vec2 vUv;
uniform sampler2D depth;
uniform vec2 pixel;
uniform vec4 inverseFov;
vec3 positionAt(vec2 uv,vec2 size,bool rig){
  float z=textureLod(depth,uv,0.).x;
  float d=rig?.008/(1.-min(z/.46,1.)*(1.-.008/3.)):.04/(1.-z*(1.-.04/160.));
  return vec3((uv*2.-1.)*size,-1.)*d;
}
vec3 shortest(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
void main(){
  float z=texture2D(depth,vUv).x;
  bool rig=z<.46;
  if(z>.99998){gl_FragColor=vec4(0.);return;}
  vec2 size=rig?inverseFov.zw:inverseFov.xy;
  vec3 p=positionAt(vUv,size,rig);
  vec2 dx=vec2(pixel.x*2.,0.),dy=vec2(0.,pixel.y*2.);
  vec3 a=shortest(positionAt(vUv+dx,size,rig)-p,p-positionAt(vUv-dx,size,rig));
  vec3 b=shortest(positionAt(vUv+dy,size,rig)-p,p-positionAt(vUv-dy,size,rig));
  vec3 n=normalize(cross(a,b));
  float range=rig?.042:min(.61,-p.z*.119);
  vec2 spread=clamp(range/(-p.z*size.y*2.),pixel.y*6.,.134)*vec2(pixel.x/pixel.y,1.);
  float phase=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 dir=vec2(cos(phase),sin(phase));
  float occlusion=0.;
  const int count=14;
  for(int i=0;i<count;i++){
    float q=(float(i)+1.)/float(count);
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    vec3 d=positionAt(vUv+spread*dir*(.051+.949*q*q),size,rig)-p;
    float len=length(d);
    float sa=max(0.,(dot(n,d)-range*.015)/max(.0001,len)-.064);
    occlusion+=sa*max(0.,1.-len/range);
  }
  float result=min(.65,occlusion*(rig?1.54:2.22)/float(count));
  gl_FragColor=vec4(result,0.,0.,1.);
}
