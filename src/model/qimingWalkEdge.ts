import type {Area,Point,Ring} from '../core/types'
import {inside,type Triangles} from '../core/geometry'
import {pavingLevel} from '../core/elevation'
import {hallFrame} from './auditoriumPlan'
import {walkPoint} from './qimingWalkPlan'

const along=(p:Point)=>hallFrame.local(p)[0]
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function nearest(r:Ring,at:Point){
  return r.reduce((a,b)=>distance(a,at)<distance(b,at)?a:b)
}

// Exactly two crossings on each of the registered cuts. Retain the
// original vertex order and share the new endpoints between both rings.
function split(ring:Ring,side:(p:Point)=>number){
  const low:Ring=[],high:Ring=[],cut:Ring=[]
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],d=side(a),e=side(b)
    if(d<=0)low.push(a)
    if(d>=0)high.push(a)
    if(!d)cut.push(a)
    if(d*e<0){
      const k=d/(d-e)
      const p:Point=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]
      low.push(p);high.push(p);cut.push(p)
    }
  }
  return {low,high,cut}
}

/** The long curb around A reaches both plazas on its rear side. The
 * 23 mm step needs a small sloping edge to close the map clearance.
 * Keep the lake-facing part in the ordinary curb mesh. */
export function walkApron(areas:Area[]){
  const find=(id:string,u:number,d:number)=>areas.find(a=>a.id===id&&inside(walkPoint(u,d),a.plan))
  const curb=find('curb',51,9.25),near=find('knowledge',37,6),far=find('square',65,5)
  if(!curb||!near||!far||curb.plan.length!==1)return
  const {low:back,high:front,cut}=split(curb.plan[0],p=>hallFrame.local(p)[1]+22.7)
  if(cut.length!==2)return
  const first=near.plan[0],second=far.plan[0]
  const join=first.find(p=>along(p)>25&&along(p)<88&&distance(p,nearest(second,p))<.001)
  if(!join)return
  const {low,high,cut:ends}=split(back,p=>along(p)-along(join))
  if(ends.length!==2)return
  const mid=nearest(ends,join)
  // The street-side straight spans the two slabs. Select its measured
  // ends rather than offsetting every edge of the building.
  const next=(p:Point)=>back[(back.indexOf(p)+1)%back.length]
  const a=back.reduce((p,q)=>distance(p,next(p))>distance(q,next(q))?p:q)
  const [start,end]=[a,next(a)].sort((p,q)=>along(p)-along(q))
  const left=nearest(first,start),right=nearest(second,end)
  if(Math.max(distance(start,left),distance(mid,join),distance(end,right))>.06)return
  const parts=[
    {area:near,ring:low,rim:[start,mid,join,left]},
    {area:far,ring:high,rim:[mid,end,right,join]}
  ]
  return {curb,front,parts}
}

export function paveEdge(g:Triangles,part:NonNullable<ReturnType<typeof walkApron>>['parts'][number],colour:number){
  const {plaza,curb}=pavingLevel
  const [a,b,c,d]=part.rim
  g.face([part.ring],curb,colour)
  g.quad([a[0],curb,a[1]],[b[0],curb,b[1]],[c[0],plaza,c[1]],[d[0],plaza,d[1]],colour,.94,[...a,...b,...c,...d])
}

// Match the actual diagonal of the two triangles. The clearances at
// their opposite ends differ, so the four vertices are not coplanar.
export function rampDepth([a,b,c,d]:Ring,p:Point){
  const area=(s:Point,t:Point,q:Point)=>(q[0]-s[0])*(t[1]-s[1])-(q[1]-s[1])*(t[0]-s[0])
  return area(a,c,p)*area(a,c,b)>=0?area(a,b,p)/area(a,b,c):1-area(c,d,p)/area(c,d,a)
}
