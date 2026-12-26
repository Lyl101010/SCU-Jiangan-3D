import type {Point,Polygon} from '../core/types'
import {backAt,backFrame as rear,fromA} from './qimingArcade'

// The outer finish follows the mapped edge. Only the substrate behind
// the deep red reveals retreats. Keep the slot and the golden end intact.
export const recess=.585,redStart=29.82,redEnd=94.43
export function backProfile(l:number,r:number):Point[]{
  const plan:Point[]=[]
  const at=(x:number,t=0)=>plan.push([x,backAt(x)+t])
  const near=Math.max(l,redStart),far=Math.min(r,redEnd)
  if(near>=far){
    at(r);at(l)
    return plan
  }
  if(r>far){at(r);at(far)}
  at(far,recess);at(near,recess)
  if(l<near){at(near);at(l)}
  return plan
}

// Front edge of each wide / narrow pair. Metric estimates, not a
// repeated module scaled between the two bridges.
export const returns=Array.from({length:13},(_,i)=>
  i<5?[32.86+4.71*i,4.71]:[52.763+4.635*(i-4),4.635])

export const rearPoint=(u:number,d:number)=>rear.q(fromA(u),d)
export const screens=[
  [40.62,3.735,.809,.024],[54.45,3.455,.903,.086],
  [73.99,3.483,.858,.049],[91.42,2.84,.832,.052]
].map(([lo,w,depth,back])=>{
  const hi=lo+w
  const plan:Polygon=[[rearPoint(lo,back),rearPoint(hi,back),rearPoint(hi,depth),rearPoint(lo,depth)]]
  return {lo,hi,depth,back,plan}
})
