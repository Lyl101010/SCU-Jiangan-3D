import type {Building,Point,Polygon} from '../core/types'
import {frame} from './api'
import {eastSixGate} from './eastResidences'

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

export function shortEnd(b:Building){
  const six=b.id==='w599579628'
  if(!six&&b.id!=='w599579629')return undefined
  const r=b.plan[0].slice(),i=six?4:0,j=i+1
  const left=r[i],right=r[j],d=six?11.65:10.64
  const cut=([x,z]:Point,[u,v]:Point):Point=>{
    const k=d/Math.hypot(u-x,v-z)
    return [x+(u-x)*k,z+(v-z)*k]
  }
  r[i]=cut(left,r[(i-1+r.length)%r.length])
  r[j]=cut(right,r[j+1])
  const a=[r[i],left,right,r[j]],H=six?4.36:7.28
  return {r,a,H,six}
}

export function westBays(b:Building,i:number,w:number,wing:Wing){
  const end=wing.end===i
  const gallery=wing.gallery.includes(i),count=end?3:b.id==='w599579627'&&i===6?4:Math.max(2,Math.round(w/(gallery?3.97:3.65)))
  const span=w/count,door=Math.floor(count*.5)
  return {gallery,count,span,door,x:(door+.5)*span,width:Math.min(span*1.33,5.58)}
}

export const pairDoor={width:6.57,height:3.88}
export function entryLamps(width:number,tower=false){
  const spacing=tower?(width-4.54)*.29:width*.258
  return [-spacing,spacing]
}
export const entranceStep=[
  {y:.099,h:.102,z:.81,d:1.52,extra:.36},
  {y:.163,h:.102,z:.65,d:1.20,extra:.15}
] as const

/** Keep the closed glass and projecting handles solid. The roof can be
 * flown over or walked under. Its edge is not a ground-level barrier. */
export function residenceDoor(b:Building){
  const wing=west[b.id],pair=oldEast.includes(b.id),tower=b.id===newEast
  if(!wing&&!pair&&!tower)return
  const r=wing?shortEnd(b)?.r??b.plan[0]:b.plan[0]
  const i=wing?wing.front:pair?3:7
  const a=r[i],c=r[(i+1)%r.length],w=Math.hypot(a[0]-c[0],a[1]-c[1])
  if(w<6.05||wing?.blank===i)return
  const f=frame(a,Math.atan2(a[1]-c[1],c[0]-a[0]))
  const {width,x}=wing?westBays(b,i,w,wing):pair?{...pairDoor,x:w*.5}:eastSixGate
  const rect=(span:number,d:number,center=x):Polygon=>[
    [f.q(center-span/2,0),f.q(center+span/2,0),f.q(center+span/2,d),f.q(center-span/2,d)]
  ]
  if(tower){
    const inner=width-4.54
    return {f,x,width,first:rect(inner+.44,1.92),second:rect(inner+.22,1.61),tower}
  }
  const [low,high]=entranceStep
  return {f,x,width,tower,
    panel:rect(width,.57),canopy:rect(width+.24,2.14),
    first:rect(width+low.extra,low.z+low.d/2),second:rect(width+high.extra,high.z+high.d/2),
    facade:pair?rect(w,.39):undefined,eave:pair?rect(w,1.16):undefined}
}
