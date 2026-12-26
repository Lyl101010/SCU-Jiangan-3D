import type {Point,Vec} from '../core/types'
import {frame} from './api'
import plan from '../../data/west-lane.json'

export const westLane=plan
const [x,z]=plan.origin
export const westLaneYaw=Math.atan2(x-plan.end[0],z-plan.end[1])
const basis=frame([x,z],westLaneYaw)
// s increases northwards along the mapped road. Local +Z points south.
export const lanePoint=(u:number,s:number):Point=>basis.q(u,-s)
export const laneHeight=(u:number,s:number,h:number):Vec=>basis.p(u,h,-s)
export const laneLocal=(q:Point):Point=>{
  const [u,v]=basis.local(q)
  return [u,-v]
}
