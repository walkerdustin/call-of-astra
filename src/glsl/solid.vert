#include <morphtarget_pars_vertex>
attribute vec4 packedNormal;
attribute vec4 surface;
attribute vec4 finish;
attribute vec4 mark;
attribute vec4 baked;
uniform mat4 lightVP;
uniform mat4 movingVP;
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
#ifdef DOOR
  uniform vec4 hinge;
  varying vec2 leafFace;
#endif

void main(){
  vec3 transformed = position;
  vec3 objectNormal = (packedNormal.xyz - step(128.0, packedNormal.xyz)*256.) / 127.;
  #include <morphtarget_vertex>
  #include <morphnormal_vertex>
  #ifdef USE_MORPHNORMALS
    objectNormal = normalize(objectNormal);
  #endif
  vec3 n = objectNormal;
  vNormal = mat3(modelMatrix)*n;
  vObjectNormal = n;
  vLocal = position;
  #ifdef DOOR
    // Reconstruct the face coordinates before the bake rotated the panels.
    leafFace=vec2(dot(position.xz-hinge.xy,hinge.zw)+hinge.x,position.y);
  #endif
  vUV = (mark.xz+mark.yw*256.)/65535.;
  vBase = surface/255.;
  vFinish = finish / vec4(255.,1.,255.,16.);
  vec4 light = baked/255.;
  vLight = vec4(light.rgb*light.rgb*4.,light.a);
  vec4 world = modelMatrix * vec4(transformed,1.);
  vWorld = world.xyz;
  vShadow = (lightVP * world).xyz*.5+.5;
  vMoving = (movingVP * world).xyz*.5+.5;
  gl_Position = projectionMatrix * viewMatrix * world;
  #ifdef FIRST_PERSON
    // Reserve the near half of the depth range for the first-person rig.
    gl_Position.z = gl_Position.z*.46-gl_Position.w*.54;
  #endif
}
