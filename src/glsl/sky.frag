uniform sampler2D mountain;
uniform vec3 sunlight;
varying vec3 eyeRay;
void main(){
  vec3 r=normalize(eyeRay);
  float heading=atan(r.x,-r.z);
  float angle=asin(clamp(r.y,-1.,1.));
  // Mirror the landscape beyond the lab to close the panorama without a seam.
  float arc=heading*(1.5/3.14159265)+sign(heading)*.5*smoothstep(1.79,3.14159265,abs(heading));
  float u=1.-abs(mod(arc+.78,2.)-1.);
  float v=angle*1.135+.435;
  vec3 ridge=texture2D(mountain,vec2(u,clamp(v,.0,1.))).rgb;
  vec3 color=pow(ridge,vec3(2.25))*1.82;
  vec3 sky=mix(vec3(.74,1.31,2.1),vec3(.154,.475,1.07),smoothstep(.42,1.32,angle));
  color=mix(color,sky,smoothstep(.898,1.029,v));
  color=mix(color,vec3(.88,1.12,1.27),1.-smoothstep(-.31,.102,v));
  float sunDisc=max(0.,dot(r,sunlight));
  color+=vec3(1.,.844,.616)*(.54*pow(sunDisc,7.)+2.32*pow(sunDisc,74.)+13.*pow(sunDisc,1180.)+74.*pow(sunDisc,46000.));
  gl_FragColor=vec4(color,1.);
}
