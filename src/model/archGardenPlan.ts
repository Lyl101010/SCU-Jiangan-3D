import layout from '../../data/arch-garden.json'
import {eastGateCenter,gateFrame,gateYaw} from './axialPlan'
import type {Point} from '../core/types'

/** Coordinates in the same arch frame as the three openings and tablets. */
export const archWells=layout.wells.map(([u,v,h,kind,width,r],i)=>{
  const [x,z]=gateFrame.q(u,v)
  const tall=Math.abs(u)<12&&v>3&&v<22
  return {u,v,h,kind,width,r,x,z,tall,sparse:i===layout.sparse}
})
// Use the same squared-distance factor in the near and distant layers.
// At low quality these six trunks stay in view from the gate camera.
export const archDistance=.25

// SCU 35702. Distances are estimates in the arch frame. Width and
// continuation beyond the visible area follow the existing stonework.
export const archBands={near:9.08,outer:6.30,bend:13.10,width:.32,threshold:2.49,back:-8.24,front:38.49}
const {middle,sides,centralV,lateralV,slope}=layout.stones
export const archStones:Point[]=[
  ...middle.map((u):Point=>[u,centralV]),...sides.map((u):Point=>[u,lateralV+slope*u]),
]

/** The exported tree centres are rounded to decimetres. */
export function archTree(x:number,z:number){
  if(x<499||x>567||z< -357||z> -290)return
  return archWells.find(p=>Math.abs(x-p.x)<.056&&Math.abs(z-p.z)<.056)
}

// Both geometry levels use the same irregular white edge as the canal.
const xy=(p:Point)=>'vec2('+p.map(n=>n.toFixed(6)).join(',')+')'
export const archLime=/* glsl */`
float archAcross(vec2 p){
  const vec2 axis=${xy([Math.cos(gateYaw),-Math.sin(gateYaw)])};
  return dot(p-${xy(eastGateCenter)},axis);
}
bool archRow(vec2 p){
  vec2 offset=p-${xy(eastGateCenter)};
  vec2 axis=${xy([Math.cos(gateYaw),-Math.sin(gateYaw)])};
  float u=abs(archAcross(p));
  float v=dot(offset,vec2(-axis.y,axis.x));
  return u>=10.&&u<=22.&&v> -8.5&&v<38.;
}
`
