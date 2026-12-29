import * as T from 'three'
import {drawMirror,type MirrorPrograms} from './mirrorPrograms'
import type { Materials } from './materials'
import type { Area, Polygon, Quality } from '../core/types'
import { WaterPlanes,waterHeight,lakeLevel,canalWater } from '../core/elevation'
import { mirrorCamera,clipBelow } from './reflections'
import {selectSpray} from './waterside'
import {underBridge} from './underBridge'
import {lakeWind} from './lakeWind'
import {WaterSight} from './waterSight'
import {LakeSnapshot} from './lakeSnapshot'
import { Triangles } from '../core/geometry'
const vertex=`
varying float silt,canal,lake;
uniform mat4 mirror;
#ifdef MOVING_LAKE
uniform vec4 reuseWater;
varying float waterCoverage;
#endif
uniform float mirrorY;
varying vec4 screen;
varying vec3 world;
#include <fog_pars_vertex>
void main(){
  world=position;
  lake=1.-color.b;
  silt=1.-color.r;
  canal=1.-color.g;
  // A different-height distant pool shares the same sky direction.
  // This is exact on the primary plane and at infinity on all planes.
  vec2 sampleXZ=position.xz;
  #ifdef MOVING_LAKE
    // Each water polygon has a fixed height. At altitude the mirror
    // plane can lie between levels. Correct their parallax separately.
    float height=max(.01,cameraPosition.y-position.y);
    float gap=position.y-mirrorY;
    sampleXZ+=(reuseWater.w+gap)*(reuseWater.xy+reuseWater.z*(position.xz-cameraPosition.xz)/height);
    waterCoverage=1.-smoothstep(.025,.35,abs(gap)/height);
  #endif
  screen=mirror*vec4(sampleXZ.x,2.*mirrorY-position.y,sampleXZ.y,1.);
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
// The red channel stores bank shelter inside water polygons and ground
// occlusion elsewhere. Shallow pool edges have a weaker colour change.
const waterColour=/* glsl */`
varying float silt,canal,lake;
uniform float autumn,dawn,afternoon,golden,shoreTime;
${underBridge}
// The mirror also contains railings, footings and patches of dark
// water. Limit only incident sky light obstructed by a concrete slab.
vec3 underDeck(vec3 light,vec2 cover){
  vec3 warm=mix(vec3(.075,.079,.079),vec3(.059,.042,.029),max(dawn,golden));
  // Diffuse light returning from stone and the far opening survives
  // even when both the sky reflection and the solar path are blocked.
  vec3 bounce=vec3(.024,.009,.003)*max(dawn,golden);
  vec3 underside=warm*light/(warm+light)+bounce;
  return mix(light,underside,cover.y*(1.-night));
}
// In the steep 1700 view the sheltered channel shows olive water
// through the surface. A shallow view mainly sees the reflected deck.
// Retain reflections from the opening, piers, lights and crossing slabs.
vec3 channelWater(vec3 light,vec2 shelter,float sunlit,float ripple,float elevation){
  float clear=(1.-clouds)*(1.-night)*(1.-max(max(dawn,golden),twilight));
  float visible=shelter.x*clear*smoothstep(.036,.253,elevation);
  vec3 body=vec3(.045,.073,.021)*(.842+.309*ripple);
  body*=mix(.19,1.,shelter.y)*mix(.21,1.,sunlit);
  return mix(light,light*vec3(.174,.169,.093)+body*.85,visible);
}
// Near sunset, the bright horizon has a much stronger contribution
// along the reflected view. Preserve submerged edges of inlets and the
// ochre channel. The water under the camera gets no forward glare.
float westReflection(vec3 eye,float ripple){
  float alignment=clamp(dot(reflect(-eye,vec3(0.,1.,0.)),sun),0.,1.);
  float grazing=1.-smoothstep(.16,.304,eye.y);
  float sheen=(.146+1.18*grazing)*(.928+.178*(ripple-.5));
  return sheen*pow(alignment,6.)*(1.-.86*silt-.67*canal);
}
float stillDay(){
  return autumn*(1.-max(dawn,golden))*(1.-smoothstep(.01,.74,clouds))*(1.-smoothstep(.01,.37,night));
}
float openness(float r){
  return mix(.55+.45*r,r,step(world.y,-1.));
}

// Open, sunlit lake water. A steep eye sees the water body; a shallower
// view receives a bluer sky reflection. Retain the real mirror at eye
// level and the warmer, calmer water in the sheltered channel.
float clearSummer(){
  float overcast=max(autumn,smoothstep(.0,.8,clouds));
  return 1.-max(overcast,max(max(dawn,golden),max(night,twilight)));
}
// Through the calm, sunlit water where the outer deck blocks the
// reflected sky, the olive body colour dominates the blue surface.
vec3 outerWater(vec3 light,vec3 view,float variation,float sunlit){
  if(lake<.5||clearSummer()<.99||afternoon>.01)return light;
  vec2 lip=bridgeLip(world,view);
  if(lip.x<=0.)return light;
  vec3 body=vec3(.044,.073,.0245)*(.953+.103*variation);
  #ifdef FAST_LAKE
    // The lightweight shoulder of the tone curve clips dark greens.
    body*=1.243;
  #endif
  float glow=mix(.564,1.,lip.y)*mix(.3,1.,sunlit);
  return mix(light,body*glow+light*vec3(.092,.059,.05),lip.x);
}
float openDay(float basin,vec2 shelter){
  return lake*clearSummer()*(1.-shelter.x)*smoothstep(.20,.766,basin);
}
float lakeHorizon(float elevation){
  float angle=max(0.,.427-elevation);
  return 13.6*angle*angle*smoothstep(.034,.154,elevation);
}
vec3 deepSky(float day,float elevation,float shade){
  return vec3(.032,.171,.424)*day*lakeHorizon(elevation)*shade;
}
${lakeWind}
vec3 lakeBase(float openWater,float wave,float gloss,float shade){
  vec3 clear=mix(vec3(.012,.069,.128),vec3(.036,.149,.198),wave);
  vec3 reed=mix(vec3(.021,.046,.022),vec3(.062,.122,.070),wave);
  vec3 water=mix(reed,clear,smoothstep(.07,.96,openWater));
  water=mix(water,vec3(.10,.196,.213),clouds*(.45+.33*openWater));
  // The Jiang’an River in the bridge panoramas is ochre. Keep this
  // local to its own vertices, including in motion and on low quality.
  vec3 earth=mix(vec3(.163,.139,.047),vec3(.554,.419,.189),.32*wave+.68*openWater);
  earth*=mix(vec3(1.),vec3(.79,.82,1.05),clouds);
  water=mix(water,earth,silt);
  // Tree-lined waterway with short fetch and an olive cast.
  vec3 basin=mix(vec3(.021,.035,.012),vec3(.053,.089,.046),.61*openWater+.39*wave);
  water=mix(water,basin,canal*.86);
  vec3 sky=mix(vec3(.113,.283,.541),vec3(.63,.72,.76),clouds);
  float clearFall=stillDay();
  water*=mix(vec3(1.),vec3(.79,.72,.57),clearFall);
  sky=mix(sky,vec3(.48,.423,.36),clearFall);
  return mix(water,sky,gloss*(.43+.57*openWater)*(1.-silt*.62-canal*.45))*(1.-night*.93)*(.32+.68*shade);
}`
const simpleWater=`
#define FAST_LAKE
uniform float crestTime;
uniform sampler2D noiseMap,shadowMap2D;
uniform float night,clock,clouds,rain,twilight;
uniform vec3 sun;
varying vec3 world;
#include <fog_pars_fragment>
${waterColour}
void main(){
  vec2 pos=world.xz;
  vec3 view=normalize(cameraPosition-world);
  vec2 cover=deckCover(world,view,sun,distance(world,cameraPosition));
  float openSun=1.-cover.x*(1.-clouds)*(1.-night);
  float horizon=1.-clamp(view.y,0.,1.);
  float gloss=.099+.139*horizon*horizon*horizon;
  vec2 waves=texture2D(noiseMap,pos*vec2(.00053,.00085)+clock*.001).rg;
  vec2 basin=texture2D(shadowMap2D,pos/vec2(3072.,-2048.)+.5).rg;
  vec2 shelter=bridgeShelter(world);
  float openWater=openness(basin.r),day=openDay(openWater,shelter);
  float body=mix(waves.r,.5,.87*day);
  float shade=mix(basin.g,.83,max(afternoon,max(dawn,golden)));
  vec3 rgb=lakeBase(openWater,body,gloss,shade);
  if(clearSummer()>.0){
    vec4 flecks=texture2D(noiseMap,pos*vec2(.009,.016)+vec2(clock*.003,-clock*.004))-.5;
    // Two short packets use the otherwise idle channels of this sample.
    vec2 cycles=pos.x*vec2(1.72,2.24)+pos.y*vec2(2.05,-1.35);
    vec2 visible=1.-smoothstep(.35,.56,max(abs(dFdx(cycles)),abs(dFdy(cycles))));
    vec2 phase=6.2831853*(cycles-crestTime*vec2(2.044,2.0207));
    float wave=dot(visible*(sin(phase)*flecks.rg+cos(phase)*flecks.ba),vec2(.060,.061));
    float air=(1.-shoreWeight())*smoothstep(.11,.26,view.y)*(1.-smoothstep(.42,.68,view.y));
    rgb+=deepSky(day,view.y,shade)+day*(.098*flecks.g+wave*air)*shade;
    rgb+=day*shade*smoothstep(.028,.14,view.y)*(vec3(.035,.061,.095)+vec3(.138,.139,.215)*lakeHorizon(view.y));
  }
  if(clearSummer()>0.&&shoreWeight()>0.){
    float low=lowLake(day,view.y,cover)*mix(.518,1.,downWind(view));
    float slope=windSlope(pos,shoreTime,view);
    rgb=mix(rgb,shoreLight(view,slope,shade)*1.296,low);
  }
  if(golden>.5){
    vec3 r=reflect(-view,vec3(0.,1.,0.));
    float facing=clamp(dot(r,sun),0.,1.);
    rgb+=vec3(.825,.834,.764)*(.36+.64*openness(basin.r))*westReflection(view,waves.r);
    rgb=rgb*vec3(.83,.93,.786)+openSun*gloss*vec3(1.,.879,.595)*(.88*pow(facing,9.)+3.12*pow(facing,96.));
  }
  if(dawn>.5){
    vec3 r=reflect(-view,vec3(0.,1.,0.));
    float hot=pow(clamp(dot(r,sun),0.,1.),23.);
    rgb=rgb*vec3(.81,.723,.621)+openSun*hot*vec3(1.39,.686,.155)*gloss;
  }
  if(twilight>.5){
    vec3 gaze=normalize(world-cameraPosition);
    float hot=pow(clamp(dot(gaze.xz,normalize(sun.xz)),0.,1.),9.);
    rgb=rgb*vec3(.92,.81,.72)+openSun*hot*vec3(.38,.154,.056)*gloss;
  }
  rgb*=.75+.25*openSun;
  rgb=underDeck(rgb,cover);
  rgb=channelWater(rgb,shelter,openSun,waves.r,view.y);
  rgb=outerWater(rgb,view,waves.r,openSun);
  rgb*=.61+(waves.g-.5)*.055;
  gl_FragColor=vec4(clamp((rgb*(2.51*rgb+.03))/(rgb*(2.43*rgb+.59)+.14),0.,1.),1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

const fragment=`
uniform sampler2D reflection, noiseMap, shadowMap2D;
uniform float clock, night, rain, clouds, reflectAmt, twilight,crestTime;
#ifdef MOVING_LAKE
varying float waterCoverage;
#endif
#if defined(MOVING_LAKE) && !defined(TONE_MAPPING)
  // The offscreen motion target has no implicit tone mapping.
  #include <tonemapping_pars_fragment>
#endif
uniform vec3 sun;
varying vec4 screen;
varying vec3 world;
#include <fog_pars_fragment>
${waterColour}

// Wind ripples in metres. Vary both quadratures of each wave locally
// so crests can fade in and out without a fixed lattice of crossings.
float shortWaves(vec2 pos,float time,vec3 eye){
  // Gravity-wave frequencies use f = sqrt(g |k| / (2π)), k in cycles/m.
  vec4 cycles=pos.x*vec4(.49,1.72,2.24,2.35)+pos.y*vec4(-.11,2.05,-1.35,2.75);
  vec4 footprint=max(abs(dFdx(cycles)),abs(dFdy(cycles)));
  vec4 visible=1.-smoothstep(0.35,0.56,footprint);
  vec4 facing=abs(eye.x*vec4(.9757,.6428,.8565,.6497)+eye.z*vec4(-.219,.7661,-.5162,.7602));
  visible*=.284+.716*facing;
  vec4 a=texture2D(noiseMap,pos*vec2(0.0052,0.008)-time*vec2(.0026,.0015))-.5;
  vec4 b=texture2D(noiseMap,pos*vec2(0.0073,0.012)-time*vec2(.0032,.0022))-.5;
  vec4 phase=6.2831853*(cycles-time*vec4(.8855,2.044,2.0207,2.3765));
  vec4 packet=sin(phase)*a+cos(phase)*b;
  return dot(packet*visible,vec4(.022,.059,.069,.088));
}
// A small expanding ring in each active cell. The phase, offset and
// lifetime are decorrelated so showers do not form a regular lattice.
vec2 rainRing(vec2 position,float tick){
  vec2 cell=floor(position);
  vec3 seed=texture2D(noiseMap,(cell+.5)/256.).rgb;
  vec2 offset=fract(position)-.31-.38*seed.xy;
  float age=fract(seed.z*4.18+tick);
  float r=length(offset);
  float pulse=(r-.31*age)*61.;
  float edge=exp(-abs(pulse)*.47)*sin(pulse);
  return offset/(r+.001)*edge*(1.-age);
}
void main(){
  vec2 pos=world.xz;
  vec3 eye=cameraPosition-world;
  float d=length(eye);
  vec3 v=eye/d;
  float t=clock;
  vec2 basin=texture2D(shadowMap2D,pos/vec2(3072.,-2048.)+.5).rg;
  float openWater=openness(basin.r),shade=mix(basin.g,.83,max(afternoon,max(dawn,golden)));
  vec2 cover=deckCover(world,v,sun,d);
  float openSun=1.-cover.x*(1.-clouds)*(1.-night);
  // Blocking the solar disk removes direct glints but leaves a broad
  // patch of sky. Treat that independently from the reflected slab.
  float direct=shade*openSun;
  float ambient=shade*(.77+.23*openSun);
  vec2 shelter=bridgeShelter(world);
  float lowView=1.-smoothstep(.022,.197,v.y);
  // SCU 35321. Under a diffuse sky with light wind the columns and
  // window strips remain legible in the lower part of the lake.
  float quiet=lake*clouds*(1.-rain)*(1.-smoothstep(.14,.38,v.y));
  float calm=max(stillDay(),.57*max(dawn,golden))*lowView;
  float wind=(.39+.61*openWater)*(1.-.42*night)*(1.-.32*calm)*(1.-.38*canal)*(1.-.39*quiet);
  wind*=1.-.58*shelter.x*(1.-rain)*(1.-night);
  vec2 n=texture2D(noiseMap,pos*vec2(.009,.016)+vec2(t*.003,-t*.004)).rg-.5;
  n+=.64*(texture2D(noiseMap,pos*vec2(.021,.043)+vec2(-t*.008,t*.006)).gb-.5);
  #ifndef MOVING_LAKE
    n+=.52*(texture2D(noiseMap,pos*.0035+vec2(.01,t*.002)).rg-.5);
  #endif
  n+=(.32+rain*.98)*(texture2D(noiseMap,pos*.113-t*.028).ba-.5);
  // A shorter wind ripple rides on the longer waves. Its texture mips
  // fade before it shimmers in the distance. Sheltered inlets stay calmer.
  vec2 windUV=vec2(.85*pos.x-.53*pos.y,.53*pos.x+.85*pos.y);
  vec2 capillary=texture2D(noiseMap,windUV*vec2(.018,.073)+t*vec2(.001,-.023)).gb-.5;
  n=(n+capillary*vec2(.58,.91))*mix(wind,1.,rain*.65);
  float fade=1.-smoothstep(60.,1300.,d);
  #ifndef MOVING_LAKE
  if(rain>.1&&d<65.){
    n+=rain*(1.-smoothstep(25.,65.,d))*
      (rainRing(pos*1.54,t*1.38)+rainRing(pos.yx*1.31+3.2,t*1.72).yx)*1.66;
  }
  #endif
  vec3 normal=normalize(vec3(n.x*.10,1.,n.y*.137));
  vec2 refuv=(screen.xy/max(.01,screen.w))*.5+.5;
  float edged=smoothstep(.0,.045,min(min(refuv.x,refuv.y),min(1.-refuv.x,1.-refuv.y)));

  float incidence=max(0.,dot(normal,v));
  float fresnel=.113+.63*pow(1.-incidence,3.54);
  float sparkle=pow(max(0.,dot(reflect(-sun,normal),v)),212.);
  vec2 waves=texture2D(noiseMap,pos*vec2(.00053,.00085)+clock*.001).rg;
  float day=openDay(openWater,shelter);
  float body=mix(waves.r,.5,.87*day);
  vec3 base=lakeBase(openWater,body,.068+fresnel*.153,ambient);
  float skylight=1.;
  float visibleSlopes=lowLake(day,v.y,cover);
  float resolved=visibleSlopes*mix(.518,1.,downWind(v));
  float slope=0.;
  vec3 shore=vec3(0.);
  if(clearSummer()>0.&&shoreWeight()>0.){
    slope=windSlope(pos,shoreTime,v);
    shore=shoreLight(v,slope,ambient);
  }
  #ifdef MOVING_LAKE
    edged*=waterCoverage;
    bool canReflect=screen.w>.01&&edged>0.;
  #else
    bool canReflect=true;
  #endif
  float sheen=0.;
  if(golden>.5){
    sheen=westReflection(v,1.-smoothstep(.04,.21,length(n)));
    // If moving without a current mirror or on low quality, use the
    // sky estimate only. Fade it out as the actual image takes over.
    float missing=1.-(canReflect?reflectAmt*edged:0.);
    base+=vec3(.69,.707,.655)*sheen*(.27+.73*openWater)*missing;
  }
  if(reflectAmt>0.&&canReflect){
    // Spread the reflection predominantly along the screen-space vertical
    // at grazing angles. Keep a crisp core to retain lamps and window lights.
    // A low eye sees a much longer band of surface at grazing angles.
    // Retain the reflected dark shoreline and damp the horizontal blur.
    float low=lowView*(1.-rain*.88);
    vec2 lean=vec2(1.-.864*quiet,1.-.28*quiet);
    vec2 duv=clamp(refuv+lean*n*(.009+.018*rain)*mix(.41,1.,fade)*(vec2(1.)-vec2(.45,.14)*low),.001,.999);
    float blur=mix(.823,.705,afternoon*(1.-smoothstep(.074,.148,v.y)));
    duv.y=clamp(duv.y+resolved*(slope*blur+.08*min(.17,v.y)),.001,.999);
    #ifdef MOVING_LAKE
    vec3 reflected=texture2D(reflection,duv).rgb;
    #else
    vec2 spread=vec2(.0018,.0073)*lean*wind*(.57+fresnel+rain*.53);
    vec3 reflected=texture2D(reflection,duv).rgb*.52+
      (texture2D(reflection,duv+spread).rgb+texture2D(reflection,duv-spread).rgb)*.24;
    #endif
    reflected=min(reflected,vec3(1.28));
    // The mirror already includes aerial haze. Avoid lifting shaded trees
    // twice under a pale sky. Keep the brightest sky and glass highlights.
    float diffuse=dot(reflected,vec3(.235,.676,.089));
    float air=smoothstep(.067,.592,diffuse);
    vec3 lakeLight=mix(vec3(.426,.43,.45),vec3(.498,.439,.396),air);
    float leaves=smoothstep(.051,.298,reflected.r-reflected.b);
    lakeLight+=vec3(.212,.167,.052)*leaves*(1.-smoothstep(.47,.83,diffuse));
    reflected=mix(reflected,max(vec3(.006),reflected-vec3(.023,.020,.015))*lakeLight,calm);
    if(dawn>.5)reflected*=vec3(.884,.748,.678);
    float skyBias=smoothstep(.22,.81,reflected.b+reflected.r*.3);
    // A broken reflection off the near waves. Keep the mirror's
    // colour at the shoreline and return towards diffuse skylight.
    float grazing=1.-smoothstep(.005,.064,v.y);
    vec3 returned=reflected/(1.+1.72*reflected);
    vec3 shape=returned-vec3(.097,.119,.162);
    // The rippled surface mixes sunlit warm reflections with cool sky.
    // Retain the reflected structure and the contrast of leaves and shade.
    if(afternoon>.5){
      float warm=smoothstep(.0,.086,returned.r-returned.b)*smoothstep(-.06,.003,returned.r-returned.g);
      float scatter=day*warm*smoothstep(.002,.038,v.y)*(1.-smoothstep(.09,.21,v.y));
      shape=mix(shape,vec3(-.058,-.018,.033),scatter*0.970);
      // Shallow waves still carry a coherent band of dark trees and
      // bright sky near the horizon. Reflect this before adding glare.
      float edge=day*(1.-smoothstep(.065,.167,v.y));
      float bias=dot(returned,vec3(.213,.715,.072))-.123;
      shape+=edge*(1.-warm)*vec3(.88,1.,.95)*(bias*.22+.005);
    }
    shore+=shape*.774*(1.-skyBias)*edged*reflectAmt;
    shore=mix(shore,reflected,edged*reflectAmt*grazing*.40*(1.-skyBias));
    skylight=mix(1.,mix(.10,1.,skyBias),edged*reflectAmt);
    reflected=mix(reflected,vec3(.158,.402,.711),day*.339*skyBias*smoothstep(.092,.24,v.y));
    // More facets tilt away from the sky when looking along the
    // prevailing ripple direction. Limit the loss to real skylight.
    float alongWind=abs(dot(v.xz,windAxis));
    float loss=day*skyBias*smoothstep(.41,.81,alongWind)*smoothstep(.031,.13,v.y);
    reflected*=1.-vec3(.224,.213,.156)*loss;
    float fill=mix(.32,.115,openWater*(1.-night));
    float reflectionAmt=mix(min(.935,fresnel+fill),fresnel*.43,skyBias);
    float power=reflectionAmt*(.41+.59*ambient);
    power=mix(power,min(.87,power+.23*(1.-skyBias)),canal*(1.-night));
    float horizon=mix(.977,.78,skyBias*smoothstep(-.09,.15,reflected.b-reflected.r*.53));
    power=mix(power,mix(horizon,.987,calm),low*(1.-night*.77));
    if(golden>.5){
      // Only the sky portion is lifted. Dark shores, piers and tree
      // reflections retain their contrast at water level.
      power=mix(power,max(power,min(.968,power+skyBias*sheen)),smoothstep(.038,.155,v.y));
    }
    if(quiet>.001){
      // The broad sky remains cold. The deeply shaded shore reflects
      // very little diffuse sky at a grazing angle.
      float bright=smoothstep(.19,.68,diffuse);
      vec3 wash=mix(vec3(1.04,.93,.755),vec3(.935,.805,.704),bright);
      float grey=dot(reflected,vec3(.23,.68,.09));
      float colour=max(0.,max(reflected.r,max(reflected.g,reflected.b))-grey);
      float occluded=1.-smoothstep(.036,.143,diffuse);
      vec3 shade=reflected+.248*(reflected-grey)*(1.-bright);
      shade=max(shade,.54*reflected);
      shade*=1.-.48*occluded+.263*smoothstep(.05,.119,colour);
      // Diffuse return still reaches the water between dense trees.
      shade+=vec3(.011,.014,.014)*occluded;
      reflected=mix(reflected,max(vec3(.003),shade*wash),quiet);
      power=mix(power,.987,quiet*(1.-skyBias)*(1.-smoothstep(.117,.209,v.y)));
    }
    base=mix(base,reflected,edged*reflectAmt*power*(1.-silt*(.34+.29*skyBias)*(1.-.69*night)));
  }
  base+=deepSky(day,v.y,ambient)*skylight;
  float clearView=smoothstep(.028,.14,v.y);
  // Parts of the surface outside the mirror still return sky light.
  float missing=1.-(canReflect?edged*reflectAmt:0.);
  base+=day*ambient*missing*clearView*(vec3(.017,.022,.037)+vec3(.056,.063,.082)*lakeHorizon(v.y));
  base=mix(base,max(vec3(.003),shore),resolved);
  base=underDeck(base,cover);
  base=channelWater(base,shelter,openSun,waves.r,v.y);
  float glints=(.39*n.y+.23*n.x+capillary.y*wind*.74)*.069;
  float dayRipple=day*smoothstep(.032,.156,v.y)*(1.-smoothstep(.42,.68,v.y));
  glints*=1.+dayRipple*(-.23+2.21*lakeHorizon(v.y));
  if(clearSummer()>.0)glints+=dayRipple*shortWaves(pos,crestTime,v);
  glints*=(1.-.93*visibleSlopes)*(1.-.846*quiet);
  base+=mix(vec3(.93,1.,1.06),vec3(.578,1.,1.22),dayRipple)*glints*fade*(1.-night*.91)*(1.-calm*.73)*(.49+.51*ambient)*(1.-.7*cover.y);
  vec3 sunColor=mix(vec3(1.,.89,.64),vec3(1.72,.63,.25),twilight);
  if(dawn>.5){
    sunColor=vec3(1.94,.946,.263);
    float east=clamp(dot(normalize(-v.xz+vec2(.00001)),normalize(sun.xz)),0.,1.);
    float path=pow(east,32.)*exp(-abs(v.y-sun.y)*7.2);
    float wave=clamp(.63+2.*n.x-1.1*n.y,0.,1.);
    base+=sunColor*(.155+fresnel*.43)*wave*path*direct;
  }
  if(golden>.5){
    sunColor=vec3(1.62,1.167,.568);
    float west=clamp(dot(reflect(-v,vec3(0.,1.,0.)),sun),0.,1.);
    float rough=clamp(.68+.42*n.y+.61*n.x,0.,1.);
    base*=vec3(.937,.958,.826);
    base+=sunColor*(.11*pow(west,8.)+.47*pow(west,84.))*(.65+fresnel)*rough*direct;
  }
  base+=sunColor*sparkle*2.05*(1.-clouds)*(1.-night)*direct;
  if(twilight>.5){
    float band=pow(clamp(dot(normalize(-v.xz+.00001),normalize(sun.xz)),0.,1.),7.);
    float lightPath=band*exp(-max(0.,v.y-.027)*6.85);
    float breaks=clamp(.72+n.x*1.43+n.y*.65,0.,1.);
    base+=sunColor*lightPath*breaks*(.132+.19*fresnel)*(.24*openSun+.76*direct);
  }
  base=outerWater(base,v,waves.r,openSun);
  gl_FragColor=vec4(max(vec3(0.),base),1.);
  #if defined(MOVING_LAKE) && !defined(TONE_MAPPING)
    gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb);
  #else
    #include <tonemapping_fragment>
  #endif
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

export type Arrival=false|'walk'|'photo'|'aerial'
export class Lake {
  private rt:T.WebGLRenderTarget
  private readonly boundaries:T.Box3[]=[]
  private planes:WaterPlanes
  private readonly sight?:WaterSight
  private mirrorY={value:lakeLevel}
  private cam=new T.PerspectiveCamera()
  private transform=new T.Matrix4()
  private readonly snapshot=new LakeSnapshot()
  private crestTime={value:0}
  private shoreTime={value:0}
  private lastCrest=-Infinity
  private reflectAmt={value:0}
  private needs=true
  private last=-5
  readonly mesh:T.Mesh
  private standard:T.ShaderMaterial
  private light:T.ShaderMaterial
  private moving:T.ShaderMaterial
  // A lightweight compile-only view, never added to the visible scene.
  motionMesh(quality:Quality){
    return new T.Mesh(this.mesh.geometry,quality==='low'?this.light:this.moving)
  }
  constructor(data:Area[],m:Materials,floatColor:boolean,earth?:Polygon[]) {
    this.rt=new T.WebGLRenderTarget(512,320,{type:floatColor?T.HalfFloatType:T.UnsignedByteType})
    this.cam.layers.enable(2)
    this.planes=new WaterPlanes(data)
    const g=new Triangles()
    data.filter(a=>a.layer==='water').forEach(a=>{
      const wl=waterHeight(a)
      // Tuck the edge a few centimetres beneath the revetment to avoid
      // thin cracks from rounding two independently packed vertex buffers.
      if(a.channel){
        const outline=a.plan[0]
        g.face([a.channel.map(([x,z],j)=>[x+.01*(outline[j][0]-x),z+.01*(outline[j][1]-z)])],wl,0x00ffff)
      }else{
        // A zero green channel marks a canal. Zero blue marks the main
        // lake only, preserving the level and tint of the long waterway.
        g.face(a.plan,wl,wl===canalWater?0xff00ff:a.id==='r9454822'?0xffff00:0xffffff)
      }
      // Bounds of small pools are kept separate. A road without a body
      // of water in its view does not need to draw another campus.
      this.boundaries.push(new T.Box3().setFromPoints(a.plan[0].map(([x,z])=>new T.Vector3(x,wl,z))))
    })
    const shader=new T.ShaderMaterial({uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ...m.env,shoreTime:this.shoreTime,crestTime:this.crestTime,mirrorY:this.mirrorY,
      reuseWater:{value:this.snapshot.sample},mirror:{value:this.transform},
      reflection:{value:this.rt.texture},noiseMap:{value:m.noise},
      shadowMap2D:{value:m.groundMap},reflectAmt:this.reflectAmt
    },vertexShader:vertex,fragmentShader:fragment,fog:true,vertexColors:true,side:T.FrontSide})
    this.standard=shader
    this.light=new T.ShaderMaterial({uniforms:shader.uniforms,vertexShader:vertex,fragmentShader:simpleWater,fog:true,vertexColors:true,side:T.FrontSide})
    this.moving=new T.ShaderMaterial({uniforms:shader.uniforms,vertexShader:vertex,fragmentShader:fragment,
      defines:{MOVING_LAKE:1},fog:true,vertexColors:true,side:T.FrontSide})
    this.mesh=new T.Mesh(g.bake(),shader)
    this.mesh.name='明远湖和校园水体'
    if(earth)this.sight=new WaterSight(earth,this.mesh.geometry,this.planes)
  }
  changed(){this.needs=true}
  discard(){
    this.snapshot.invalidate()
    this.reflectAmt.value=0
    this.needs=true
    this.last=-5
  }
  private inReach(camera:T.PerspectiveCamera,quality:Quality,frustum:T.Frustum,limit=880,fast=false){
    const h=camera.position.y
    if(quality==='low'||h>560||h<=lakeLevel)return false
    if(!this.boundaries.some(b=>frustum.intersectsBox(b)&&b.distanceToPoint(camera.position)<limit))return false
    return fast||!this.sight||this.sight.possible(camera,frustum)
  }
  preparePrograms(camera:T.PerspectiveCamera,quality:Quality,frustum:T.Frustum){
    this.mesh.material=this.standard
    if(!this.inReach(camera,quality,frustum))return
    const p=camera.position,y=this.planes.nearest(p.x,p.z)
    if(p.y>y)return y
  }
  // At 2.38 Hz the fastest crest can cross nearly half a period in
  // a slow .18 s scene step. The more contrasty near waves need
  // a shorter step still. Leave the long currents on scene time.
  private advanceCrests(t:number){
    const dt=Math.max(0,t-this.lastCrest)
    this.crestTime.value+=Math.min(.045,dt)
    this.shoreTime.value+=Math.min(.026,dt)
    this.lastCrest=t
  }
  /** Render a mirrored camera only when the observer or scene has changed.
   * Top surfaces and water are on layer 1, hidden from this pass. */
  update(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,t:number,quality:Quality,moved:boolean,frustum:T.Frustum,fast=false,arrival:Arrival=false,shared?:MirrorPrograms) {
    this.advanceCrests(t)
    this.mesh.material=!fast?this.standard:quality==='low'?this.light:this.moving
    const h=camera.position.y
    // Seed a single reflection from the simplified geometry when opening
    // on foot near the lake. Further gestures reuse it as usual. Preserve
    // the original full camera and render target for the restored view.
    const preview=arrival&&fast&&h<48
    // A winding river's bounding box covers inland courtyards too.
    // Restrict this second test to checked eye-level photo arrivals.
    // Keep walk-ins, high viewpoints and every full draw unchanged.
    const limit=preview?42:880
    const inland=preview&&arrival==='photo'&&h<=3&&this.sight&&
      !this.sight.nearOpening(camera.position.x,camera.position.z,limit+1)
    if(inland||!this.inReach(camera,quality,frustum,limit,fast)){
      this.discard()
      return
    }
    if(fast&&!preview){
      this.reflectAmt.value=this.snapshot.reuse(camera.position,t)
      this.needs=true
      this.last=-5
      return
    }
    if(moved)this.needs=true
    if(!this.needs||t-this.last<(quality==='high'?.061:.14))return
    const size=preview?Math.min(256,Math.round(320*camera.aspect)):quality==='high'?768:448
    const height=preview?Math.min(320,Math.round(size/camera.aspect)):Math.max(200,Math.min(820,Math.round(size/camera.aspect)))
    this.rt.setSize(Math.max(1,size),Math.max(1,height))
    const wl=this.planes.nearest(camera.position.x,camera.position.z)
    if(h<=wl){
      this.discard()
      return
    }
    this.mirrorY.value=wl
    selectSpray(this.cam,wl,preview)
    mirrorCamera(this.cam,camera,wl)
    clipBelow(this.cam,wl-.012)
    this.transform.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse)
    const saved=renderer.getRenderTarget(),shadows=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    this.mesh.visible=false
    try {
      drawMirror(renderer,scene,this.cam,this.rt,shared)
    } finally {
      renderer.setRenderTarget(saved)
      renderer.shadowMap.needsUpdate=shadows
      this.mesh.visible=true
    }
    this.reflectAmt.value=1-T.MathUtils.smoothstep(h,230,560)
    this.snapshot.capture(camera.position,wl,t,this.reflectAmt.value)
    this.last=t;this.needs=false
  }
}
