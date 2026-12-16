uniform sampler2D depth;
uniform highp sampler2DShadow lightDepth;
uniform mat4 inverseVP;
uniform mat4 lightVP;
uniform vec3 eye;
uniform vec3 sunlight;
varying vec2 vUv;
// A jittered ray in the shadow map. Orthographic sunlight permits one transform per pixel.
void main(){
  float z=texture2D(depth,vUv).x;
  if(z<.46){gl_FragColor=vec4(0.);return;}
  vec4 p=inverseVP*vec4(vUv*2.-1.,z*2.-1.,1.);
  vec3 ray=p.xyz/p.w-eye;
  float dist=length(ray);
  ray/=dist;
  float end=min(dist,28.);
  float jitter=fract(52.982*.998*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  const int count=22;
  float dt=end/float(count);
  vec3 stepPos=ray*dt;
  vec3 s=(lightVP*vec4(eye+stepPos*jitter,1.)).xyz*.5+.5;
  vec3 ds=mat3(lightVP)*stepPos*.5;
  float y=eye.y+stepPos.y*jitter;
  float f=0.;
  float vis;
  #pragma unroll_loop_start
  for ( int i = 0; i < 22; i ++ ) {
    vis=textureLod(lightDepth,s,0.);
    f+=vis*(1.-smoothstep(8.7,10.,y))*(.63+.37*exp(-abs(y-1.6)*.62));
    s+=ds;y+=stepPos.y;
  }
  #pragma unroll_loop_end
  float k=pow(max(0.,dot(sunlight,ray)),4.);
  float amount=f*dt*(.009+.046*k);
  gl_FragColor=vec4(amount,amount,amount,z);
}
