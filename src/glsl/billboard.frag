uniform sampler2D patina;
uniform float time;
varying vec2 vUV;
varying float seed;
varying float skySide;
varying vec4 tint;
varying float shape;

void main(){
  vec2 p=vUV;
  float r=dot(p,p);
  float mask=max(0.,1.-r);
  float f=0.,a=0.;
  if(shape<.5){
    f=mask*mask*(.3*exp(-3.*r)+.7*exp(-24.*r));
  } else if(shape<1.5){
    f=exp(-abs(p.y)*7.)*(pow(max(0.,1.-abs(p.x)),2.)+.118*exp(-r*4.))*mask;
  } else if(shape<2.5) {
    f=(exp(-p.y*p.y*9.)+.36*mask)*mask;
  } else if(shape<3.5) {
    // Turbulent edges are carried at two speeds. The outer, sun-facing
    // curls stay pale as the dense, backlit centers turn to soot.
    vec2 shift=vec2(.019,-.046)*time+vec2(seed,seed*.417);
    float n=texture2D(patina,p*.481+shift).r;
    float k=texture2D(patina,p*1.057+vec2(-n*.149,seed*.3)+shift*1.288).r;
    float fume=texture2D(patina,p*1.983+n*.193+shift*1.84).r;
    float cloud=.61*n+.277*k+.112*fume;
    float soft=(cloud-.491)*.858+mask;
    f=smoothstep(.26,1.,soft)*smoothstep(.0,.47,mask);
    a=f*tint.w;
    float glare=smoothstep(-.46,.64,skySide+.33*(k-.5));
    float light=.48+.563*glare+1.12*max(0.,cloud-.38);
    gl_FragColor=vec4((tint.rgb*light+vec3(.132,.157,.181)*glare*(1.-f))*a,a);
    return;
  } else if(shape<4.5){
    vec2 point=p*.398+vec2(seed,.215*time);
    float m=texture2D(patina,point).r;
    float curls=texture2D(patina,point*2.881+vec2(m*.14,-time*.44)).r;
    float h=mask-.565+.66*m+.221*curls;
    f=smoothstep(.192,.91,h)*mask+.157*exp(-8.*r);
    gl_FragColor=vec4(tint.rgb*vec3(1.,.34+.87*f,.13+f)*f*tint.a,0.);
    return;
  } else if(shape<5.5) {
    f=exp(-abs(sqrt(r)-.631)*31.)*mask;
  } else if(shape<6.5) {
    f=mask*mask;
  } else if(shape<7.5) {
    float h=texture2D(patina,p*.269+time*.371).b;
    float rad=sqrt(r);
    float spike=pow(abs(cos(atan(p.y,p.x)*3.)),12.);
    f=(mask*exp(-r*7.)+spike*mask*mask*1.35)*(.44+h);
  } else {
    // Radial jets and a hot turbulent core at the pistol's expansion ports.
    float h=texture2D(patina,p*.812+vec2(time*.23,seed*.721)).r;
    float angle=atan(p.y,p.x)+h*.18;
    float jet=pow(abs(cos(angle*2.)),9.)+.52*pow(abs(sin(angle*3.)),18.);
    float shapeMask=mask*mask*max(.0,jet+h*.76-.28);
    f=(shapeMask*1.49+exp(-r*15.)*.88)*(.23+smoothstep(.31,.66,h));
  }
  gl_FragColor=vec4(tint.rgb*f*tint.w,a);
}
