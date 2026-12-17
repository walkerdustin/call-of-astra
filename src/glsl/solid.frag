uniform sampler2D patina;
uniform sampler2D aggregate;
uniform sampler2D markings;
uniform sampler2D telemetry;
uniform sampler2D mirror;
uniform samplerCube probe;
uniform highp sampler2DShadow lightDepth;
uniform highp sampler2DShadow movingDepth;
uniform mat4 mirrorVP;
uniform vec3 sunlight;
uniform vec3 cameraRight;
uniform vec3 cameraUp;
uniform vec3 eye;
uniform vec3 impulsePos[4];
uniform vec3 impulseColor[4];
uniform vec3 pods[6];
uniform float pass;
uniform float time;
uniform float damage;
uniform float optic;
uniform float charge;
uniform float lid;
uniform float environment;
uniform float mirrorLevel;
uniform float burn;
#ifdef DOOR
  uniform float cooling;
  varying vec2 leafFace;
#endif
uniform vec4 contact;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vObjectNormal;
varying vec2 vUV;
varying vec4 vBase;
varying vec4 vFinish;
varying vec4 vLight;
varying vec3 vShadow;
varying vec3 vMoving;

const vec3 warmth = vec3(3.55,2.94,2.16);
const float PI = 3.14159265;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float pow5(float v){float a=v*v;return a*a*v;}

float shadow(vec3 coord, float bias){
  if(any(greaterThan(abs(coord-.5),vec3(.497))))return 1.;
  vec3 s=vec3(coord.xy,coord.z-bias);
  vec2 tap=vec2(.39,1.08)/4096.;
  float l=texture(lightDepth,s+vec3(tap,0.));
  l+=texture(lightDepth,s-vec3(tap,0.));
  l+=texture(lightDepth,s+vec3(tap.y,-tap.x,0.));
  l+=texture(lightDepth,s-vec3(tap.y,-tap.x,0.));
  return .25*l;
}

vec3 perturb(vec3 p,vec3 n,float h){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float area=dot(dx,a);
  vec3 g=sign(area)*(dFdx(h)*a+dFdy(h)*b);
  return normalize(max(abs(area),1e-10)*n-g);
}
float selfShadow(vec3 n){
  if(pass==2.||any(greaterThan(abs(vMoving-.5),vec3(.497))))return 1.;
  float slope=1.-abs(dot(n,sunlight));
  #ifdef FIRST_PERSON
    vec2 h=vec2(.34,1.04)/1024.;
    float bias=.00041+.00158*slope;
  #else
    vec2 h=vec2(.47,1.36)/2048.;
    float bias=.00029+.00107*slope;
  #endif
  vec3 p=vMoving-vec3(0.,0.,bias);
  vec3 a=vec3(h,0.),b=vec3(h.y,-h.x,0.);
  float sun=texture(movingDepth,p+a)+texture(movingDepth,p-a);
  sun+=texture(movingDepth,p+b)+texture(movingDepth,p-b);
  return .25*sun;
}
vec3 specular(vec3 n,vec3 V,vec3 L,vec3 F0,float rough){
  vec3 H=normalize(V+L);
  float nl=max(dot(n,L),0.);
  float nv=max(dot(n,V),.0001);
  float nh=max(dot(n,H),0.);
  float a2=sq(rough*rough);
  float d=a2/max(.00001,sq(1.+nh*nh*(a2-1.)));
  float k=rough*rough*.5;
  float g=.25/max(.001,(nl*(1.-k)+k)*(nv*(1.-k)+k));
  return min(vec3(6.),d*g*mix(F0,vec3(1.),pow5(1.-sat(dot(V,H)))));
}
vec3 glare(vec3 r,float gloss){
  // The large strips above the operator read as long highlights on chamfers.
  vec3 sky=vec3(.45,.57,.67)*(.35+max(0.,r.y));
  sky+=vec3(.83,.88,1.)*pow(max(0.,dot(r,normalize(vec3(-.6,.8,-.4)))),6.)*1.52;
  float vertical=dot(r,cameraUp);
  float hor=dot(r,cameraRight);
  float strip=exp(-sq((vertical-.62)/(gloss*.38+.04)))*2.9;
  return sky+vec3(1.05,1.,.96)*strip*sat(1.-abs(hor)*.7);
}

void main(){
  if(pass==1. && vWorld.y<.024)discard;
  #ifdef SHUTTER
    if(length(vLocal.xy-vec2(lid*.13,0.))>.154)discard;
  #endif
  float kind=floor(vFinish.y+.5);
  if(kind==18.){
    vec3 screen=texture2D(telemetry,vUV).rgb;
    float scan=sin(vUV.y*398.+time*14.);
    gl_FragColor=vec4(screen*screen*(1.71+scan*.058),1.);
    return;
  }
  bool decal=kind==6.||kind==15.;
  bool floorMat=kind==2.;
  bool stone=kind==1.||floorMat;
  bool cloth=kind==3.||kind==13.;
  bool light=kind==8.;
  float metal=vFinish.x, wear=vFinish.z, power=vFinish.w, rough=vBase.a;
  vec3 V=normalize(cameraPosition-vWorld);
  float dist=length(cameraPosition-vWorld);
  vec3 N=normalize(vNormal);
  vec3 nlocal=abs(normalize(vObjectNormal));
  vec3 A=vBase.rgb;
  vec2 uv=vUV;
  float opacity=1.;
  if(decal){
    vec4 print=texture2D(markings,uv);
    if(print.a<.36) discard;
    A*=print.rgb;
  }
  vec2 coord=nlocal.y>max(nlocal.x,nlocal.z)?vLocal.xz:
    (nlocal.x>nlocal.z?vLocal.zy:vLocal.xy);
  #if defined(FIRST_PERSON) || defined(PROP)
    float freq=4.2;
    float scale=.014;
  #elif defined(DOOR)
    float freq=.853;
    float scale=.381;
  #elif defined(POD)
    float freq=1.42;
    float scale=.075;
  #else
    float freq=.281;
    float scale=1.;
  #endif
  vec3 dirt=texture2D(patina,coord*freq+vec2(.31,.75)).rgb;
  vec3 detail=texture2D(patina,coord*freq*3.1+vec2(.575,.23)).rgb;
  float moisture=0.;
  float cavity=clamp(vLight.a,.048,1.);
  float high=detail.b-.34;
  float grime=(dirt.g-.52)*.44+(dirt.r-.54)*.6;
  float height=0.;
  if(kind==19.){
    float clump=texture2D(aggregate,coord*.83).r-.5;
    A*=.983+clump*.113+grime*.099;
    height=clump*.0028+high*.0023;
  } else if(stone){
    vec3 concrete=texture2D(aggregate,coord*.286).rgb;
    float stoneGrain=concrete.g-.493;
    float stain=smoothstep(.43,.88,dirt.g)*.42+smoothstep(.41,.69,detail.g)*.11;
    A*=clamp(.992+stoneGrain*1.49+(dirt.r-.485)*.36+high*.18,.46,1.46);
    A*=1.067-stain*wear;
    A*=1.-.18*exp(-abs(vWorld.y-.01)*1.62)*(1.-abs(N.y));
    A=mix(A,concrete*.67,smoothstep(.612,.792,detail.b*.52+dirt.g*.33+concrete.r*.34)*wear);
    height=(stoneGrain*.0056+grime*.0019+high*.0016);
    rough=clamp(rough+.24*grime+high*.22,.19,.91);
    if(floorMat) {
      vec3 pool=texture2D(patina,vWorld.xz*.118).rgb;
      float puddle=pool.r*.79+pool.g*.157+dirt.r*.144+.103*high;
      moisture=smoothstep(.594,.653,puddle);
      A*=.984-.255*moisture;
      rough=mix(rough,.137+.094*detail.r,moisture);
      height=height*(1.-moisture*.79)+.004*pool.r;
      if(vWorld.z>14.){
        float margin=smoothstep(.57,3.54,abs(vWorld.x));
        float slush=smoothstep(.623,.721,pool.g*.53+dirt.r*.39+detail.b*.19+margin*.283);
        A=mix(A,vec3(.864,.918,.963)*(.983+stoneGrain*.148),slush);
        rough=mix(rough,.741,slush);
        moisture*=1.-slush;
        height+=slush*.005;
      }
    }
  } else if(!decal&&!light) {
    vec2 edgeUV=min(uv,1.-uv);
    float edge=1.-smoothstep(.0,.043,min(edgeUV.x,edgeUV.y));
    // Only the planar primitives have a complete 0..1 chart.
    edge*=step(.00002,uv.x+uv.y);
    float naturalEdge=clamp((1.-max(nlocal.x,max(nlocal.y,nlocal.z)))*3.25,0.,1.);
    edge=max(naturalEdge,edge);
    float scrape=smoothstep(.556,.75,detail.b*.71+dirt.b*.46);
    float chips=smoothstep(.76,.966,detail.b*.61+dirt.g*.29+dirt.r*.37+edge*.285);
    float polish=clamp(wear*(scrape+chips*.86+edge*max(0.,detail.r-.405)*.99),0.,1.);
    A*=1.+(grime*.405+high*.127)*(.28+wear);
    A*=1.-max(0.,dirt.g-.619)*.35*wear;
    A=mix(A,vec3(.586,.6,.596),polish);
    metal=mix(metal,.8,polish);
    height=scale*(high*.000619+grime*.000882-(chips+scrape)*.000817);
    rough=clamp(rough+grime*.24+high*.181-polish*.16,.159,.94);
    if(kind==5.) {
      if(N.y>.96&&vWorld.y<.025&&(detail.g*.32+dirt.b*.49+dirt.r*.37)>.88-.23*wear) discard;
      height+=high*.0004*scale;
    }
    if(cloth||kind==10.||kind==12.) {
      if(kind==13.){
        float camo=dirt.r*.5+detail.r*.26+detail.g*.14+detail.b*.1;
        A=mix(A,vec3(.118,.126,.109),.57*smoothstep(.486,.511,camo));
        A=mix(A,vec3(.423,.349,.251),.62*smoothstep(.612,.635,camo));
        A=mix(A,vec3(.172,.201,.172),.69*(1.-smoothstep(.32,.33,camo)));
      }
      float weave=cloth?552.:(kind==12.?325.:424.);
      vec2 c=coord*weave;
      c=vec2(c.x-c.y,c.x+c.y);
      float fineMask=1.-smoothstep(.35,1.5,max(fwidth(c.x),fwidth(c.y)));
      float woven=sin(c.x*PI)*sin(c.y*PI);
      float pattern=(kind==12. ? smoothstep(.1,.45,woven) : woven)*fineMask;
      A*=1.+pattern*.195;
      rough=clamp(rough+pattern*.135,.15,.96);
      height=pattern*.000088+high*.00018;
    }
    if(kind==9. || kind==14. || kind==16.){
      vec2 c=coord*(kind==9.?vec2(183.):(kind==14.?vec2(12.,29.):vec2(18.,18.)));
      float mask=1.-smoothstep(.37,1.56,max(fwidth(c.x),fwidth(c.y)));
      vec2 d=abs(fract(c)-.5);
      float slots=kind==9.?1.-smoothstep(.26,.39,length(d)):
        (1.-smoothstep(.315,.429,d.x))*(1.-smoothstep(.235,.374,d.y));
      if(kind==16.&&slots>.41)discard;
      A*=1.-mix(.279,slots*.835,mask);
      height-=.00191*slots*mask*scale;
    }
  }
  if(decal){
    float erode=detail.b*.645+dirt.g*.195+dirt.r*.38;
    if(erode>1.-wear*.389)discard;
    A*=1.+wear*(grime*.54+high*.55);
    height=high*.0012*wear*scale;
  }
  #ifdef DOOR
    // Both skins use the same irregular torn edge. Only the warmer fins
    // retain some specular reflection under the black residue.
    vec2 wound=leafFace-vec2(.294,1.368);
    vec2 oval=wound*vec2(1.,1.32);
    vec3 scaleNoise=texture2D(patina,wound*1.14).rgb;
    float cutout=length(oval)+.124*(scaleNoise.g-.5)+.086*(scaleNoise.b-.33)
      +.027*sin(leafFace.y*51.+scaleNoise.r*8.)+.013*cos(leafFace.x*78.);
    vec2 radial=wound/max(.04,length(wound));
    float streak=texture2D(patina,radial*.71+wound*.19).r-.5;
    float carbon=burn*(1.-smoothstep(.329,.984,cutout+streak*.92+grime*.36+high*.413));
    float lip=(1.-smoothstep(.207,.291,cutout+.029*high))*burn;
    vec3 ash=vec3(.039,.032,.029)+detail.r*.046+scaleNoise.b*.061;
    A=mix(A,ash,carbon);
    A=mix(A,vec3(.362,.298,.243)+high*.37,lip);
    rough=mix(mix(rough,.852,carbon),.397,lip);
    metal=metal*(1.-carbon)+lip*.744;
    height+=carbon*(high*.0016+.0017*streak)+lip*.0069;
    float hot=lip*cooling*smoothstep(.321,.746,scaleNoise.g+high*.881);
  #elif !defined(FIRST_PERSON) && !defined(PROP) && !defined(POD)
    if(vWorld.z>10.9&&vWorld.z<17.5&&abs(vWorld.x)<2.57&&vWorld.y<.34&&burn>.001){
      vec2 offset=(vWorld.xz-vec2(.207,14.18))*vec2(.731,.489);
      vec2 ashUV=offset/max(length(offset),.01);
      float streak=texture2D(patina,.831*ashUV+.147*offset).r-.51;
      float shade=burn*(1.-smoothstep(.043,1.114,length(offset)+.28*grime+.311*high+streak*.77));
      A=mix(A,vec3(.082,.069,.061)+.103*detail.r,.874*shade);
      rough=mix(rough,.874,shade);
      moisture*=1.-shade;
      metal*=1.-shade*.813;
    }
  #endif
  if(kind==7.)opacity=.38;
  #ifndef POD
  if(kind==11.){
    opacity=.23+optic*.052;
    A=mix(A,vec3(.059,.55,.57),.47);
  }
  #endif
  vec3 base=pow(max(A,vec3(.001)),vec3(2.2));
  vec3 F0=mix(vec3(.041),base,metal);
  vec3 albedo=base*(1.-metal*.92);
  #if defined(FIRST_PERSON) || defined(PROP)
    float backlight=shadow(vShadow,.0013);
    vec3 fill=vLight.rgb;
    vec3 key=normalize(-cameraRight*.86+cameraUp*1.11+vec3(.04,.05,-.08));
    vec3 secondary=normalize(cameraRight*.74+cameraUp*.68+normalize(eye-vWorld)*.35);
    vec3 bounce=vec3(.48,.575,.689)*(.59+.45*max(dot(N,cameraUp),0.));
    bounce+=vec3(.258,.197,.133)*max(-dot(N,cameraUp),0.);
    bounce*=.76+.24*backlight;
    float sunMask=backlight*mix(.094,1.,selfShadow(N));
    float ambOcclusion=pow(cavity,1.64);
  #else
    float sunMask=shadow(vShadow,mix(.000135,.000755,1.-abs(dot(N,sunlight))))*selfShadow(N);
    float ambOcclusion=pow(cavity,1.19);
    #ifdef POD
      vec3 bounce=vec3(.43,.52,.62)*(.81+.23*N.y);
      bounce*=cavity;
    #else
      vec3 bounce=vLight.rgb;
    #endif
  #endif
  N=perturb(vWorld,N,height);
  vec3 R=reflect(-V,N);
  float nv=max(0.,dot(N,V));
  float facing=pow5(1.-nv);
  vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*facing;
  vec3 env=glare(R,rough);
  if(pass!=2.)env=mix(env,textureCubeLodEXT(probe,R,rough*6.86).rgb,environment);
  #if defined(FIRST_PERSON) || defined(PROP)
    env+=glare(R,rough)*.565;
  #elif defined(POD)
    env+=glare(R,rough)*.356;
  #endif
  if(floorMat){
    if(pass==0.&&mirrorLevel>0.){
      vec4 c=mirrorVP*vec4(vWorld,1.);
      vec2 m=c.xy/c.w*.5+.5;
      float border=smoothstep(.0,.06,min(min(m.x,m.y),min(1.-m.x,1.-m.y)));
      vec2 offset=vec2(dot(N,cameraRight),dot(N,cameraUp))*vec2(.132,.176);
      offset+=vec2(detail.g-.5,dirt.r-.5)*.021;
      float lod=clamp(rough*7.7+dist*.055-1.,.32,6.);
      vec3 reflection=texture2DLodEXT(mirror,m+offset,lod).rgb;
      env=mix(env,reflection,mirrorLevel*border);
    }
    F*=.67+moisture*.54;
    float localShade=1.;
    for(int j=0;j<6;j++){
      vec3 rel=pods[j]-vWorld;
      localShade-=.39*exp(-dot(rel.xz,rel.xz)*.76-max(0.,rel.y)*.52);
    }
    bounce*=max(.41,localShade);
  }
  vec3 diffuse=albedo*bounce;
  vec3 spec=env*F*ambOcclusion*(1.-rough*.54);
  vec3 direct=warmth*sunMask*max(0.,dot(N,sunlight));
  vec3 color=diffuse+spec+direct*(albedo+specular(N,V,sunlight,F0,rough))*(.62+.38*cavity);
  #if defined(FIRST_PERSON) || defined(PROP)
    vec3 ribbon=vec3(.98,1.062,1.22)*max(dot(key,N),0.)*(.54+.62*fill.x);
    vec3 edgeGlow=vec3(1.16,.762,.474)*max(dot(secondary,N),0.)*(.32+.51*fill.y);
    color+=ambOcclusion*(ribbon*(albedo+specular(N,V,key,F0,rough)*.62)+edgeGlow*(albedo+specular(N,V,secondary,F0,rough)*.54));
    color*=.81+.19*cavity;
  #endif
  #ifdef POD
    color+=vec3(.49,.65,.79)*sq(1.-nv)*cavity*.56;
    color+=damage*vec3(1.,.373,.056)*2.8;
  #endif
  if(kind==7.)color+=env*.24;
  if(kind==11.){
    #ifdef POD
    vec2 p=uv*2.-1.;
    float r=length(p);
    if(r>1.) discard;
    float theta=atan(p.y,p.x);
    float sectors=step(.24,fract(theta*5.73+time*.13));
    float hotRing=exp(-abs(r-.73)*33.)*(.92+2.6*sectors);
    float traces=exp(-abs(r-.84)*82.)+exp(-abs(r-.511)*88.)+exp(-abs(r-.592)*91.)*.63;
    vec3 nLens=normalize(N+mat3(1.)*vec3(p.x*.57,p.y*.57,0.));
    float strip=exp(-sq((p.y-p.x*.229-.605)*12.))*smoothstep(-.189,.618,-p.x+.2);
    vec3 reflection=textureCubeLodEXT(probe,reflect(-V,nLens),1.2).rgb;
    float pupil=1.-smoothstep(.189,.316,r);
    float corona=exp(-r*r*5.02);
    float shine=pow(max(0.,dot(normalize(vec3(-.25,.391,.886)),nLens)),62.);
    float iris=(.36+.64*detail.r+.15*sin(theta*29.+r*7.))*exp(-abs(r-.41)*14.);
    color=vec3(.009,.014,.028)+reflection*.153+vec3(.23,.36,.41)*(strip+shine*.62);
    color+=charge*(vec3(3.24,.037,.006)*(corona+iris+hotRing+traces*.56)+vec3(8.7,1.176,.321)*pupil);
    color+=damage*2.35;
    #else
    float fade=smoothstep(.15,.55,length(uv-.5));
    float reflection=smoothstep(.48,.5,abs(dot(uv,vec2(.55,.834))-.96));
    color+=env*.15*(1.-optic)+vec3(.008,.066,.136)+vec3(.018,.19,.26)*(fade+reflection);
    opacity+=.28*fade;
    #endif
  }
  for(int j=0;j<4;j++){
    vec3 L=impulsePos[j]-vWorld;
    float d2=dot(L,L);
    color+=impulseColor[j]*(albedo+.053)*(.15+.85*max(dot(N,L*inversesqrt(d2+.0001)),0.))/(d2+.116);
  }
  if(light||kind==15.){
    #ifdef POD
      if(A.r>A.b*1.3)power*=charge;
    #endif
    color=mix(color,base*(power+.065),light?1.:.87);
  }
  #ifdef DOOR
    color+=hot*vec3(3.762,.573,.037);
    // Soft shadow under the pack follows it all the way to contact.
    vec3 dp=vWorld-contact.xyz;
    vec2 edge=max(vec2(0.),abs(dp.xy+vec2(-.008,.014))-vec2(.115,.072));
    color*=1.-.86*contact.w*exp(-length(edge)*28.-abs(dp.z)*9.);
  #endif
  #ifndef FIRST_PERSON
    float mist=1.-exp(-.0052*dist);
    color=mix(color,vec3(.386,.546,.68)*.61,mist);
  #endif
  gl_FragColor=vec4(max(color,vec3(0.)),opacity);
}
