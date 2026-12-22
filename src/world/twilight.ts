/** Fixed presets in campus coordinates (X east, Z south). The sky,
 * highlights, shadows and fast path share the selected light vector. */
import * as T from 'three'
import {gardenLamps} from '../model/bridgeBeds'
export const daylight=new T.Vector3(1.03,1,.21).normalize()
// 82.03° from north, elevation 11.20°. The lake theatre reflects
// the low western skyline at this time, not the eastern disk.
export const sunrise=new T.Vector3(1,.2,-.14).normalize()
// SCU 35780, DateTimeOriginal 2017-09-07 17:06:36 +08:00.
// The camera clock is approximate. Recompute with scripts/geo/lake_sun.py.
const bearing=T.MathUtils.degToRad(259.9),elevation=T.MathUtils.degToRad(27.8)
export const afternoonSun=new T.Vector3(
  Math.sin(bearing)*Math.cos(elevation),Math.sin(elevation),-Math.cos(bearing)*Math.cos(elevation)
).normalize()
// View sun, SCU 35705. Independent shadow directions and the clipped
// solar aureole put the light almost due west. See scripts/geo/sun_plaza.py.
export const westSun=new T.Vector3(-1,.221,-.009).normalize()
export const sundown=new T.Vector3(-.862,.054,.504).normalize()
export const moonlight=new T.Vector3(-.61,.50,-.71).normalize()

/** View-dependent colour in linear space. Use the original layered noise
 * in both sky paths. Thin, low clouds receive more amber than high ones. */
export const twilightSky=/* glsl */`
// Late afternoon, SCU 35705. Haze collects at low elevations and
// around the solar direction. No screen-space flare is added to objects.
vec3 westSky(vec3 ray,vec3 light,float field,float detail){
  float h=max(0.,ray.y);
  float a=clamp(dot(ray,light),0.,1.);
  float west=a*a*a*a;
  float haze=exp(-4.13*h)*(1.-.48*smoothstep(.21,.442,h)*(1.-smoothstep(.41,.955,a)));
  vec3 zenith=mix(vec3(.0,.032,.185),vec3(.0,.071,.52),exp(-1.72*h));
  vec3 low=mix(vec3(.456,.64,.46),vec3(.874,.90,.746),pow(a,1.08));
  vec3 sky=mix(zenith,low,haze);
  sky.r*=1.-smoothstep(.158,.387,h);
  // Thin streaks on a high cloud plane. The colour at a fixed bearing is
  // continuous while turning around or switching to a narrower screen.
  vec2 plane=(ray.xz+vec2(.003,.001)*clock)/(h+.075);
  vec2 lane=vec2(dot(plane,vec2(1.,-.49)),dot(plane,vec2(-.49,-1.)));
  float grain=texture2D(noises,lane*vec2(.004,.034)+.006*detail).g;
  float curl=texture2D(noises,lane*vec2(.017,.096)-.003*field).b;
  float ridge=lane.y-3.14+.57*(field-.5)+.27*(grain-.5)+.086*(lane.x+1.);
  float w=exp(-ridge*ridge*(.95-.747*a))*smoothstep(.039,.136,h);
  float feathers=smoothstep(.252,.78,grain*.39+curl*.19+detail*.42);
  float stray=smoothstep(.59,.872,field*.59+detail*.41);
  float cloud=(.261+.721*feathers)*w*smoothstep(2.054,2.691,lane.y)+.193*stray*(1.-smoothstep(.25,.386,h));
  vec3 cirrus=mix(vec3(.517,.56,.461),vec3(.843,.94,.87),a);
  sky=mix(sky,cirrus,clamp(cloud,0.,.958));
  // Fade forward scattering in the thicker air on the horizon, keeping
  // the bright core distinct from the pale strip of sky above the lake.
  sky+=vec3(.229,.312,.177)*west*(1.-haze)*haze;
  float scatter=(.623*west*west+.081*pow(a,47.))*smoothstep(.0,.396,h)*(1.-.51*smoothstep(.205,.526,h));
  float core=.289*pow(a,181.)+.416*pow(a,646.)+3.*smoothstep(.99993,.999986,a);
  return sky+vec3(.991,1.,.459)*scatter+vec3(1.,.991,.933)*core*(1.-.64*cloud);
}
vec3 earlySky(vec3 ray,vec3 light,float field,float detail){
  float h=max(0.,ray.y);
  float a=clamp(dot(ray,light),0.,1.);
  float east=pow(a,5.);
  float air=exp(-5.7*h);
  vec3 upper=mix(vec3(.014,.103,.235),vec3(.119,.368,.724),exp(-h*3.25));
  vec3 lower=mix(vec3(.459,.512,.572),vec3(1.05,.534,.226),east);
  vec3 sky=mix(upper,lower,air);
  // The first light grazes the lower edges of cloud. Keep a blue
  // anti-solar sky across the lake instead of tinting every direction.
  float g=field*.61+detail*.39;
  float cover=smoothstep(.357,.615,g)*smoothstep(.021,.123,h);
  float rim=1.-smoothstep(.434,.651,g);
  vec3 cool=mix(vec3(.087,.181,.289),vec3(.306,.383,.505),.73*air+.27*detail);
  vec3 cloud=cool+rim*mix(vec3(.287,.337,.385),vec3(.791,.428,.183),east);
  cloud+=east*vec3(.318,.105,.034)*exp(-abs(h-.152)*4.8);
  sky=mix(sky,cloud,cover*.86);
  float glare=.19*pow(a,8.)+.59*pow(a,66.)+.84*pow(a,860.);
  float disk=smoothstep(.999936,.999984,a);
  return sky+vec3(1.,.581,.193)*(glare+disk*vec3(4.,5.,7.))*(1.-cover*.84);
}
vec3 eveningSky(vec3 viewDir,vec3 sunDir,float field,float detail){
  float h=max(0.,viewDir.y);
  float a=clamp(dot(viewDir,sunDir),0.,1.);
  float toward=pow(a,4.);
  float air=exp(-h*6.7);
  vec3 zenith=mix(vec3(.009,.041,.154),vec3(.157,.36,.716),exp(-h*2.41));
  vec3 low=mix(vec3(.352,.287,.338),vec3(.933,.304,.064),toward);
  vec3 rgb=mix(zenith,low,air);
  float warm=pow(a,24.);
  float horizon=exp(-abs(h-.057)*9.7);
  rgb+=vec3(.66,.185,.027)*horizon*warm;
  float g=.62*field+.38*detail;
  float wisps=smoothstep(.428,.65,g);
  float cover=wisps*smoothstep(.013,.157,h);
  float rim=1.-smoothstep(.46,.655,g);
  vec3 smoke=mix(vec3(.008,.021,.053),vec3(.065,.125,.245),detail);
  vec3 cloud=smoke+air*mix(vec3(.167,.134,.174),vec3(.513,.142,.059),toward);
  cloud+=mix(vec3(.19,.164,.183),vec3(.815,.519,.317),toward)*rim*exp(-h*2.22);
  rgb=mix(rgb,cloud,cover*.92);
  rgb+=vec3(1.6,.897,.37)*(1.-cover*.87)*
    (.31*pow(a,460.)+smoothstep(.999946,.999985,a));
  return rgb;
}`

/** Tight pools below the slanted luminaires. Model positions from axial.ts
 * use a local frame rotated by atan(0.25). Affect the two decks, inlaid
 * squares and rails of the bridge, never the lake between them. */
const gardenV=gardenLamps.map(([,z])=>'abs(uv.y-('+z.toFixed(3)+'))')
  .reduce((a,b)=>'min('+a+','+b+')')
export const deckIllumination=/* glsl */`
vec2 bridgeUV(vec3 p){
  vec2 d=p.xz-vec2(-121.7,184.3);
  return vec2(d.x-.25*d.y,d.y+.25*d.x)*.9701425;
}
vec3 bridgeLights(vec3 p){
  vec2 uv=bridgeUV(p);
  if(uv.x>2.5){
    // In the garden a much lower, diffuse fixture lights the raised
    // stone and foliage around each mast. The plaza floor uses the bake.
    vec2 delta=vec2(uv.x-${gardenLamps[0][0].toFixed(3)},${gardenV});
    float spread=dot(delta,delta);
    float fall=smoothstep(2.5,6.,uv.x)*(1.-smoothstep(2.3,4.9,p.y));
    return vec3(.69,.396,.143)*fall*(.75*exp(-.121*spread)+.21*exp(-.032*spread));
  }
  float lamp=-.24-13.4*clamp(floor((-uv.x-.24)/13.4+.5),0.,28.);
  float x=uv.x-lamp;
  float z=abs(uv.y)-10.17;
  vec2 v=vec2(x*.314,z*.23);
  float q=dot(v,v);
  float pool=(.35*exp(-q*.64)+1.11*exp(-q*1.94));
  float level=smoothstep(-.08,.173,p.y)*(1.-smoothstep(1.33,4.12,p.y));
  float edge=smoothstep(1.5,4.,abs(uv.y));
  float span=smoothstep(-381.,-378.,uv.x)*(1.-smoothstep(.1,2.5,uv.x));
  return vec3(1.,.307,.055)*pool*level*edge*span;
}`

// North and south supports look onto very different patches of sky.
// Project the nearest slab edge onto a vertical section. West light also
// bounces off the warm deck across the opening in the reference views.
export const bridgeConcrete=/* glsl */`
vec3 pierLight(vec3 rgb,vec3 pigment,vec3 point,vec3 n,float cloudAmount,
               float nightAmount,float morning,float late){
  if(point.y>=-.205||nightAmount>.98)return rgb;
  vec2 at=bridgeUV(point);
  if(at.x>0.||at.x< -379.1)return rgb;
  float z=abs(at.y);
  float setback=max(.06,min(z-3.2,13.8-z));
  float below=max(0.,-.22-point.y);
  float opening=below/(below+setback);
  float facing=clamp((n.x*.25+n.z)*.9701425*sign(at.y)*sign(z-8.5),0.,1.);
  float front=opening*facing;
  float sky=.095+.155*opening+.69*front;
  float sunset=max(morning*.67,late);
  vec3 skylight=mix(vec3(.716,.854,1.133),vec3(.904,.917,.928),max(cloudAmount,sunset));
  vec3 colour=rgb*sky*skylight;
  colour+=pigment*vec3(1.,.697,.36)*(.083+.56*front)*sunset;
  return mix(colour,rgb,nightAmount);
}
`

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

/** The rail's normal sweeps past the water, bank and sky as the eye
 * moves around the tube. Use a blurred hemisphere for brushed metal.
 * Keep the direct highlight and cloud occlusion from the standard BRDF. */
export const bridgeSteel=/* glsl */`
vec3 silverRail(vec3 rgb,vec3 tint,vec3 point,vec3 n,vec3 eye,vec3 light,
    float clouds,float night,float dusk,float morning,float west){
  if(point.y<.31||point.y>6.13)return rgb;
  vec2 location=bridgeUV(point);
  if(location.x>0.||location.x< -379.1||abs(location.y)>13.84)return rgb;
  float fade=1.-smoothstep(44.,84.,distance(point,cameraPosition));
  vec3 r=reflect(-eye,n);
  float horizon=1.-smoothstep(.027,.196,abs(r.y));
  float top=smoothstep(-.041,.19,r.y);
  float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  vec3 floorColour=mix(vec3(.091,.139,.164),vec3(.37,.309,.249),smoothstep(-.58,.2,-r.y));
  vec3 sky=mix(vec3(.722,.836,.993),vec3(.256,.43,.72),smoothstep(.08,.94,r.y));
  vec3 radiance=mix(floorColour,sky,top);
  radiance=mix(radiance,vec3(.206,.246,.166),horizon*.79);
  radiance=mix(radiance,vec3(.27,.305,.343)*(.644+.681*top),clouds*.88);
  radiance=mix(radiance,vec3(.032,.041,.083)*(.38+.63*top),night);
  if(morning>.5){
    float alignment=clamp(dot(light,r),0.,1.);
    radiance*=mix(vec3(.67,.508,.436),vec3(.92,.909,.972),top);
    radiance+=vec3(1.,.387,.081)*(.72*pow(alignment,7.)+2.7*pow(alignment,58.));
    // The tubes also return a broad, low band of warm light from the
    // opposite shore. Smooth by the angular pixel footprint on thin rods.
    float line=1.-smoothstep(1.51,1.61,point.y);
    float spread=clamp(.246+.47*fwidth(r.y),.246,.76);
    float glint=exp(-abs(r.y-.067)/spread);
    float western=clamp(dot(r.xz,-normalize(light.xz)),0.,1.);
    float bright=.28+.72*western*western;
    radiance+=vec3(4.51,1.004,.024)*line*glint*bright;
  }
  if(west>.5){
    float alignment=clamp(dot(light,r),0.,1.);
    radiance*=mix(vec3(.77,.63,.52),vec3(.96,.903,.812),top);
    radiance+=vec3(1.,.76,.42)*(.82*pow(alignment,8.)+3.83*pow(alignment,68.));
  }
  if(dusk>.5){
    float bearing=clamp(dot(normalize(r.xz+vec2(1.e-5)),normalize(light.xz)),0.,1.);
    float belt=exp(-7.1*abs(r.y-.054))*(.287+.713*bearing);
    vec3 air=mix(vec3(.115,.079,.067),vec3(.21,.238,.361),top);
    radiance=air+vec3(1.16,.38,.11)*belt+vec3(1.8,.59,.131)*belt*pow(bearing,12.);
  }
  return rgb+fade*(.38+.32*rim)*radiance*tint;
}
`
