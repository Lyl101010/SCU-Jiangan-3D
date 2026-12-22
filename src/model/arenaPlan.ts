import spec from '../../data/arena-roof.json'
import type { Building,Polygon,Point,Ring } from '../core/types'
import { frame } from './api'

export const arenaYaw=spec.yaw
export const stadium=frame(spec.centre as Point,arenaYaw)
export const gymCount=21
export const [rx,rz]=spec.radii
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
export const serviceRing=spec.annex as Ring
export const servicePlan=serviceRing.map(pt=>q(...pt))
// Local u,y,v. The three corners of the suspended roof are distinct from
// the building footprint. See scripts/geo/fit_arena_wing.py and docs/ARENA.
export const [northTip,southTip,eastTip]=spec.tips.map(([u,,v]):Point=>[u,v])
export const wingPlan=[northTip,southTip,eastTip]
export const fascia=spec.depth
const [[x0,y0,z0],[x1,y1,z1],[x2,y2,z2]]=spec.tips
const det=(x1-x0)*(z2-z0)-(x2-x0)*(z1-z0)
const pitchU=((y1-y0)*(z2-z0)-(y2-y0)*(z1-z0))/det
const pitchV=((y2-y0)*(x1-x0)-(y1-y0)*(x2-x0))/det
export const wingTop=(u:number,v:number)=>y0+pitchU*(u-x0)+pitchV*(v-z0)
export const wingBottom=(u:number,v:number)=>wingTop(u,v)-fascia
export const roofPier=spec.pier
export const roofLights:Point[]=[]
for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  const x=-23+13*i,z=7-12*j
  if(x+1.1*z<=-7&&(x/34)**2+(z/42)**2<=.96)roofLights.push([x,z])
}

// The wide exposed face follows the campus north/south direction. The
// narrow return and the buried edge at the foot are estimates.
export function pierAt(y:number,extra=0):Ring{
  const {base,head}=roofPier
  const t=(y-base[1])/(head[1]-base[1])
  const [x,,a,b,w]=base.map((n,i)=>n+(head[i]-n)*t)
  return [[x-extra,a-extra],[x-extra,b+extra],[x+w+extra,b+extra],[x+w+extra,a-extra]]
}

function pierZone(y:number,h:number):Polygon{
  const a=pierAt(y,.045),b=pierAt(h,.045)
  return [[a[0],a[1],b[1],b[2],b[3],a[3]]]
}

export const canopySupports=spec.supports
export const gymStair=spec.stair
export const stairRun=gymStair.west+gymStair.landing
export const stairEnd=stairRun+gymStair.run
export const stairLevel=(i:number)=>gymStair.first+i*gymStair.rise
export const stairPost:Point=[gymStair.west+.29,18.5]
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


// Clip the inclined roof into strips of at most half a metre of rise.
// Orbit collision uses horizontal volumes, so a single slab would leave
// a false ceiling through the high end of the passage.
function clipLevel(poly:Ring,h:number,above:boolean){
  const out:Ring=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    const d=wingTop(...a)-h,e=wingTop(...b)-h
    if(above?d>=0:d<=0)out.push(a)
    if(d*e<0)out.push([a[0]+(b[0]-a[0])*d/(d-e),a[1]+(b[1]-a[1])*d/(d-e)])
  }
  return out
}

export function arenaRoofVolumes(add:(shape:Polygon,low:number,high:number)=>void){
  const low=Math.min(y0,y1,y2),high=Math.max(y0,y1,y2)
  const count=Math.ceil((high-low)*2),step=(high-low)/count
  for(let i=0;i<count;i++){
    const h=low+step*i
    const cut=i?clipLevel(wingPlan,h,true):wingPlan
    const face=i===count-1?cut:clipLevel(cut,h+step,false)
    add([face.map(a=>q(...a))],h-fascia-.093,h+step+.066)
  }
  const [x,z]=stairPost
  add(rectangle(x-.25,x+.25,z-.25,z+.25),0,wingBottom(x,z)+.03)
  for(const [u,v] of roofLights)
    add(rectangle(u-3.8,u+3.8,v-1.21,v+1.21),wingTop(u,v)-.23,wingTop(u,v)+.57)
  for(let i=0;i<4;i++){
    const y=roofPier.head[1]*i/4,end=roofPier.head[1]*(i+1)/4
    add(pierZone(y,end),y,i===3?end+1.12:end)
  }
  for(const [u,v,w,d] of canopySupports)
    add(rectangle(u-w/2-.05,u+w/2+.05,v-d/2-.05,v+d/2+.05),0,wingBottom(u,v)+.2)
}

export function arenaBarriers(){
  const walls:Polygon[]=[[drum(-.625,doorInset+.24,6)],[servicePlan]]
  const {west,east,front}=gymStair
  walls.push(rectangle(west-.09,east+.09,16.78,front+.09))
  for(const [x,z,turn] of parkedBikes){
    const place=frame(q(x,z),arenaYaw+turn)
    walls.push([[place.q(-.283,-.88),place.q(.283,-.88),place.q(.283,.88),place.q(-.283,.88)]])
  }
  walls.push(pierZone(0,2.25))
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
