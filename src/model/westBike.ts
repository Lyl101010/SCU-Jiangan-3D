import type {Polygon} from '../core/types'
import {frame,type Model} from './api'
import {parkedCycle} from './arenaCycles'
import {lanePoint,lawnGrade,westLane,westLaneYaw} from './westLanePlan'

const [u,s,turn,scale]=westLane.cycle
const origin=lanePoint(u,s),yaw=westLaneYaw+turn
const level=lawnGrade(origin)
const axis=frame(origin,yaw)
const q=(x:number,z:number)=>axis.q(x*scale,z*scale)
const p=(x:number,y:number,z:number)=>axis.p(x*scale,level+y*scale,z*scale)
const color=0x286a96
export const westBike={origin,yaw,color,level,scale,q,p}

function part(a:number,b:number,c:number,d:number,h:number){
  const shape:Polygon=[[q(a,c),q(b,c),q(b,d),q(a,d)]]
  return {shape,top:level+scale*h}
}

// Narrow wheel tracks at the two ends. Capture the protruding handlebar,
// basket, pedals and stand without taking the entire rectangular envelope.
export const westBikeParts=[
  part(-.058,.058,-.86,.86,.67),
  part(-.215,.215,-.37,.173,.926),
  part(-.268,.268,.148,.334,1.05),
  part(-.196,.196,.328,.707,.971)
]

export function gardenCycle(m:Model,detail:boolean){
  parkedCycle(m,detail,origin,level,yaw,color,scale)
}
