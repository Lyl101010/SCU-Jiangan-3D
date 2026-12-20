import spec from '../../data/white-bridge.json'
import type {Point,Vec} from '../core/types'
import {frame} from './api'

export const whitePlan=spec
export const whiteOrigin=spec.start as Point
const dx=spec.end[0]-spec.start[0],dz=spec.end[1]-spec.start[1]
export const whiteLength=Math.hypot(dx,dz)
export const whiteYaw=Math.atan2(-dz,dx)
export const whiteFrame=frame(whiteOrigin,whiteYaw)
export const whiteSpan=(whiteLength-2*spec.inset)/spec.posts
export const whitePost=(i:number)=>spec.inset+i*whiteSpan

// Both the walking surface and the top/side meshes use these sections.
// In each pair of sections the grade varies only along the bridge.
type Section=[u:number,left:number,right:number,y:number]
function walkSections(side:number):Section[]{
  const west=side===0
  const left=west?spec.rail[0]:spec.kerb[1],right=west?spec.kerb[0]:spec.rail[1]
  const end=(i:number):Section[]=>spec.joins[side+i*2].map(([s,l,r,y])=>[i?whiteLength+s:-s,l,r,y])
  return [
    ...end(0).reverse(),[2,left,right,spec.pavement],
    [whiteLength-2,left,right,spec.pavement],...end(1)
  ]
}
export const whiteWalks=[walkSections(0),walkSections(1)]

export function whiteLevel(x:number,z:number){
  if(x< -641||x> -580||z>11||z< -83)return 0
  const [u,v]=whiteFrame.local([x,z])
  const path=whiteWalks[v<0?0:1]
  if(u<path[0][0])return 0
  for(let i=1;i<path.length;i++){
    const [b,l,r,y]=path[i]
    if(u>b)continue
    const [a,left,right,base]=path[i-1],t=(u-a)/(b-a)
    return v>=left+(l-left)*t&&v<=right+(r-right)*t?base+(y-base)*t:0
  }
  return 0
}

export function whiteBulbs():Vec[]{
  return spec.lamps.map(([u,v,,top])=>whiteFrame.p(u,top-.39,v-Math.sign(v)*(.791*.86)))
}
