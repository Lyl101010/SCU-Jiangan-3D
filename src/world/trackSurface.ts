import {track} from '../model/trackPlan'

const {yaw,centre:[x,z],straight,inner,width,line,dashStart,dashPitch,dashLength,dashEnd,
  tick,tickOffset,tickLength,lightX,lightZ}=track
const f=(v:number)=>v.toFixed(7)
const c=f(Math.cos(yaw)),s=f(Math.sin(yaw))

// One ground plane in both renderers. Integrating each stripe over a
// pixel removes the flicker of thin lines viewed from the end of a lane.
export const trackSurface=/* glsl */`
vec2 trackLocal(vec2 p){
  return mat2(${c},${s},-${s},${c})*(p-vec2(${f(x)},${f(z)}));
}
float trackBand(float d,float w,float px){
  return clamp((.5*(w+px)-abs(d))/px,0.,min(1.,w/px));
}
vec3 trackColour(vec2 world,sampler2D grain){
  const float span=${f(straight)},radius=${f(inner)},lane=${f(width)};
  const float thick=${f(line)};
  vec2 p=trackLocal(world);
  float r=length(vec2(p.x,max(abs(p.y)-span,0.)))-radius;
  float dr=max(.0001,fwidth(r));
  vec2 dp=max(vec2(.0001),fwidth(p));
  float border=clamp(floor(r/lane+.5),0.,8.);
  float line=trackBand(r-border*lane,thick,dr);
  float outer=8.*lane;
  line=mix(line,trackBand(r-.5*outer,outer,dr)*thick/lane,smoothstep(.55,1.4,dr/lane));

  // Straight tangent south of the eastern bend. Only the outermost line
  // is solid here. Keep a clear apron outside the eight lanes.
  vec2 v=(p-vec2(radius,span))/lane;
  float k=clamp(floor(v.x+.5),0.,8.);
  float run=trackBand(v.y-${f(dashEnd/2)},${f(dashEnd)},dp.y/lane);
  float t=mod(v.y-${f(dashStart-(dashPitch-dashLength)/2)},${f(dashPitch)})-${f(dashPitch/2)};
  float dash=trackBand(t,${f(dashLength)},dp.y/lane);
  float extra=trackBand((v.x-k)*lane,thick,dp.x)*run*(k>7.5?1.:dash);
  line=max(line,extra);
  float dx=v.x-clamp(floor(v.x),0.,7.)-${f(tickOffset)};
  float tip=smoothstep(-.019,.129,dx);
  float dy=v.y-${f(tick)}-.085*dx-.017*tip;
  float yellow=trackBand(dx,${f(tickLength)},dp.x/lane)*trackBand(dy,.038+.044*tip,dp.y/lane);

  vec3 rubber=vec3(.263,.068,.065);
  float grass=1.-smoothstep(-.55*dr,.55*dr,r);
  float blade=sin(p.y*.525);
  vec3 lawn=mix(vec3(.107,.255,.059),vec3(.156,.318,.088),smoothstep(-.06,.06,blade));
  vec3 base=mix(rubber,lawn,grass);
  base=mix(base,vec3(.735,.306,.046),yellow);
  base=mix(base,vec3(.675,.528,.541),line);
  float flecks=texture2D(grain,world*.471).r;
  float clumps=texture2D(grain,world*.061).g;
  float wear=texture2D(grain,world*.0062).a;
  return base*(.21+.610*flecks+.310*clumps+.660*wear);
}
vec3 trackFinish(vec3 lit,vec3 colour,vec2 world,float night){
  vec2 p=abs(trackLocal(world))-vec2(${f(lightX)},${f(lightZ)});
  float foot=1.-smoothstep(.22,.82,length(p));
  if(night>.001){
    vec2 field=(p+vec2(17.,0.))*vec2(.049,.057);
    vec2 lane=(p+vec2(5.,17.))*vec2(.116,.041);
    vec2 beams=1./(1.+vec2(dot(field,field),dot(lane,lane)));
    lit+=night*dot(beams*beams,vec2(.374,.429))*vec3(.935,.969,1.)*(colour+.044);
  }
  return lit*(1.-.54*foot);
}
`

// A single horizontal dielectric. Use the same GGX lobe as the full
// directional light, without shadow maps or fine relief during a gesture.
// The target is linear, so select Three's view transform explicitly.
export const movingTrack=trackSurface+/* glsl */`
#include <common>
#include <tonemapping_pars_fragment>
#include <fog_pars_fragment>
uniform vec3 sunDirection,groundBeam,groundSky;
uniform float night,clouds,rain,twilight,dawn,afternoon,golden,clock;
uniform sampler2D ground,trackMap,trackNoise;
varying vec3 surfacePos;
varying vec2 coord;

float trackReflection(vec3 view,float nl,float roughness){
  vec3 h=normalize(sunDirection+view);
  float nv=max(.0001,view.y),nh=max(0.,h.y);
  float a2=pow4(roughness);
  float spec=a2/PI/pow2(1.+(a2-1.)*nh*nh);
  float mask=.5/max(.0001,nl*sqrt(mix(nv*nv,1.,a2))+nv*sqrt(mix(nl*nl,1.,a2)));
  return spec*mask*F_Schlick(.04,1.,saturate(dot(view,h)));
}
void main(){
  vec2 uv=surfacePos.xz;
  vec3 view=normalize(cameraPosition-surfacePos);
  float variation=.66*texture2D(trackNoise,uv*.000165).r+.34*texture2D(trackNoise,uv*.00078).g;
  vec3 base=trackColour(uv,trackNoise)*texture2D(trackMap,uv*.2).rgb;
  base*=(1.-rain*.24)*(.94+.12*variation);
  float nl=max(0.,sunDirection.y);
  float roughness=mix(.85,.12+.19*variation,rain);
  vec3 rgb=(groundSky+groundBeam*nl)*base*RECIPROCAL_PI;
  rgb+=groundBeam*nl*trackReflection(view,nl,roughness);
  vec3 sh=texture2D(ground,coord).rgb;
  float direct=(1.-sh.g)*.91*(1.-night)*(1.-clouds*.75)*(1.-max(max(twilight,afternoon),max(dawn,golden)));
  rgb*=(.25+.75*sh.r*sh.r)*mix(vec3(1.),vec3(.159,.24,.359),direct);
  rgb=trackFinish(rgb,base,uv,night);
  rgb+=night*sh.b*vec3(1.49,.745,.274)*(.143+base);
  if(rain>.001){
    float ripple=texture2D(trackNoise,uv*.08+clock*.017).r;
    rgb+=rain*vec3(.24,.30,.39)*pow(1.-saturate(view.y),3.)*(.3+ripple*.7)*(.1+variation);
  }
  // GROUND_CONTACT
  gl_FragColor=vec4(ACESFilmicToneMapping(rgb),1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
