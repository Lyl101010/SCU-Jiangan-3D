import {qizhiLamps} from '../model/qizhiGarden'
import {shuimingFront,shuimingYaw} from '../model/shuimingPlan'

const first=qizhiLamps[0],end=qizhiLamps.at(-1)!
const n=qizhiLamps.length-1
const axis=[(end[0]-first[0])/n,(end[2]-first[2])/n]
const vec=(v:number[])=>'vec'+v.length+'('+v.map(x=>x.toFixed(7)).join(',')+')'

/** The ring of the shade blocks the direct beam above the lantern.
 * Use the two closest fixtures on the row for stone, grass and metal.
 * Both the static and moving render paths consume the same function. */
export const labLight=/* glsl */`
float lanternLevel(vec3 d){
  float r=dot(d,d);
  float downward=1.-.949*smoothstep(.13,.74,d.y);
  float cone=1.-smoothstep(64.,135.,r);
  return downward*cone*5.1/(2.86+.37*r);
}
// The two 7.18 m glazing runs to either side of the centre pier.
vec3 doorwayPool(vec3 p){
  vec3 offset=p-${vec(shuimingFront.p(24.55,2.31,.26))};
  vec2 span=${vec([Math.cos(shuimingYaw),-Math.sin(shuimingYaw)])};
  float u=abs(dot(offset.xz,span));
  float v=dot(offset.xz,vec2(-span.y,span.x));
  float edge=max(0.,abs(u-4.1)-3.59);
  float fall=smoothstep(-.42,.18,v)*(1.-smoothstep(4.,6.4,v));
  float y=offset.y;
  float room=(1.-smoothstep(1.5,2.7,edge))*fall*(1.-smoothstep(1.42,2.12,y));
  float glow=room/(1.+.36*v*v+.24*y*y+.82*edge*edge);
  // The jambs receive less light than the landing and stair treads.
  float upright=1.-.65*smoothstep(.83,1.74,p.y);
  return vec3(.81,.557,.286)*glow*upright;
}
vec3 labLights(vec3 p){
  if(p.y<4.5&&distance(p,${vec(shuimingFront.p(24.55,2.31,.26))})<14.)return doorwayPool(p);
  vec3 local=p-${vec(first)};
  if(abs(local.y)>9.)return vec3(0.);
  vec3 stepVec=${vec([axis[0],0,axis[1]])};
  float along=dot(local,stepVec)/dot(stepVec,stepVec);
  local-=stepVec*clamp(floor(along),0.,${n-1}.);
  float value=lanternLevel(local)+lanternLevel(local-stepVec);
  return vec3(1.,.60,.265)*value;
}`
