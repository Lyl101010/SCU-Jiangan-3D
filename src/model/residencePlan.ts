import type {Building,Point,Polygon} from '../core/types'
import {frame} from './api'
import {shortEnd} from '../core/buildingPlan'
export {shortEnd}
import {eastSixGate,eightId,frontGate} from './eastTowerPlan'

/** West compounds 2, 6 and 7 surround the axis in the 2008 courtyard view.
 * East 4/5 and 6 belong to two different generations of high-rise design.
 * Edge numbers refer to the clockwise rings archived with this project. */
export type Wing={front:number; roof:number; gallery:number[]; blank?:number; end?:number}
export const west:Record<string,Wing>={
  w599579627:{front:5,roof:6,gallery:[1,3],end:5},
  w599579628:{front:5,roof:3,gallery:[3],blank:4},
  w599579629:{front:11,roof:1,gallery:[1,10],blank:0},
  w599579630:{front:7,roof:1,gallery:[1,6],end:7},
  w599628789:{front:4,roof:2,gallery:[2]},
  w599628791:{front:11,roof:1,gallery:[1,3]}
}
export const oldEast=['w923118807','w923118700']
export const newEast='w956998276'
export const doorOrder=[...Object.keys(west),...oldEast,newEast]

export function westBays(b:Building,i:number,w:number,wing:Wing){
  const end=wing.end===i
  // Keep the existing long sides, entrance steps and baked lights in
  // place when the low roof is shortened at the end of the same ring.
  const extra=b.lowWing&&(i===3||i===5)?11.65-9.2:0
  const start=i===5?extra:0
  w-=extra
  const gallery=wing.gallery.includes(i),count=end?3:b.id==='w599579627'&&i===6?4:Math.max(2,Math.round(w/(gallery?3.97:3.65)))
  const span=w/count,door=Math.floor(count*.5)
  return {gallery,count,span,start,door,x:start+(door+.5)*span,width:Math.min(span*1.33,5.58)}
}

export const pairDoor={width:6.57,height:3.88}
// East 4, along edge 3 from the corner closest to the lane entrance.
// The plate, glazed canopy and landing are slightly asymmetric.
export const fourDoor={x:18.18,width:4.32,glass:.39,clear:2.80,sill:.214,head:2.66,
  shade:18.24,span:3.60,reach:2.05,low:3.04,high:3.31}
export const fourStair={x:18.29,width:2.86,sill:3.955,depth:-3.05}
export function entryLamps(width:number,tower=false){
  const spacing=tower?width*(1-2*eastSixGate.pier/eastSixGate.width)*.29:width*.258
  return [-spacing,spacing]
}
export const entranceStep=[
  {y:.099,h:.102,z:.81,d:1.52,extra:.36},
  {y:.163,h:.102,z:.65,d:1.20,extra:.15}
] as const

/** Keep the closed glass and projecting handles solid. The roof can be
 * flown over or walked under. Its edge is not a ground-level barrier. */
export function residenceDoor(b:Building){
  const wing=west[b.id],pair=oldEast.includes(b.id),tower=b.id===newEast||b.id===eightId
  if(!wing&&!pair&&!tower)return
  const r=wing?shortEnd(b)?.r??b.plan[0]:b.plan[0]
  const i=wing?wing.front:pair?3:b.id===eightId?0:7
  const a=r[i],c=r[(i+1)%r.length],w=Math.hypot(a[0]-c[0],a[1]-c[1])
  if(w<6.05||wing?.blank===i)return
  const f=frame(a,Math.atan2(a[1]-c[1],c[0]-a[0]))
  const gate=frontGate(b.id,w)
  const four=b.id===oldEast[0]
  const {width,x}=wing?westBays(b,i,w,wing):four?fourDoor:pair?{...pairDoor,x:w*.5}:gate
  const rect=(span:number,d:number,center=x):Polygon=>[
    [f.q(center-span/2,0),f.q(center+span/2,0),f.q(center+span/2,d),f.q(center-span/2,d)]
  ]
  if(tower){
    const inner=width-2*gate.pier
    return {f,x,width,first:rect(inner+.44*gate.k,1.92),second:rect(inner+.22*gate.k,1.61),
      surround:rect(width,gate.d),tower}
  }
  const [low,high]=entranceStep
  return {f,x,width,tower,
    panel:rect(width,.57),canopy:four?rect(fourDoor.span,fourDoor.reach,fourDoor.shade):rect(width+.24,2.14),
    canopyFloor:four?fourDoor.low:2.91,canopyTop:four?fourDoor.high:3.09,
    first:rect(width+low.extra,low.z+low.d/2),second:rect(width+high.extra,high.z+high.d/2),
    facade:pair?rect(w,.39,w/2):undefined,
    eave:pair&&!four?rect(w,1.16):undefined}
}
