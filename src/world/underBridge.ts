import {bridgeFrame,bridgeYaw,bridgeSill,bridgeSlab,bridgeLinks,crossingHalfSpan} from '../model/axialPlan'
import {lakeLevel} from '../core/elevation'

const {start,inner,outer,thickness}=bridgeSlab
const f=(n:number)=>n.toFixed(7)
const xy=(a:number,b:number)=>'vec2('+f(a)+','+f(b)+')'
const middle=(outer+inner)/2
// Longitudinal, transverse, and normal-to-ray axes. Testing all three
// separates an oblique ray that just misses the sharp tip from a real
// hit. The cap beams, piers and rails are left to the mirrored camera.
const runs=[
  [start*.5,middle,-start*.5,(outer-inner)*.5],
  [start*.5,-middle,-start*.5,(outer-inner)*.5],
  ...bridgeLinks.map(x=>[x,0,crossingHalfSpan,inner])
]
const slabTest=runs.map(([x,y,u,v])=>
  'deckDistance(mid-'+xy(x,y)+','+xy(u,v)+',width,axis)').reduce((a,b)=>'min('+a+','+b+')')

export const underBridge=/* glsl */`
vec2 deckBasis(vec2 p){
  return mat2(${f(Math.cos(bridgeYaw))},${f(Math.sin(bridgeYaw))},
              ${f(-Math.sin(bridgeYaw))},${f(Math.cos(bridgeYaw))})*p;
}
// A view over the open lake should still see long waves. Between the
// two spans the fetch is short and the inner faces cut off part of the
// sky. Return the wind shelter and the exposure of the water column.
vec2 bridgeShelter(vec3 surface){
  if(abs(surface.y-(${f(lakeLevel)}))>.02)return vec2(0.);
  vec2 p=deckBasis(surface.xz-${xy(...bridgeFrame.q(0,0))});
  float end=max(${f(start)}-p.x,p.x);
  float edge=${f(inner)}-abs(p.y);
  float quiet=(1.-smoothstep(-1.,3.,end))*smoothstep(-3.55,-.12,edge);
  return vec2(quiet,smoothstep(-.32,1.47,edge));
}
float deckDistance(vec2 p,vec2 halfSize,vec2 width,vec2 axis){
  vec2 distanceToAxis=abs(p)-halfSize-width;
  float across=abs(dot(axis,p))-dot(abs(axis),halfSize);
  return max(max(distanceToAxis.x,distanceToAxis.y),across);
}
float throughSlab(vec2 at,vec2 slope,float softness){
  vec2 mid=at+slope*${f(bridgeSill-lakeLevel-thickness*.5)};
  vec2 width=abs(slope)*${f(thickness*.5)};
  float len2=dot(slope,slope);
  vec2 axis=len2>.000001?vec2(-slope.y,slope.x)*inversesqrt(len2):vec2(1.,0.);
  float gap=${slabTest};
  return 1.-smoothstep(-softness,softness,gap);
}
vec2 deckCover(vec3 surface,vec3 gaze,vec3 lamp,float distanceToEye){
  vec2 p=deckBasis(surface.xz-${xy(...bridgeFrame.q(0,0))});
  float edgeDist=max(abs(p.y)-${f(outer)},max(p.x,(${f(start)})-p.x));
  // The reach of a shallow ray can exceed 40 m even for this low deck.
  // Reject only when the entire segment and its soft edge will miss.
  const float height=${f(bridgeSill-lakeLevel)};
  if(abs(surface.y-(${f(lakeLevel)}))>.02||edgeDist>height*46.+5.2||distanceToEye>770.)
    return vec2(0.);
  float edge=clamp(distanceToEye*.0023,.104,1.15);
  vec2 toward=deckBasis(lamp.xz)/max(lamp.y,.03);
  vec2 ray=deckBasis(-gaze.xz)/max(gaze.y,.014);
  float span=length(ray),blur=edge+.103+.121*min(span,31.);
  float direct=0.,mirrored=0.;
  if(edgeDist<height*length(toward)+edge)direct=throughSlab(p,toward,edge);
  if(span<46.&&edgeDist<height*span+blur)
    mirrored=throughSlab(p,ray,blur)*(1.-smoothstep(22.,46.,span));
  return vec2(direct,mirrored)*(1.-smoothstep(419.,770.,distanceToEye));
}
`
