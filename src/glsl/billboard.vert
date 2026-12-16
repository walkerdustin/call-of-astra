attribute vec3 origin;
attribute vec3 segment;
attribute vec4 format;
attribute vec4 ink;
varying vec2 vUV;
varying float seed;
varying float skySide;
varying vec4 tint;
varying float shape;
void main(){
  shape=format.w;
  vec4 p=viewMatrix*vec4(origin,1.);
  vec2 size=format.xy;
  vec2 d=vec2(cos(format.z),sin(format.z));
  vec2 V=position.xy;
  if(dot(segment,segment)>0.){
    vec3 mv=(viewMatrix*vec4(segment,0.)).xyz;
    vec2 a=mv.xy-p.xy*mv.z/min(-.1,p.z);
    d=a/max(length(a),.0001);
    size.x+=length(a);
    p.z+=mv.z*position.x;
  }
  vec2 u=d*size.x*V.x+vec2(-d.y,d.x)*size.y*V.y;
  p.xy+=u;
  vUV=V*2.; tint=ink;
  seed=fract(format.z*.7548);
  skySide=dot(vUV,vec2(d.y,d.x));
  if(shape==2.)tint.a*=smoothstep(.341,1.411,-p.z);
  gl_Position=projectionMatrix*p;
}
