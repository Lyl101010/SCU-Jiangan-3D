import type { Point, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// The original survey axes are independent of the registered A facade.
// Keep the planted avenue, the three entrances and the B terrace fixed.
export const wingFrame=frame([-62.49,197.81],Math.atan2(-79.89,-110.65))

export const length=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
export const direction=(a:Point,b:Point)=>Math.atan2(a[1]-b[1],b[0]-a[0])
export function wall(m:Model,a:Point,b:Point) {
  const yaw=direction(a,b), w=length(a,b)
  const {p,q,local}=frame(a,yaw)
  const panel=(u:number,v:number,y:number,h:number,z:number,c:number,k:Surface='metal')=>{
    if(v>u&&h>y)m.quad(p(u,y,z),p(v,y,z),p(v,h,z),p(u,h,z),c,k)
  }
  const box=(u:number,v:number,y:number,h:number,z:number,d:number,c:number,k:Surface='stone')=>{
    if(v>u&&h>y&&d>z)m.box(p((u+v)/2,(y+h)/2,(z+d)/2),[v-u,h-y,d-z],c,yaw,k)
  }
  const edge=(u:number,v:number,y:number,z:number,d:number,c:number,k:Surface='metal')=>
    m.quad(p(u,y,d),p(v,y,d),p(v,y,z),p(u,y,z),c,k)
  return {m,p,q,local,w,yaw,panel,box,edge}
}
export type Face=ReturnType<typeof wall>

/** Offset a ribbon along the mapped polyline. Shared corner mitres avoid
 * open triangular seams between neighbouring ledges on the concave sides. */
export function offsetLine(path:Ring){
  const n=path.length
  const normals=path.slice(1).map((b,i):Point=>{
    const a=path[i], d=length(a,b)
    return [(a[1]-b[1])/d,(b[0]-a[0])/d]
  })
  const offset=path.map((_,i):Point=>{
    const a=normals[Math.max(0,i-1)],b=normals[Math.min(n-2,i)]
    const k=1/Math.max(.76,1+a[0]*b[0]+a[1]*b[1])
    return [(a[0]+b[0])*k,(a[1]+b[1])*k]
  })
  const point=(i:number,y:number,d:number):Vec=>
    [path[i][0]+offset[i][0]*d,y,path[i][1]+offset[i][1]*d]
  return point
}

export function ribbon(m:Model,path:Ring){
  const n=path.length,point=offsetLine(path)
  const strip=(y:number,h:number,z:number,d:number,c:number,k:Surface='metal')=>{
    for(let i=1;i<n;i++)
      m.quad(point(i-1,y,z),point(i,y,z),point(i,h,d),point(i-1,h,d),c,k)
  }
  return {strip,point}
}
