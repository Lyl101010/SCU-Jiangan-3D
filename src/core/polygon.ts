import type { Point, Polygon, Ring } from './types'

export function insideRing([x,z]:Point,ring:Ring) {
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[i],[d,e]=ring[j]
    if((b>z)!==(e>z)&&x<((d-a)*(z-b)/(e-b)+a))inside=!inside
  }
  return inside
}
export function inside(p:Point,plan:Polygon) {
  return insideRing(p,plan[0])&&!plan.some((ring,i)=>i>0&&insideRing(p,ring))
}
