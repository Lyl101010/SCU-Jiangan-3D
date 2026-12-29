import {frame} from './api'
import {goldEnd,qimingFrame,qimingYaw} from './qimingArcade'
import type {Polygon} from '../core/types'

// SCU 34851 and the opposite teaching tour. Start at the *built* rear
// corner of the gold skin. s points along it and d points outwards.
const yaw=qimingYaw+goldEnd.yaw
const corner=frame(qimingFrame.q(goldEnd.u,goldEnd.v),yaw).q(-.08,goldEnd.face)
export const caseFrame={...frame(corner,yaw),yaw}
const {q}=caseFrame
function part(s:number,d:number,w:number,l:number,low:number,top:number){
  const a=s-w/2,b=s+w/2,r=d-l/2,t=d+l/2
  const plan:Polygon=[[q(a,r),q(b,r),q(b,t),q(a,t)]]
  return {s,d,w,l,a,b,r,t,plan,low,top}
}

// Four visible bands suggest the spacing. Function, height and number
// of actual items are unknown. The panel on the outer end faces +d.
export const caseBase=part(18.79,3.75,1.5,5.16,.035,.155)
export const cases=Array.from({length:4},(_,i)=>
  part(caseBase.s,caseBase.d+(i-1.5)*1.30,1.40,1.14,caseBase.top,2.08))

// The dark bar can be walked under. Only the seven supports touch the
// paving. Keep the rock edging of the nearby grass clear.
export const caseShaft=.061
const line=20.60
export const casePosts=[.30,1.16,3.12,4.95,6.35,7.90,9.12].map(d=>part(line,d,.154,.154,.031,2.27))
const first=casePosts[0].d,last=casePosts[casePosts.length-1].d
export const caseHead=part(line,(first+last)/2,.078,last-first+.077,2.27,2.344)
export const caseSill=part(line,(first+casePosts[1].d)/2,.054,casePosts[1].d-first,2.015,2.073)
export const caseFeet=[caseBase,...casePosts]
