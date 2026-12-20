import {qizhiLamps} from '../model/qizhiGarden'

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
vec3 labLights(vec3 p){
  vec3 local=p-${vec(first)};
  if(abs(local.y)>9.)return vec3(0.);
  vec3 stepVec=${vec([axis[0],0,axis[1]])};
  float along=dot(local,stepVec)/dot(stepVec,stepVec);
  local-=stepVec*clamp(floor(along),0.,${n-1}.);
  float value=lanternLevel(local)+lanternLevel(local-stepVec);
  return vec3(1.,.60,.265)*value;
}`
