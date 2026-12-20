import spec from '../../data/white-bridge.json'
import type {Point,Vec} from '../core/types'
import {frame} from './api'

export const whitePlan=spec
export const whiteOrigin=spec.start as Point
const dx=spec.end[0]-spec.start[0],dz=spec.end[1]-spec.start[1]
export const whiteLength=Math.hypot(dx,dz)
export const whiteYaw=Math.atan2(-dz,dx)
export const whiteFrame=frame(whiteOrigin,whiteYaw)
export const whiteSpan=(whiteLength-.37)/spec.posts

/** Only called while crossing a mapped deck. End ramps for the higher
 * pedestrian strips lead down to the existing bank, over two metres. */
export function whiteLevel(x:number,z:number){
  if(x< -638||x> -586||z>8||z< -75)return 0
  const [u,v]=whiteFrame.local([x,z])
  if(u<0||u>whiteLength||v<spec.rail[0]||v>spec.rail[1])return 0
  if(v>spec.kerb[0]&&v<spec.kerb[1])return .125
  return .125+(spec.pavement-.125)*Math.min(1,u/2,(whiteLength-u)/2)
}

export function whiteBulbs():Vec[]{
  return spec.lamps.map(([u,v,,top])=>whiteFrame.p(u,top-.352,v-Math.sign(v)*.791))
}
