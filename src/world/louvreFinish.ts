import {avenueLight} from './avenueLight'
import {teachingFrame} from './qimingLight'

// S is 0..1 across either long bay and 2..3 across an end. T runs from
// the lower bend to the concealed edge. The short downstand uses T<0.
export const foldVarying='varying vec2 foldUV;\n'
export const louvreFinish=teachingFrame+avenueLight+foldVarying+/* glsl */`
uniform vec3 groundSky,groundBeam;
vec3 foldedEnamel(vec3 pos,vec3 n,vec3 pigment,vec3 beam,float clear,float cloudsHere,float wet,float nights){
  vec3 p=teachingPoint(pos);
  vec3 eye=normalize(cameraPosition-pos);
  float slope=step(.0,foldUV.y);
  float t=clamp(foldUV.y,0.,1.);
  float along=foldUV.x-2.*step(1.5,foldUV.x);
  float top=smoothstep(.61,1.,t);
  float foot=smoothstep(.1,1.04,p.y);
  float free=smoothstep(.0,.087,min(along,1.-along));
  // Even in sunlight each folded blade shades the back of the blade
  // below. The end channels and the plinth block part of the sky.
  float width=clamp(fwidth(t),.004,1.);
  float edge=1.-smoothstep(.037-.5*width,.037+.5*width,t);
  float occlusion=(.78+.22*free)*(.725+.275*foot)*(1.-.33*top);
  float leaves=clear>.001?clear*ginkgoShade(p):.0;
  float incidence=max(.0,dot(beam,n));
  vec3 ambient=groundSky*vec3(.343,.427,.491);
  vec3 direct=groundBeam*incidence*(.102-.054*leaves)*(1.-.42*t);
  vec3 body=pigment*(ambient+direct)*occlusion;
  body*=mix(.63,1.,slope)*(1.-.21*wet);
  // Grazing sightlines see the open lane and the light band of sky
  // beyond the folds. Steeper ones mostly see the paint and next fold.
  float gaze=clamp(abs(dot(eye,n)),.0,1.);
  float grazing=pow(1.-gaze,4.);
  vec3 reflected=teachingAxis(reflect(-eye,n));
  float high=smoothstep(-.051,.096,reflected.y);
  // A slightly rolled fold spreads the bright horizon across its face.
  // Keep this lobe broad when the blade is less than two pixels high.
  float bend=reflected.y+.112*(t-.47);
  float band=(bend-.117)/(.029+.021*width);
  float sheen=exp(-band*band)*smoothstep(.43,1.38,p.y);
  float ridge=.94+.086*cos(5.7*t+1.7)+.685*sheen*clear;
  vec3 haze=mix(vec3(.837,.666,.628),vec3(.787,.804,.851),cloudsHere);
  vec3 glint=groundSky*haze*(.009+.260*grazing)*(.31+.69*high)*ridge;
  glint*=(1.-.29*leaves)*(1.+.32*wet);
  float rim=mix(.047+.092*grazing,.084*grazing,1.-slope);
  return body+(1.-.8*nights)*occlusion*(glint*mix(.31,1.,slope)+groundSky*edge*rim);
}
`
