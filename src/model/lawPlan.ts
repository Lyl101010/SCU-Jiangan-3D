import type {Building,Point,Polygon} from '../core/types'
import {pavingLevel} from '../core/elevation'
import {frame} from './api'
import {ordered} from './collegeWall'
import spec from '../../data/law.json'

export const lawSpec=spec
const {along,origin}=spec.porch
const lawYaw=Math.atan2(-along[1],along[0])
export const lawFront=frame([origin[0],origin[1]],lawYaw)
export const lawCycles=[
  {origin:lawFront.q(24.71,1.893),level:pavingLevel.curb,yaw:lawYaw-1.36,color:0xe65636},
  {origin:lawFront.q(28.655,1.398),level:pavingLevel.plaza,yaw:lawYaw-1.474,color:0xe6ac31}
]
export function lawRing(b:Building){
  return ordered(b.plan[0],[300.67,-319.42],[256.57,-285.57])
}
export function lawWater(b:Building){
  const r=lawRing(b),a=r[6],p=r[7]
  const yaw=Math.atan2(a[1]-p[1],p[0]-a[0])
  return {...frame(a,yaw),yaw,length:Math.hypot(p[0]-a[0],p[1]-a[1])}
}

const {flight,high,low,ledge,tower}=spec
const {left,right,turn,inner,outside,rise,count}=flight
// Each tread wraps around the right end. Its long and short risers are
// on two perpendicular sides of the same slab, including the end return.
export const lawTreads=Array.from({length:count},(_,i)=>({
  top:rise*(count-i)/count,base:rise*(count-i-1)/count,
  outer:inner+(outside-inner)*(i+1)/count,end:right+(turn-right)*(i+1)/count
}))

export function lawHeight(x:number,z:number){
  const [u,v]=lawFront.local([x,z])
  if(u<30||u>turn||v>outside||v< -3.92)return 0
  if(u<43)return v>=inner&&v<=3.13?rise*(u-30)/13:0
  if(u<left&&v<=3.13)return rise
  const side=(turn-u)/(turn-right)
  return Math.max(0,Math.min(1,side,(outside-v)/(outside-inner)))*rise
}

const quad=(q:(u:number,v:number)=>Point,left:number,right:number,back:number,front:number):Polygon=>
  [[q(left,back),q(right,back),q(right,front),q(left,front)]]

/** The glass screen is behind the main door. Visitors can reach the
 * door from the ramp or either stair, but cannot enter the building. */
export function lawBarriers(b:Building){
  const r=lawRing(b),{q}=lawFront,w=lawWater(b)
  const wall:Polygon=[[...r.slice(0,5),q(0,.73),q(43,.73),q(43,-3.72),
    q(58.2,-3.72),q(58.2,.68),q(67.07,.68),q(67.07,0),r[6],...r.slice(7)]]
  const bikes=lawCycles.map(({origin,yaw})=>quad(frame(origin,yaw).q,-.272,.272,-.864,.872))
  return [wall,...bikes,quad(q,32.94,41.94,.55,1.583),quad(q,46.18,47.16,-3.86,-1.03),quad(q,54.03,55.01,-3.86,-1.03),
    quad(q,47.15,54.04,-3.76,-2.45),quad(q,42.89,45.19,3.112,3.55),
    quad(q,45.08,45.2,1.24,3.35),quad(q,30,43,1.117,1.183),
    quad(q,30,43,3.097,3.163),quad(w.q,9.5,w.length,-.06,.44)]
}

type Add=(p:Polygon,bottom:number,top:number)=>void
export function lawVolumes(b:Building,add:Add){
  const {q,length}=lawWater(b)
  const [wall,...details]=lawBarriers(b),front=lawFront.q
  for(const p of details)add(p,0,2)
  // The facade is recessed all the way to the upper sunshades, but
  // the two masonry jambs, the glass doors and the lintel come forward.
  add(wall,0,spec.entrance)
  for(const x of [46.18,54.03])add(quad(front,x,x+.98,-3.88,-1.03),2,12.59)
  add(quad(front,47.15,54.04,-3.76,-2.45),2,8.59)
  add(quad(front,46.11,55.08,-3.89,-.89),8.59,12.78)
  add(quad(front,42.84,58.41,-3.72,.86),spec.entrance-1.11,spec.entrance)
  add(quad(q,high.left+spec.setback,length,-21.83,.56),low.height,high.height)
  add(quad(q,tower.left,length,-tower.depth,.54),high.height,tower.height)
  add(quad(q,ledge.left,high.right,-.2,ledge.over),ledge.height-.48,ledge.height+.21)
  add(quad(lawFront.q,46.92,54.27,-3.28,1.29),6.07,6.46)
  for(const a of [low,high]){
    add(quad(q,a.left,a.right,-spec.back,a.over),a.height-.46,a.height+.28)
    for(let j=0;j<4;j++){
      const t=j/4,back=spec.back*(1-t)+spec.ridgeDepth*t,front=a.over*(1-t)-spec.ridgeDepth*t
      add(quad(q,a.left+t*spec.setback,a.right-t*spec.setback,-back,front),
        a.height,a.height+(a.ridge-a.height)*(j+1)/4)
    }
  }
  const r=lawRing(b)
  for(const [i,depth,rise] of [[0,23.69,3.07],[4,19.62,2.78],[5,17.92,2.44]]){
    const a=r[i],p=r[i+1],f=frame(a,Math.atan2(a[1]-p[1],p[0]-a[0]))
    const dx=i===5?9.54:0,dx1=i===5?66.15:f.local(p)[0]
    add(quad(f.q,dx,dx1,-depth,i===5?-4.26:0),spec.entrance,spec.entrance+rise)
  }
}
