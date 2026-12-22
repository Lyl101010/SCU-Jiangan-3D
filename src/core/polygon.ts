import type { Area, Point, Polygon, Ring } from './types'

/** Exposed water where a sloping bank occupies the river margin. */
export function exposed(a:Area):Polygon{return a.channel?[a.channel]:a.plan}

export function insideRing([x,z]:Point,ring:Ring) {
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i][0],b=ring[i][1],d=ring[j][0],e=ring[j][1]
    if((b>z)!==(e>z)&&x<((d-a)*(z-b)/(e-b)+a))inside=!inside
  }
  return inside
}
export function inside(p:Point,plan:Polygon) {
  if(!insideRing(p,plan[0]))return false
  for(let i=1;i<plan.length;i++)if(insideRing(p,plan[i]))return false
  return true
}
