import type { Campus, Point, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

const tau = 2*Math.PI
const doorYaw=Math.atan2(60.63,62.72)
const door=frame([-107.5,88.225],doorYaw)
const half=43.555,back=3.65,top=.065
const front=(u:number)=>24.40-.00864*(u+4.2)**2

/** Support for shoes, tyres and their contact shadows. Coordinates are
 * relative to the library entrance, before the roundel's 15.4 m offset. */
export function plazaHeight(u:number,v:number):number {
  return Math.abs(u)<=half&&v>=back&&v<=front(u) ? top : .056
}

/** Adjacent courses use the same angular cuts. A profile can climb a kerb,
 * turn out onto a flat surface or descend to meet the surrounding paving. */
function lathe(m:Model, [x,z]:Point) {
  const at=(a:number,r:number,y:number):Vec=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r]
  const band=(a:number,b:number,r:number,s:number,y:number,h:number,tint:number,surface:Surface='plaster')=>{
    m.quad(at(a,r,y),at(b,r,y),at(b,s,h),at(a,s,h),tint,surface)
  }
  return {at,band}
}

/** The pale crescent opens towards the traffic island. Its profile is
 * visible from above but its rise is unknown, so keep it flush. The nine
 * walkable entrance steps and the raised planting already belong to library. */
function apron(m:Model, detail:boolean) {
  const count=detail?64:24
  const width=(u:number)=>Math.min(3.14,front(u)-4.02)
  const courses=detail?[0x98908a,0xa09991,0xa39c96,0xa29b93,0xa09a94]:[0xa19b94]
  for(let i=0;i<count;i++){
    const u=half*(2*i/count-1),v=half*(2*(i+1)/count-1)
    const at=(x:number,k:number)=>door.p(x,top,front(x)-k*width(x))
    m.quad(at(u,1),at(v,1),door.p(v,top,back),door.p(u,top,back),0xa08b7d,'tile')
    for(let j=0;j<courses.length;j++) {
      const a=j/courses.length,b=(j+1)/courses.length
      const c=detail?a+.014:a
      if(detail)m.quad(at(u,a),at(v,a),at(v,c),at(u,c),0x756e68,'tile')
      m.quad(at(u,c),at(v,c),at(v,b),at(u,b),courses[j],'tile')
    }
  }
}

/** The paving in front of the door. Keep both radii and levels in sync
 * with Paving.height in world/visitors.ts. The stone joints are in-plane. */
function entranceRoundel(m:Model, detail:boolean) {
  const centre=door.q(0,15.4)
  const [x,z]=centre,{at,band}=lathe(m,centre)
  const dark=[0x535864,0x565c67,0x565b65,0x515763,0x545965]
  const lead=0x939194, y=.1015
  const count=detail?20:48
  const radii=detail?[1.10,2.09,3.12,4.18]:[1.10,4.18]
  for(let i=0;i<count;i++){
    const start=tau*i/count-doorYaw,end=tau*(i+1)/count-doorYaw
    const seam=detail ? .006 : 0,steps=detail?3:1
    const arc=(a:number,b:number,joint:boolean)=>{
      for(let j=1;j<radii.length;j++){
        const r=radii[j-1],s=radii[j]
        const cut=detail&&j>1 ? .017 : 0
        if(cut)band(a,b,r,r+cut,y,y,lead)
        band(a,b,r+cut,s,y,y,joint?lead:dark[(i*3+j)%dark.length])
      }
      band(a,b,4.18,4.18,y,.052,0x474445)
    }
    if(seam)arc(start,start+seam,true)
    const pitch=(end-start-seam)/steps
    for(let j=0;j<steps;j++)arc(start+seam+pitch*j,start+seam+pitch*(j+1),false)
  }
  m.cylinder([x,.08625,z],1.11,.0685,0xe7d8be,'plaster',1.11,detail?64:32)
  if(!detail)return
  // Five larger studs and smaller marks are discernible in the panorama.
  for(let i=0;i<20;i++){
    const r=i%4===0 ? .055 : .022
    m.cylinder(at(tau*i/20-doorYaw,.925,.1225),r,.006,0x715747,'metal',r*.95,8)
  }
  m.cylinder([x,.123,z],.070,.007,0x9a703d,'metal',.062,12)
}

/** Fit the stone surround to the mapped grass island. The gently sloped
 * inner edge hides only the few decimetres between polygon and arc. */
function lawn(m:Model, data:Campus, ring:Ring, detail:boolean) {
  let area=0,x=0,z=0
  for(let i=0;i<ring.length;i++){
    const [u,v]=ring[i],[e,n]=ring[(i+1)%ring.length],w=u*n-e*v
    x+=(u+e)*w
    z+=(v+n)*w
    area+=w
  }
  if(Math.abs(area)<1)return
  x/=3*area
  z/=3*area
  const radius=ring.reduce((acc,[u,v])=>acc+Math.hypot(x-u,z-v),0)/ring.length
  const {at,band}=lathe(m,[x,z])
  const edge=[0x63514b,0x624e4a,0x65514c,0x64504c,0x69534c]
  const sectors=detail?176:80
  const circle=(r:number):Ring=>Array.from({length:sectors},(_,i)=>{
    const a=tau*i/sectors
    return [x+r*Math.cos(a),z+r*Math.sin(a)]
  })
  // Follow the actual hole in the road rather than leaving a bright fringe
  // between the circular verge and the map's twenty-sided kerb.
  const shoulder=data.areas.filter(a=>a.layer==='road').flatMap(a=>a.plan.slice(1)).find(r=>
    r.length>=8&&r.every(([u,v])=>Math.abs(Math.hypot(u-x,v-z)-radius-4.5)<1))
  m.prism([shoulder??circle(radius+3.68),circle(radius+1.43)],.049,.026,0x807671,'tile')
  for(let i=0;i<sectors;i++) {
    const a=tau*i/sectors,b=tau*(i+1)/sectors
    const r=radius
    band(a,b,r-.69,r-.54,.012,.13,0x555042)
    band(a,b,r-.54,r-.08,.13,.129,edge[i%5],'stone')
    band(a,b,r-.08,r+.01,.129,.081,0x504344)
    band(a,b,r+.01,r+1.43,.081,.076,edge[(i*3)%5],'stone')
    // The pale line runs inside the road. It sits below the paint at .061.
    band(a,b,r+9.21,r+10.12,.057,.057,i%4===0?0x8f9999:0x939b9c,'stone')
  }

  // Low ground cover under the existing tree in canopy.json. The trunk
  // already has a collider. The surrounding lawn can still be crossed.
  const leaves=[0x486332,0x516d36,0x42602f,0x526d38,0x465e30]
  const count=detail?48:24
  const outer=(a:number)=>at(a,3.62+.17*Math.sin(3*a)+.12*Math.cos(7*a),.014)
  const crest=(a:number)=>at(a,2.83+.12*Math.cos(4*a),.118+.026*Math.cos(5*a))
  for(let i=0;i<count;i++){
    const a=tau*i/count,b=tau*(i+1)/count
    m.quad(at(a,.42,.049),at(b,.42,.049),crest(b),crest(a),leaves[i%5],'grass')
    m.quad(crest(a),crest(b),outer(b),outer(a),leaves[(i*3)%5],'grass')
  }
}

/** Only the small, flush dark rectangles visible in the overhead view.
 * Their purpose cannot be verified from the photo. */
function insets(m:Model) {
  const yaw=Math.atan(.25),bridge=frame([-121.7,184.3],yaw)
  const stones=[
    [19.84,6.72,.36],[22.42,7.72,.53],[19.84,.97,.39],
    [22.42,-17.51,.4],[23.31,-16.46,.46],[24.73,-15.53,.42],
    [22.76,-32.23,.36],[25.26,-32.36,.36],[27.86,-32.36,.36],
    [31.58,-14.15,.29],[33.2,-13.23,.69],[33.62,-15.11,.68],
    [36.09,-17.87,.64],[34.58,-20.11,.43],[39.67,-19.93,.32],
    [39.79,-29.15,.45],[41.26,-30.44,.49],[39.92,-32.84,.41],
    [39.37,-15.2,.5],[40.25,-15.52,.32],[41.66,-15.42,.64]
  ]
  for(const [u,v,w] of stones) {
    const {p}=frame(bridge.q(u,v),yaw)
    const panel=(h:number,r:number,color:number)=>{
      m.quad(p(-r,h,r),p(r,h,r),p(r,h,-r),p(-r,h,-r),color,'metal')
    }
    panel(.061,w/2,0x503f39)
    panel(.064,w*.413,0x65514a)
    for(const d of [-1,1]){
      const x=d*w*.286
      m.quad(p(x-.016,.066,.051),p(x+.016,.066,.051),
        p(x+.016,.066,-.051),p(x-.016,.066,-.051),0x463a33,'metal')
    }
  }
}

/** Base paving, paired stone strips and the central lawn are shared
 * terrain layers. This batch adds only their architectural details. */
export function knowledgePlaza(m:Model,data:Campus,detail:boolean) {
  const island=data.areas.find(a=>a.id==='grass-circle')
  if(island)lawn(m,data,island.plan[0],detail)
  apron(m,detail)
  entranceRoundel(m,detail)
  if(detail)insets(m)
}
