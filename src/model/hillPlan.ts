import spec from '../../data/hill-garden.json'
import type {Point} from '../core/types'
import {frame} from './api'

export const hillSpec=spec
export const hillYaw=Math.atan2(-spec.edge[1],spec.edge[0])
export const hillFrame=frame(spec.origin as Point,hillYaw)
export const hillWalk=.086
export const streetKerb=-6.228
export const startU=3.118,endU=31.25
const [start,end,depth,back,rise]=spec.slope
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
function smooth(t:number){
  const f=clamp(t)
  return f*f*(3-2*f)
}

// Taper into the two existing sidewalks beyond the surveyed section.
// V increases across the road. A more negative value is further west.
export function lawnEdge(u:number){
  return -8.296+.00415*u-2.223*Math.min(clamp((u-startU)/3.52),clamp((endU-u)/3.41))
}

export function rearDepth(u:number){
  return back-.86*Math.max(0,u-30)
}

/** Short grassy bank at the entrance. Its outer vertices tuck below the
 * wooded floor. The taller mound further west is separate. */
export function hillSlope(u:number,v:number){
  const verge=smooth((u-start)/10.5)*smooth((end-u)/9.5)
  const grade=smooth((-v-depth)/13.82)*smooth((rearDepth(u)+v)/6.6)
  // The wood surface sits 14 mm above the base. Carry the turf over its
  // front edge to meet the kerb, then feather out behind the first rise.
  const shoulder=smooth((u-start)/2.3)*smooth((end-u)/5.7)*smooth((v+16.8)/3.2)
  const rim=smooth((lawnEdge(u)-v+.74)/.74)
  return Math.max(rise*verge*grade,.036*shoulder*rim)-.014
}

export function hillGround(x:number,z:number){
  if(x< -638||x> -594||z< -122||z> -72)return 0
  const [u,v]=hillFrame.local([x,z])
  // The same kerb may arrive via the ground grid or a Float32 vertex.
  const eps=.0001
  if(u>=startU-eps&&u<=endU+eps&&v<=streetKerb+eps&&v>=lawnEdge(u)-eps)return hillWalk
  return Math.max(0,hillSlope(u,v))
}
