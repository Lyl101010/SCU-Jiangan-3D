import type {Point,Vec,Polygon} from '../core/types'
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

// The two hard surfaces meet at the same height. Visitors and their
// daytime shadows only need the unobstructed central strip.
export function westWalkway(east:number,south:number){
  if(east< -859||east> -830||south<536||south>611)return false
  const [u,v]=basis.local([east,south])
  return Math.abs(u)<westLane.width*.5&&v< -12&&v> -81
}

// Distance to the three artificial boundaries of the courtyard survey.
// At each open edge, the lawn falls gently back into the campus field.
const [left,right,end,run,high,low]=plan.turf
export function lawnPlanes(pos:Point){
  const [u,s]=laneLocal(pos)
  return [1,(u-left)/run,(right-u)/run,(end-s)/run]
}
export const lawnMix=(p:Point)=>Math.max(0,Math.min(...lawnPlanes(p)))
export const lawnGrade=(p:Point)=>low+(high-low)*lawnMix(p)

// The generated planting table uses decimetres. Match it by position so
// an insertion elsewhere cannot reassign a crown to another tree.
const key=(x:number,z:number)=>Math.round(x*10)*32768+Math.round(z*10)
export const laneTrees=[
  ...plan.beds.map(([u,s],i)=>[u,s,plan.crowns[i][0],4,plan.crowns[i][1]]),
  ...plan.trees
].map(([u,s,h,kind,width],i)=>{
  const root=lanePoint(u,s).map(v=>Math.round(v*10)/10) as Point
  const raised=i<plan.beds.length
  return {root,h,kind,width,raised,sheet:raised?width*plan.sheetScale:width}
})
const stems=new Map(laneTrees.map(t=>[key(...t.root),t]))
export const laneTree=(x:number,z:number)=>x< -819&&x> -868&&z>530&&z<617?stems.get(key(x,z)):undefined

export const laneBeds=plan.beds.map(([u,s],i)=>{
  const [w,d,top]=plan.seat,a=w*.5,b=d*.5
  const {q,p}=frame(lanePoint(u,s),westLaneYaw)
  const ring=(r:number)=>[q(-a+r,b-r),q(a-r,b-r),q(a-r,-b+r),q(-a+r,-b+r)]
  const shape:Polygon=[ring(0)]
  return {u,s,top,a,b,p,q,ring,shape,root:laneTrees[i].root}
})

// Match the same two decimetre grid cells in instanced and distant trees.
const treePosition=({root:[x,z]}:typeof laneBeds[number])=>'vec2('+x.toFixed(1)+','+z.toFixed(1)+')'
export const westTreeTest=/* glsl */`
bool westBed(vec2 p){
  return ${laneBeds.map(t=>'distance(p,'+treePosition(t)+')<.06').join('||')};
}
`
