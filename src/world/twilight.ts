/** Stable optical approximation for the campus in the last few minutes
 * of sunlight. Coordinates use X east and Z south. The sky, surface
 * highlights and fast path share the same winter-facing sun. */
import * as T from 'three'
export const daylight=new T.Vector3(1.03,1,.21).normalize()
export const sundown=new T.Vector3(-.862,.054,.504).normalize()
export const moonlight=new T.Vector3(-.61,.50,-.71).normalize()

/** View-dependent colour in linear space. Use the original layered noise
 * in both sky paths. Thin, low clouds receive more amber than high ones. */
export const twilightSky=/* glsl */`
vec3 eveningSky(vec3 viewDir,vec3 sunDir,float field,float detail){
  float h=max(0.,viewDir.y);
  float a=clamp(dot(viewDir,sunDir),0.,1.);
  float toward=pow(a,4.);
  float air=exp(-h*5.1);
  vec3 zenith=mix(vec3(.017,.054,.162),vec3(.112,.265,.513),exp(-h*1.92));
  vec3 low=mix(vec3(.325,.286,.33),vec3(.928,.369,.097),toward);
  vec3 rgb=mix(zenith,low,air);
  float warm=pow(a,24.);
  float horizon=exp(-abs(h-.057)*8.2);
  rgb+=vec3(.634,.245,.071)*horizon*warm;
  float wisps=smoothstep(.47,.748,field*.72+detail*.28);
  float cover=wisps*smoothstep(.013,.157,h);
  float rim=1.-smoothstep(.475,.74,field);
  vec3 smoke=mix(vec3(.015,.039,.100),vec3(.144,.217,.347),detail);
  vec3 cloud=smoke+air*mix(vec3(.167,.134,.154),vec3(.593,.175,.059),toward);
  cloud+=mix(vec3(.147,.112,.12),vec3(.70,.365,.143),warm)*rim*exp(-h*3.9);
  rgb=mix(rgb,cloud,cover*.92);
  rgb+=vec3(1.6,.897,.37)*(1.-cover*.87)*
    (.31*pow(a,460.)+smoothstep(.999946,.999985,a));
  return rgb;
}`

/** Tight pools below the slanted luminaires. Model positions from axial.ts
 * use a local frame rotated by atan(0.25). Affect the two decks, inlaid
 * squares and rails of the bridge, never the lake between them. */
export const deckIllumination=/* glsl */`
vec3 bridgeLights(vec3 p){
  vec2 d=p.xz-vec2(-121.7,184.3);
  vec2 uv=vec2(d.x-.25*d.y,d.y+.25*d.x)*.9701425;
  float lamp=-.24-13.4*clamp(floor((-uv.x-.24)/13.4+.5),0.,28.);
  float x=uv.x-lamp;
  float z=abs(uv.y)-10.17;
  vec2 v=vec2(x*.287,z*.216);
  float q=dot(v,v);
  float pool=(.44*exp(-q*.64)+1.21*exp(-q*1.94));
  float level=smoothstep(-.08,.173,p.y)*(1.-smoothstep(1.33,4.12,p.y));
  float edge=smoothstep(1.5,4.,abs(uv.y));
  float span=smoothstep(-381.,-378.,uv.x)*(1.-smoothstep(.1,2.5,uv.x));
  return vec3(1.,.374,.090)*pool*level*edge*span;
}`

/** u runs to the reader's right when facing the library from the plaza.
 * v is positive towards the forecourt. Geometry gives this basis directly. */
export const libraryFrame=/* glsl */`
vec2 entranceUV(vec3 p){
  vec2 d=p.xz-vec2(-107.50,88.225);
  vec2 e=normalize(vec2(62.72,-60.63));
  return vec2(dot(e,d),dot(vec2(-e.y,e.x),d));
}`

export const entranceLight=/* glsl */`
vec3 doorSpill(vec3 p){
  vec2 uv=entranceUV(p);
  float u=abs(uv.x);
  float cut=smoothstep(-6.48,-5.24,uv.y)*(1.-smoothstep(6.73,8.9,p.y));
  float niche=1.-smoothstep(5.9,9.32,u);
  float distanceToGlass=max(0.,uv.y+5.1);
  float glare=1./(1.+distanceToGlass*distanceToGlass*.045);
  float inner=.68*(1.-smoothstep(1.2,6.1,p.y))*niche*glare;
  float lintel=.32*exp(-abs(5.95-p.y)*.85)*niche*glare;
  float steps=exp(-abs(uv.y-1.1)*.34)*(1.-smoothstep(4.,16.,u))*(1.-smoothstep(1.4,2.5,p.y));
  return (vec3(.97,.771,.48)*(inner+lintel)+vec3(.142,.112,.073)*steps)*cut;
}`
