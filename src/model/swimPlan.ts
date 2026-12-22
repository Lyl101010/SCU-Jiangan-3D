import type { Point,Polygon } from '../core/types'
import { frame } from './api'

// Estimated from the two SCU corner views. The OSM polygon is a sports
// parcel. Its envelope is too large to use as the exterior wall.
export const swimYaw=-.938
export const swimFrame=frame([507.2,-178.39],swimYaw)
export const floor=.094
export const lower={left:-29.45,right:32.99,front:29.38,rear:-26.72,bay:4.46}
export const terrace={u:39.3,v:29.90,base:floor+4.84,deck:floor+6.32}
export const roof={u:37.45,v:29.65,x:34,z:26.25}
// Pairs of top and cut-back edges in the two SCU views. The far side
// repeats the front, and the east repeats the observed west return.
export const fins={front:.42,side:.48,notch:.15,width:.134,count:80,returnCount:60}

// Heights read at intervals in the rectified facade. The recesses climb
// towards the end walls. Only the front and west elevations are in view.
export const frontSlots=[
  [[10.46,9.68,9.61,10.12,11.56,13.73,15.40,15.68],[.32,.41,.49,.39,.32,.12,0,0]],
  [[12.85,13.11,14.03,15.05,15.5,15.68,15.68,15.68],[.33,.44,.45,.39,.19,0,0,0]]
]
export const sideSlots=[
  [[10.42,9.48,8.86,8.81,9.19,9.36,9.95,11.37],[.37,.28,.14,.11,.06,.08,.20,.34]],
  [[12.95,11.84,11.37,11.32,11.85,13.32,14.83,15.60],[.38,.31,.21,.14,.11,.15,.16,0]]
]

export const entry={
  x:lower.left+7*lower.bay,half:5.05,foot:33.86,
  count:4,run:.375,rise:.124,rails:[-4.91,0,4.91]
}
export const entranceTop=floor+entry.rise*entry.count
export const pierWidth=1.16
export const pierEdge=-36.04
export const piers=Array.from({length:5},(_,i)=>28.42-9.73*i)

// [left, right, rear, front]. Planting alternates with true openings.
// Keep the path to the B1 doors and a continuous walk behind the piers.
export type Bed=readonly [number,number,number,number]
export const swimBeds:Bed[]=[
  [-34.82,-9.1,29.91,34.21],[-8.45,-3.75,34.91,36.33],
  [10.52,32.3,29.95,34.07],
  [-35.66,-33.51,24.03,27.15],
  [-35.86,-34.51,8.43,16.49],[-35.86,-34.51,-1.3,6.76],
  [-35.86,-34.51,-10.21,-2.97],
  [-30.99,-29.85,-20.62,15.23],
  [-39.19,-36.61,-32.7,-30.36]
]
export const sideStair:Bed=[-39.3,-36.55,-29.9,-6.0]
const rect=([a,b,c,d]:Bed):Polygon=>{
  const {q}=swimFrame
  return [[q(a,c),q(b,c),q(b,d),q(a,d)]]
}

export function swimBarriers():Polygon[]{
  const {left,right,front,rear}=lower
  const {x,foot,rails}=entry
  return [
    rect([left-.35,right+.35,rear-.35,front+.35]),
    ...piers.map(z=>rect([pierEdge,pierEdge+pierWidth,z-pierWidth,z])),
    ...swimBeds.map(rect),rect(sideStair),
    ...rails.map(offset=>rect([x+offset-.045,x+offset+.045,front+.7,foot+.04]))
  ]
}

export function swimHeight(x:number,z:number){
  if(Math.abs(x-507.2)>54||Math.abs(z+178.39)>54)return 0
  const [u,v]=swimFrame.local([x,z])
  if(Math.abs(u-entry.x)<entry.half&&v>=lower.front&&v<=entry.foot)
    return floor+entry.rise*Math.min(entry.count,Math.floor((entry.foot-v)/entry.run)+1)
  if(Math.abs(u)<=terrace.u+.13&&Math.abs(v)<=terrace.v+.13)return floor
  return 0
}

/** Open western colonnade and the main stairs share the same datum. */
export const swimApproach:Point=swimFrame.q(entry.x-2.05,47.3)
export const swimTarget:Point=swimFrame.q(entry.x-2.05,lower.front)
