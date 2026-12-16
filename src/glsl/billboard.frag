uniform sampler2D patina;
uniform float time;
varying vec2 vUV;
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
    float q=.119*time;
    vec3 n=texture2D(patina,p*.32+vec2(.055*q,.049*q)).rgb;
    float t=texture2D(patina,p*.71+vec2(-q*.091,.136*q)).r;
    float soft=(n.r*.76+n.b*.178+t*.45)*mask;
    f=smoothstep(.021,.91,soft)*mask;
    a=f*tint.w;
  } else if(shape<4.5){
    float angle=atan(p.y,p.x);
    vec3 m=texture2D(patina,p*.582+time*.164).rgb;
    float h=(m.r*.43+m.g*.381+m.b*.29)+.131*sin(angle*7.+time*9.2);
    f=smoothstep(.031,.837,max(0.,.893-r)*h)*mask+.33*exp(-8.*r);
  } else if(shape<5.5) {
    f=exp(-abs(sqrt(r)-.631)*31.)*mask;
  } else if(shape<6.5) {
    f=mask*mask;
  } else {
    float h=texture2D(patina,p*.269+time*.371).b;
    float rad=sqrt(r);
    float spike=pow(abs(cos(atan(p.y,p.x)*3.)),12.);
    f=(mask*exp(-r*7.)+spike*mask*mask*1.35)*(.44+h);
  }
  gl_FragColor=vec4(tint.rgb*f*tint.w,a);
}
