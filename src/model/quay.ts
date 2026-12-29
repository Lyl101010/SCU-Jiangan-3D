import { lakeLevel } from '../core/elevation'
import type { Campus, Point, Polygon, Ring, Vec } from '../core/types'
import { frame,type Model,type Surface } from './api'

type Floor=(corners:[Vec,Vec,Vec,Vec],c:number,s:Surface)=>void
type Obstacle=(shape:Polygon)=>void
const stone=0xaf9580,cap=0xc5b29e,iron=0xb6bab6
const floor=.098,guardAxis=-.057

/** Follow the six actual segments of the lake below the lecture theatre,
 * from the broad landing to the bend under the trees. Constant-distance
 * parallel lines meet at a common mitre. No rounded gaps at the four turns. */
export function quaySections(ring:Ring){
  const points=ring.slice(175,182).reverse()
  const directions=points.slice(1).map(([x,z],i)=>{
    const a=points[i],yaw=Math.atan2(a[1]-z,x-a[0])
    const width=Math.hypot(x-a[0],z-a[1])
    return {yaw,width,normal:[Math.sin(yaw),Math.cos(yaw)]}
  })
  const offset=points.map((a,i)=>{
    const [nx,nz]=directions[Math.max(0,i-1)].normal
    const [mx,mz]=directions[Math.min(i,directions.length-1)].normal
    const k=1/(1+nx*mx+nz*mz)
    return (depth:number):Point=>[a[0]+(nx+mx)*depth*k,a[1]+(nz+mz)*depth*k]
  })
  return directions.map(({width,yaw},i)=>{
    const q=(t:number,v:number):Point=>{
      const a=offset[i](v),b=offset[i+1](v)
      return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    }
    const p=(t:number,y:number,v:number):Vec=>{
      const [x,z]=q(t,v)
      return [x,y,z]
    }
    return {q,p,width,yaw,local:frame(points[i],yaw)}
  })
}

/** Follow the mitred outer face continuously. The scale of the joints
 * should not reset at a bend. Approximate broad areas of dark runoff and
 * a shaded waterline, without changing the collision or shore planes. */
function masonry(m:Model,part:ReturnType<typeof quaySections>[number],offset:number){
  const {p,q}=part
  const v=.222,a=q(0,v),b=q(1,v)
  const w=Math.hypot(b[0]-a[0],b[1]-a[1])
  const n=Math.ceil(w/.62)
  const base=lakeLevel-.159,top=.084
  const tone=(u:number)=>{
    const damp=.5+.38*Math.cos(.188*(u-81))+.12*Math.cos(.445*(u-80))
    const variation=.42*Math.sin(1.62*u)+.39*Math.cos(2.77*u)+.31*Math.cos(4.75*u)
    return (1.957-.805*damp)*Math.max(.21,1+(.047+.767*damp)*variation)
  }
  for(let i=0;i<n;i++){
    const l=i/n,r=(i+1)/n
    const s=offset+l*w,t=offset+r*w
    const k=tone(s),h=tone(t)
    m.quad(p(l,base,v),p(r,base,v),p(r,top,v),p(l,top,v),0xffc89a,'ashlar',
      [s,base-top,t,0],[k*.78,h*.78,h,k])
  }
  return offset+w
}

/** Short flight visible against the masonry in 34850. It is on the water
 * side of the guard. Preserve a continuous barrier at promenade level. */
function serviceSteps(m:Model,origin:Point,yaw:number,detail:boolean){
  const {p}=frame(origin,yaw)
  const rise=(.106-lakeLevel-.126)/12
  const at=(i:number)=>.106-i*rise
  for(let i=0;i<=12;i++){
    const h=at(i)
    m.box(p(i*.285,h-.104,.797),[.301,.208,1.23],0xa28e7a,yaw,'stone')
    if(detail)m.box(p(i*.285+.12,h-.018,.82),[.073,.042,1.235],cap,yaw)
  }
  for(const v of [.28,1.344]){
    m.beam(p(-.12,-.109,v),p(3.56,at(12)-.2,v),.193,.267,0x84786b,'stone')
    for(const i of [0,4,8,12])m.box(p(i*.285,at(i)+.438,v),[.076,.986,.076],iron,yaw,'metal')
    for(const y of [.412,.933])m.beam(p(0,at(0)+y,v),p(3.42,at(12)+y,v),.073,.083,iron)
  }
  for(const i of [0,6,12])m.box(p(i*.285,at(i)-.368,.711),[.233,.524,.987],0x7c7164,yaw)
}

/** Beds are broken into sections. Leave the ends of each section free
 * for reaching the walkway from the campus. Keep the grove at the west
 * end clear. Lamp and planting positions are estimates from the photos. */
// Image-space control ranges are in docs/SHORE.md. Heights use the campus
// datum. Keep the red facade low and leave gaps between the taller crowns
// in front of the foyer. The lamps and collision rectangles stay independent.
const beds=[
  [1,3,15,1.01],[1,18,31,1.12],[1,34,47,1.16],[1,52,59,1.12],
  [2,1.52,8.03,1.04],[3,1.75,10.88,2.13],[3,13.76,22.5,2.32],[4,2.12,9.35,2.24]
]
const bedZ=-2.826

/** One profile for opaque foliage in both meshes and close leaf sprays.
 * The row eases down and narrows beside each access gap. */
export function quayCrown(a:number,b:number,height:number,x:number){
  const end=Math.max(0,1-Math.min(b-x,x-a)/.82)**2
  const wide=height>1.5
  const sway=.72*Math.sin(1.41*x)+.54*Math.sin(2.62*x+.75)+.28*Math.cos(6.37*x)
  const top=height+(wide?.126:.056)*sway-(wide?.384:.199)*end
  const radius=.436+.025*Math.sin(2.57*x)-.157*end
  const z=bedZ+.024*Math.cos(2.74*x)
  return {top,radius,z}
}

/** The tips fade in the distance. Keep the rise, ends and leaf shadows
 * on one shared indexed surface, including in the moving view and water. */
function shrubs(m:Model,p:ReturnType<typeof frame>['p'],a:number,b:number,height:number,detail:boolean){
  const n=Math.ceil((b-a)/.46)
  const line=Array.from({length:n+1},(_,k)=>{
    const x=a+.083+(b-a-.166)*k/n
    return {x,...quayCrown(a,b,height,x)}
  })
  // A dark interior behind the sparse outer shoots in direct sun.
  const colour=height>1.5?0x4c6b34:0x4d702e
  function row(k:number){
    const {x,top,radius:r,z}=line[k]
    const shoulder=top-(height>1.5?.344:.205)
    const outline=[[r*.79,.335,.46]]
    if(detail)outline.push([r,.335+(shoulder-.335)*.6,.766])
    outline.push([r,shoulder,.97])
    if(detail)outline.push([r*.81,top-.097,1.10])
    outline.push([r*.42,top,1.25])
    const turn=outline.slice().reverse().map(([v,y,c])=>[-v,y,c])
    const bounce=1+.073*Math.sin(2.35*x)+.044*Math.sin(6.91*x)
    let t=0
    return [...outline,...turn].map(([v,y,c],i,all)=>{
      if(i)t+=Math.hypot(y-all[i-1][1],v-all[i-1][0])
      return {point:p(x,y,z+v),x,t,c:c*bounce}
    })
  }
  const cap=(r:ReturnType<typeof row>)=>{
    const last=r.length-1
    for(let i=0;i+1<r.length/2;i++){
      const a=r[i],b=r[i+1],c=r[last-i-1],d=r[last-i]
      m.quad(a.point,b.point,c.point,d.point,colour,'foliage',undefined,[a.c,b.c,c.c,d.c])
    }
  }
  let prev=row(0)
  cap(prev)
  // Only span across a near section if the chord would leave every
  // skipped tip within 5 cm of the original. Never skip the shoulders.
  const skip=(i:number,j:number)=>{
    for(let k=i+1;k<j;k++){
      const t=(k-i)/(j-i)
      if(Math.abs(line[k].top-(1-t)*line[i].top-t*line[j].top)>.05)return false
    }
    return true
  }
  for(let start=0;start<n;){
    let k=start+1
    if(!detail&&start)while(k<n-1&&k-start<5&&skip(start,k+1))k++
    const next=row(k)
    start=k
    for(let j=1;j<prev.length;j++){
      const a=prev[j-1],b=next[j-1],c=next[j],d=prev[j]
      m.quad(a.point,b.point,c.point,d.point,colour,'foliage',
        [a.x,a.t,b.x,b.t,c.x,c.t,d.x,d.t],[a.c,b.c,c.c,d.c],true)
    }
    prev=next
  }
  cap(prev.reverse())
}

export function quayBeds(data:Campus){
  const ring=data.areas.find(a=>a.id==='r9454822')?.plan[0]
  if(!ring||ring.length<182)return []
  const sections=quaySections(ring)
  return beds.map(([i,a,b,height])=>({a,b,height,z:bedZ,i,p:sections[i].local.p}))
}

/** Endpoints of the six real handrail axes. The low tier can still
 * project the posts even when no directional shadow texture exists. */
export function quayRails(data:Campus){
  const edge=data.areas.find(a=>a.id==='r9454822')?.plan[0]
  if(!edge||edge.length<182)return new Float32Array(24)
  return new Float32Array(quaySections(edge).flatMap(({q})=>[...q(0,guardAxis),...q(1,guardAxis)]))
}

export function quayLamps(data:Campus){
  return quayBeds(data).filter(({i})=>i!==3).map(({a,z,p})=>p(a+1.23,3.594,z))
}

export function quay(ring:Ring,obstacle:Obstacle,surface:Floor,m?:Model,detail=false){
  if(ring.length<182)return
  const parts=quaySections(ring)
  let offset=0
  for(const [i,{p,q,width,yaw}] of parts.entries()){
    const edge=-2.08
    if(!m){
      obstacle([[q(0,.185),q(1,.185),q(1,-.343),q(0,-.343)]])
      const path=(a:number,b:number,h:number,k:number,c:number)=>
        surface([p(0,h,a),p(1,h,a),p(1,k,b),p(0,k,b)],c,'paving')
      path(-.297,edge,floor,floor,0xbba994)
      path(edge,edge-.233,floor,.012,0x9d907f)
      continue
    }
    const face=(v:number,a:number,v2:number,b:number,c:number,s:Surface='stone')=>
      m.quad(p(0,a,v),p(1,a,v),p(1,b,v2),p(0,b,v2),c,s)
    offset=masonry(m,parts[i],offset)
    face(.267,.04,.267,.168,stone)
    face(.267,.168,.231,.193,cap)
    face(.231,.193,-.352,.193,cap)
    face(-.352,.193,-.352,.018,stone)
    if(detail){
      face(.228,lakeLevel-.002,.228,lakeLevel+.076,0x645a48)
      face(.224,lakeLevel+.076,.224,lakeLevel+.128,0x88775f)
      face(.279,.083,.279,.112,0x716456)
    }
    const count=Math.round(width/3.03)
    for(let j=i?1:0;j<=count;j++){
      const t=j/count
      const box=(y:number,w:number,h:number,c:number)=>m.box(p(t,y,guardAxis),[w,h,w],c,yaw,'stone')
      box(.675,.363,1.05,stone)
      if(detail){
        box(.25,.396,.184,0x927964)
        box(1.155,.378,.092,0xa28970)
        box(1.233,.398,.083,cap)
      }
    }
    for(const y of [.461,.759,1.056]){
      const w=y>1?.079:.048
      if(detail){
        const tube=(t:number,k:number)=>{
          const a=k*Math.PI/4
          return p(t,y+Math.sin(a)*w*.5,guardAxis+Math.cos(a)*w*.5)
        }
        for(let k=0;k<8;k++)m.quad(tube(0,k),tube(1,k),tube(1,k+1),tube(0,k+1),iron,'metal')
      }else m.quad(p(0,y-w/2,-.06),p(1,y-w/2,-.06),p(1,y+w/2,-.06),p(0,y+w/2,-.06),iron,'metal')
    }
  }
  if(m)serviceSteps(m,parts[1].local.q(47.5,0),parts[1].yaw,detail)
  for(const [index,a,b,height] of beds){
    const {local:{p,q},yaw}=parts[index]
    const w=b-a,center=(a+b)/2,z=bedZ
    if(!m){
      obstacle([[q(a,z-.526),q(b,z-.526),q(b,z+.526),q(a,z+.526)]])
      continue
    }
    m.box(p(center,.193,z),[w,.347,1.052],0x897664,yaw)
    shrubs(m,p,a,b,height,detail)
    if(detail)for(const k of [-1,1])m.box(p(center,.359,z+k*.48),[w,.076,.13],cap,yaw)
    if(index===3)continue
    const x=a+1.23
    m.cylinder(p(x,1.874,z),.085,3.168,0x43494a,'metal',.048,8)
    m.cylinder(p(x,3.493,z),.114,.213,0x505351,'metal',.308,10)
    m.cylinder(p(x,3.594,z),.282,.104,0xf3e9d5,'opal',.262,10)
    m.cylinder(p(x,3.682,z),.316,.107,0x494e51,'metal',.087,10)
  }
}
