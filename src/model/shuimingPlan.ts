import {pavingLevel} from '../core/elevation'
import garden from '../../data/shuiming-garden.json'
import type {Point,Polygon} from '../core/types'
import {frame} from './api'

// A narrow horizontal or vertical field can fill the screen with the
// façade even from across the square. Bound the extra window detail.
export function shuimingDetailScale(fx:number,fy:number){
  return Math.min(1.25,Math.max(1,Math.max(fx,fy)/4))
}

const [dx,dz]=garden.edge
export const shuimingYaw=Math.atan2(-dz,dx)
export const shuimingFront=frame(garden.origin as Point,shuimingYaw)
export const shuimingSlab=pavingLevel.plaza
export const treeWells=garden.wells
export const understorey=garden.understorey
// Keep the complete clear lane in front of the paired doors. The photo
// constrains the slope. Its measured left tip falls inside that lane.
function entranceBarrier(){
  const {start:[u,v],end:[x,z],upper,lower}=garden.rail
  const yaw=shuimingYaw-Math.atan2(z-v,x-u)
  const {p,q,local}=frame(shuimingFront.q(u,v),yaw)
  const length=Math.hypot(x-u,z-v)
  const feet=[0,length*.564,length]
  return {p,q,local,yaw,length,feet,upper,lower}
}
export const entranceRail=entranceBarrier()
const {q}=shuimingFront

// Turn the exposed branch of the nearest tree back towards the verge.
const [cx,cz]=q(garden.corner[0],garden.corner[1])
export function cornerAngle(x:number,z:number){
  return Math.abs(x-cx)<.051&&Math.abs(z-cz)<.051?garden.cornerAngle:undefined
}

// A single row at a staggered angle, with a larger gap next to the crossing.
const bikes=[0xe8ab24,0xe78213,0xeeb222,0xd64f17,0xe39c17,0xd5361c,0xcf311d,0xe1451d]
export const labBikes=garden.cycleRow.map(([u,v,a],i)=>({
  origin:q(u,v),yaw:shuimingYaw+Math.PI*.5-a,color:bikes[i]
}))

export function* shuimingBarriers():Generator<Polygon>{
  const rect=(u:number,v:number,w:number,d:number):Polygon=>
    [[q(u-w/2,v-d/2),q(u+w/2,v-d/2),q(u+w/2,v+d/2),q(u-w/2,v+d/2)]]
  for(const [u,v,w,d] of treeWells)yield rect(u,v,w,d)
  // Use the close-set lower growth around each stem. The spreading
  // tips of the fronds leave a softer outer boundary.
  for(const [u,v,,r] of understorey.fans){
    const radius=r*.64
    yield [Array.from({length:10},(_,i)=>q(u+radius*Math.cos(i*Math.PI/5),v+radius*Math.sin(i*Math.PI/5)))]
  }
  const [hu,hv,hw,hd]=understorey.hedge
  yield rect(hu,hv,hw,hd)
  for(const bike of labBikes){
    const at=frame(bike.origin,bike.yaw).q
    yield [[at(-.28,-.88),at(.28,-.88),at(.28,.88),at(-.28,.88)]]
  }
  const {q:bar,length,feet}=entranceRail
  yield [[bar(-.07,-.066),bar(length+.07,-.066),bar(length+.07,.066),bar(-.07,.066)]]
  for(const u of feet)yield [[bar(u-.19,-.17),bar(u+.19,-.17),bar(u+.19,.17),bar(u-.19,.17)]]
  // The five column bases project beyond the ground footprint. Make
  // the two pairs of glass doors accessible on either side of the pier.
  for(let i=0;i<5;i++)yield rect(8.16+8.2*i,.66,.8,1.32)
  for(const u of [15.08,34.12])yield rect(u,2.19,1.22,3.26)
  yield rect(24.6,.17,15.58,.34)
}
