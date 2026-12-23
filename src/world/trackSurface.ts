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

  vec3 rubber=vec3(.464,.084,.067);
  float grass=1.-smoothstep(-.55*dr,.55*dr,r);
  float blade=sin(p.y*.525);
  vec3 lawn=mix(vec3(.107,.255,.059),vec3(.156,.318,.088),smoothstep(-.06,.06,blade));
  vec3 base=mix(rubber,lawn,grass);
  base=mix(base,vec3(.84,.391,.044),yellow);
  base=mix(base,vec3(.942,.855,.815),line);
  float flecks=texture2D(grain,world*.471).r;
  float clumps=texture2D(grain,world*.061).g;
  float wear=texture2D(grain,world*.0062).a;
  return base*(.274+.956*flecks+.304*clumps+.192*wear);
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
