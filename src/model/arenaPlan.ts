import type { Building,Polygon,Point,Ring } from '../core/types'
import { frame } from './api'

export const arenaYaw=-2.43728
export const stadium=frame([424.1457,-93.3143],arenaYaw)
export const gymCount=21
export const rx=37.864,rz=48.956
export const gymRow={floor:.094,lintel:3.28,ledge:5.27,head:8.45,slot:11.6,roof:14.98,rim:18.27,cap:19.98}
const {q,p}=stadium
const tau=2*Math.PI
const marks=[-.63053,-.32382,-.01791,.28297,.56471]

// Use the five fitted axes around the plaza. The rest wrap smoothly,
// including i<0 and the seam at station zero. See scripts/geo/fit_arena.py.
export function axis(i:number) {
  const t=((i+2)%gymCount+gymCount)%gymCount
  if(t>=4)return marks[4]+(t-4)*(marks[0]+tau-marks[4])/(gymCount-4)
  const j=Math.floor(t)
  return marks[j]+(marks[j+1]-marks[j])*(t-j)
}
export function ellipse(i:number,d=0):Point{
  const theta=axis(i)
  return [(rx+d)*Math.sin(theta),(rz+d)*Math.cos(theta)]
}
export const arenaPos=(i:number,y:number,d=0)=>{
  const [u,v]=ellipse(i,d)
  return p(u,y,v)
}
export const tangent=(i:number)=>{
  const t=axis(i)
  return arenaYaw+Math.atan2(rz*Math.sin(t),rx*Math.cos(t))
}
export const openBay=(i:number)=>Math.abs(i-Math.round(i/gymCount)*gymCount)<1
export const doorInset=-2.13
export const serviceRing:Ring=[[-45,16.8],[-28,16.8],[29,-35],[29,-48.5],[-43,-52.7]]
export const servicePlan=serviceRing.map(pt=>q(...pt))
export const canopySupports=[
  [-50.17,41.36,7.49,2.86],[44.6,-46,3.1,5.55],[-45.8,-51.6,2.68,2.91]
]
export const gymStair={west:-45.23,east:-33.15,rear:16.78,front:22.41}
export const gymApproach=q(4.05,64.90)
export const gymTarget=q(4.05,46.10)
// Small clusters seen on the right half of the entrance. Keep the
// approach between the two groups free for wheelchairs and pedestrians.
export const parkedBikes=[
  [1.54,50.25,.31,0xd73a29],[2.48,50.56,.43,0xc7281b],
  [5.41,50.4,.41,0xc92d1c],[6.35,50.21,.33,0x3293a8],[7.26,50.39,.47,0xd12a21]
]

export function drum(gap:number,inset:number,div:number){
  const ring:Ring=[]
  for(let k=0;k<gymCount*div;k++){
    const i=k/div
    const d0=openBay(i-.02)?inset:gap,d1=openBay(i+.02)?inset:gap
    ring.push(q(...ellipse(i,d0)))
    if(d0!==d1)ring.push(q(...ellipse(i,d1)))
  }
  return ring
}

function rectangle(a:number,b:number,c:number,d:number):Polygon{
  return [[q(a,c),q(b,c),q(b,d),q(a,d)]]
}

export function arenaBarriers(){
  const walls:Polygon[]=[[drum(-.625,doorInset+.24,6)],[servicePlan]]
  const {west,east,rear,front}=gymStair
  walls.push(rectangle(west,east,rear,front))
  for(const [x,z,turn] of parkedBikes){
    const place=frame(q(x,z),arenaYaw+turn)
    walls.push([[place.q(-.283,-.88),place.q(.283,-.88),place.q(.283,.88),place.q(-.283,.88)]])
  }
  for(const [x,z,w,d] of canopySupports)
    walls.push(rectangle(x-w/2-.05,x+w/2+.05,z-d/2-.05,z+d/2+.05))
  for(let i=0;i<gymCount;i++){
    if(i>=9&&i<16)continue
    const make=frame(q(...ellipse(i,-.21)),tangent(i)).q
    walls.push([[make(-.38,-.61),make(.38,-.61),make(.38,.61),make(-.38,.61)]])
  }
  return walls
}

/** The visual ground extends all the way through the triangular tips.
 * Only the closed drum, service block, stairs, and piers are solid. */
export function arenaApron(b:Building):Ring{
  const [u,v]=b.center
  // The left recess between the round wall and the stair is paved
  // continuously in the reference. Extend only the slab to the square.
  const edge:Ring=[]
  for(const [i,pt] of b.plan[0].entries()){
    const [a,c]=stadium.local(pt)
    if(Math.abs(a+29.75)<.14&&Math.abs(c-30.03)<.14){
      const join=[q(-43.97,41.97),q(-23.34,38.95)]
      if(stadium.local(b.plan[0][(i+1)%b.plan[0].length])[0]<a)join.reverse()
      edge.push(...join)
    }else edge.push(pt)
  }
  return edge.map(([x,z])=>[x+.008*(x-u),z+.008*(z-v)])
}
