import {hallReflection,hallOffset} from './hallGlazing'
import {wingReturn} from './wingGlazing'
import {teachingFrame} from './qimingLight'

// The UV spans stations on the whole curved front, also across bends.
export const serviceGlass=teachingFrame+hallReflection+wingReturn+/* glsl */`
varying vec2 serviceUV;
vec3 classroomScreen(vec3 p,vec3 outward,vec3 eye,vec3 tint,float cloud,
                     float rainHere,float low,float nights){
  vec3 local=teachingPoint(p);
  vec3 d=teachingAxis(reflect(eye,outward));
  float facing=abs(dot(eye,outward));
  float rim=pow(max(.0,1.-facing),3.);
  vec3 tangent=normalize(cross(vec3(0.,1.,0.),outward));
  // Offset the fabric behind the glazing, retaining parallax and
  // interpolating the highlighting through the lower transoms.
  float u=serviceUV.x+.231*dot(eye,tangent)/max(.35,facing);
  float v=serviceUV.y-.24*eye.y/max(.35,facing);
  float level=floor(max(0.,v-.47)/4.125);
  float wave=u/.249+.177*level+.034*sin(v*1.88+level*3.7)+.054*sin(u*7.71);
  float phase=wave*6.283185;
  float stepSize=fwidth(wave);
  float sharp=1.-smoothstep(.285,1.,stepSize);
  float ridge=cos(phase);
  float sheer=.89+sharp*(.203*ridge+.049*sin(phase*2.)-.077*cos(phase*3.));
  float weave=texture2D(hallNoise,vec2(u*.073,v*.057)).g;
  float code=textureLod(hallNoise,(floor(vec2(u/2.06,level))+vec2(118.5,19.5))/256.,.0).r;
  float colour=smoothstep(.124,.43,tint.g);
  // Parted folds facing the teaching street; light passes through the
  // rest of the drawn drapes. No geometry behind the opaque facade.
  float openSlit=1.-smoothstep(.515,.67,abs(u-22.25+.19*level));
  openSlit*=1.-smoothstep(1.,1.5,level);
  float openEnd=(1.-smoothstep(1.12,2.13,abs(u-8.04)))*(1.-smoothstep(.3,.9,level));
  float fade=1.-max(.63*openSlit,.54*openEnd);
  vec3 drape=mix(vec3(.14,.36,.39),vec3(.348,.548,.561),colour)*sheer*
    (.864+.24*weave)*(.64+.644*code)*fade;
  float deep=1.-smoothstep(2.11,5.44,p.y);
  drape*=mix(vec3(1.),vec3(.57,.74,.66),deep);
  vec3 reflected=mix(vec3(.058,.128,.162),vec3(.148,.423,.68),
                      smoothstep(-.117,.195,d.y))*(.93+.28*weave);
  reflected=mix(reflected,vec3(.512,.636,.686),cloud*.62);
  vec4 hall=wingOpposite(local,d);
  reflected=mix(reflected,hall.rgb,hall.a*.84);
  vec4 tree=hallFoliage(local+${hallOffset},d);
  reflected=mix(reflected,tree.rgb,tree.a*.83);
  vec3 clr=mix(drape,reflected,.25+.26*rim+.14*rainHere);
  float wide=smoothstep(19.1,19.3,serviceUV.x);
  vec3 silver=mix(vec3(.69,1.06,1.39),vec3(.38,.81,1.28),wide);
  vec3 shade=mix(vec3(.692,.71,.687),vec3(.473,.536,.504),wide);
  float value=clamp(1.02+1.65*(tint.g-.347),.74,1.3);
  clr*=mix(silver,shade,smoothstep(.04,.86,cloud))*value;
  clr*=mix(1.,mix(.805,1.23,wide),deep);
  // Keep blue reflections visible through the pale fabric in sunshine.
  clr*=mix(vec3(1.),vec3(.68,.716,.848),(1.-cloud)*(1.-wide));
  clr=mix(clr,clr*vec3(1.33,.795,.632),low);
  float on=step(.691,code);
  vec3 bulbs=vec3(1.137,.739,.342)*on*(.21+.57*colour)*sheer*fade;
  return mix(clr,bulbs+reflected*vec3(.055,.087,.152)+drape*.047,nights);
}
`

export const serviceVarying='varying vec2 serviceUV;\n'

// The left cell of the atlas holds a cabinet, the right a bank of slats.
// Blur the narrow highlight before it aliases at oblique viewing angles.
export const serviceGrille=serviceVarying+/* glsl */`
vec3 grilleTone(vec3 colour,float y,float cloud,float nights,float low){
  float phase=serviceUV.y*68.;
  float blur=clamp(fwidth(phase),.001,2.);
  float profile=.96+(.39*cos(phase*6.283185)+.11*sin(phase*12.56637))*
    (1.-smoothstep(.294,.81,blur));
  // Reflect the bright paving at the lowest band, and the shade of
  // the return above it. The upper bank has a deeper metal surround.
  float base=1.-smoothstep(3.7,5.49,y);
  float lip=smoothstep(.87,1.,serviceUV.y);
  float canopy=1.-smoothstep(5.4,17.,y);
  vec3 sky=mix(vec3(.225,.374,.655),vec3(.72,.68,.66),cloud);
  vec3 bed=mix(vec3(.604,.614,.612),vec3(1.07,1.,.95),cloud);
  vec3 metal=mix(sky*(.72+.53*canopy),bed,base);
  vec3 light=colour*metal*profile*(1.-.27*lip);
  light+=metal*(.082+.105*base)*profile;
  vec3 enamel=colour*vec3(1.37,1.54,1.63);
  return mix(mix(light,enamel,step(serviceUV.x,.5)),colour,max(nights,low));
}
`
