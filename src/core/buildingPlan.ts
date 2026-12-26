import type {Building,Point,Polygon} from './types'
import {thirdId,thirdPlan} from './eastThirdPlan'

/** Single map and ground outline. Keep the original ordered ring available
 * for photo orientation and for every other building's own detail model. */
export function footprint(b:Building):Polygon{
  if(!b.lowWing)return b.plan
  const [outer,...holes]=b.plan
  return [[...outer.slice(0,4),...b.lowWing.ring,...outer.slice(6)],...holes]
}

/** Split West 6 and 7 into lower and upper prisms. A single extrusion to
 * full height hides the area beyond the roof and blocks low orbit cameras. */
export function shortEnd(b:Building){
  const six=b.id==='w599579628'
  if(!six&&b.id!=='w599579629')return
  const r=b.plan[0].slice()
  if(six&&b.lowWing){
    const {ring:a,height:H}=b.lowWing
    r[4]=a[0]
    r[5]=a[a.length-1]
    return {r,a,H,six}
  }
  const i=six?4:0,j=i+1,left=r[i],right=r[j],d=six?11.65:10.64
  const cut=([x,z]:Point,[u,v]:Point):Point=>{
    const k=d/Math.hypot(u-x,v-z)
    return [x+(u-x)*k,z+(v-z)*k]
  }
  r[i]=cut(left,r[(i-1+r.length)%r.length])
  r[j]=cut(right,r[j+1])
  return {r,a:[r[i],left,right,r[j]],H:six?4.36:7.49,six}
}

export function blockVolumes(b:Building,add:(shape:Polygon,h:number)=>void){
  if(b.id===thirdId){
    const {main,parts}=thirdPlan(b.plan[0])
    add([main],b.height)
    for(const {ring,height} of parts)add([ring],height)
    return
  }
  const end=shortEnd(b)
  if(!end)return add(b.plan,b.height)
  add([end.r],b.height)
  add([end.a],end.H)
}
