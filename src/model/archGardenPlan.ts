import layout from '../../data/arch-garden.json'
import {eastGateCenter,gateFrame,gateYaw} from './axialPlan'
import type {Point} from '../core/types'

/** Coordinates in the same arch frame as the three openings and tablets. */
export const archWells=layout.wells.map(([u,v,h,kind,width,r],i)=>{
  const [x,z]=gateFrame.q(u,v)
  return {u,v,h,kind,width,r,x,z,sparse:i===layout.sparse}
})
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
bool archRow(vec2 p){
  vec2 offset=p-${xy(eastGateCenter)};
  vec2 axis=${xy([Math.cos(gateYaw),-Math.sin(gateYaw)])};
  float u=abs(dot(offset,axis));
  float v=dot(offset,vec2(-axis.y,axis.x));
  return u>=10.&&u<=22.&&v> -8.5&&v<38.;
}
`
