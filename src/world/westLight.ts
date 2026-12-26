import {laneBulbs} from '../model/westLamps'
import {westLane,westLaneYaw} from '../model/westLanePlan'
import { westCourtLamps } from '../model/westCourts'

// Both entrances use a pool on the stone post and a wider pool on the
// pavers. Derive the centres directly from the code which places the lamps.
// These four lamps are nowhere near the other apartment groups.
const centres=[...westCourtLamps(8),...westCourtLamps(10)].map(v=>
  'vec3('+v.map(n=>n.toFixed(4)).join(',')+')')
export const gateLight=/* glsl */`
float gateFalloff(vec3 r){
  float dist=dot(r,r);
  return (1.-smoothstep(12.,35.,dist))*(1.28/(1.57+dist)+.103*exp(-.2*dist));
}
vec3 gateLights(vec3 p){
  float power=0.;
  if(p.y<6.){
    ${centres.map(c=>'power+=gateFalloff(p-'+c+');').join('\n    ')}
  }
  return power*vec3(1.,.774,.491);
}`

// The five small lamps reach the three nearby low walls. Match the
// change of falloff on the tile, plaster and moving representations.
const bulbs=laneBulbs.map(v=>'vec3('+v.map(n=>n.toFixed(4)).join(',')+')')
export const laneWalls=/* glsl */`
float laneBulb(vec3 d){
  float r=dot(d,d);
  float shade=1.-.955*smoothstep(-.12,1.39,d.y);
  return (1.-smoothstep(24.,54.,r))*shade*2.16/(3.69+r);
}
vec3 laneBounce(vec3 p,vec3 albedo){
  if(p.y>5.4||p.x> -825.||p.x< -862.||p.z>622.||p.z<547.)return vec3(0.);
  float e=0.;
  ${bulbs.map(b=>'e+=laneBulb(p-'+b+');').join('\n  ')}
  return vec3(.97,.652,.376)*(.043+albedo)*e;
}
`

const origin=westLane.origin.map(v=>v.toFixed(3)).join(',')
const a=Math.cos(westLaneYaw).toFixed(7),b=Math.sin(westLaneYaw).toFixed(7)
export const laneFloor=/* glsl */`
#define LANE_FLOOR
float courtyardPool(vec3 p,float light,bool lawn){
  if(p.x> -810.||p.x< -871.||p.z<532.||p.z>622.)return light;
  vec2 r=p.xz-vec2(${origin});
  float x=dot(r,vec2(${a},-${b})),s=dot(r,vec2(-${b},-${a}));
  float court=(1.-smoothstep(9.,14.,abs(x)))*smoothstep(1.,7.,s)*(1.-smoothstep(69.,78.,s));
  // The pale narrow slabs at the wall feet are recessed under the
  // projecting sills. The planted strip receives more low-angle light.
  float sill=1.-smoothstep(.0008,.003,abs(p.y-.079));
  float k=lawn?2.26:mix(.77,.173,sill);
  return light*mix(1.,k,court);
}
`
