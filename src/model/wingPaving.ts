import type {Point,Polygon,Ring,Vec} from '../core/types'
import type {Model} from './api'
import {hallAccess,buildHallAccess} from './hallAccess'
import {hallBay as hall} from './auditoriumPlan'
import {lakeLanding,planterCorner,type Pavement} from './wingLanding'
import {wall,wingFrame as axis} from './wingFrame'

// A shallow grade joins the B paving and the broad steps. The separate
// hall door, short flight, ramp and planter sit on this same grade.
// The upper tread now spans from A's bottom post to the fixed B
// planter. Cant the whole plane so its far edge meets the ramp foot.
const base=.076,top=.46,rise=.13,back=-26.35,wide=.582,cant=.371
const station=(a:Point)=>{
  const [u,v]=axis.local(a)
  return v+cant*(u-194.36)
}
const cross=(u:number,t:number)=>axis.q(u,t-cant*(u-194.36))
const corner=(d:number,t:number)=>{
  const a=station(hall.q(0,d)),b=station(hall.q(1,d))
  return hall.q((t-a)/(b-a),d)
}
const bank=(t:number):[Point,Point]=>[corner(-.076,t),cross(200.71,t)]
const lift=(a:Point,y:number):Vec=>[a[0],y,a[1]]

export function terrace(ring:Ring){
  const {q,local}=lakeLanding(ring)
  // The upper arris meets the back left corner of the B planter.
  const [u,v]=planterCorner
  const start=q(u,v),front=station(start)
  const stop=(dt:number)=>q(u,v+dt/(station(q(u,v+1))-front))
  const grade=(a:Point)=>base+(top-base)*Math.min(1,Math.max(0,(station(a)-back)/(front-back)))
  const lines=Array.from({length:3},(_,i):[Point,Point]=>{
    const t=wide*i
    return [corner(-.076,front+t),stop(t)]
  })
  const [a,b]=bank(back),[c,e]=bank(front)
  const cap=q(local(e)[0]+.06,v)
  const rim:Polygon=[[start,e,cap]]
  const slabs:Pavement[]=[
    {shape:[[a,c,e,b]],at:grade},
    {shape:rim,at:()=>top}
  ]
  for(const i of [1,2]){
    const shape:Polygon=[lines[i-1].concat(lines[i].slice().reverse())]
    slabs.push({shape,at:()=>top-i*rise})
  }
  const access=hallAccess(grade)
  const riseAt=(a:Point)=>grade(a)-base
  return {lines,front,walks:[...slabs,...access.walks],guards:access.guards,access,slabs,grade,riseAt}
}

// The opposite end meets the level B walkway with a very shallow grade.
// The drain and nosings use this same plane to avoid floating seams.
export function courtSteps(m:Model,court:ReturnType<typeof terrace>,detail:boolean){
  const {front,lines,slabs,grade}=court
  const slope=(lo:number,hi:number,h:number,color:number)=>{
    const [a,b]=bank(lo),[c,d]=bank(hi)
    const p=(a:Point)=>lift(a,h+grade(a))
    m.quad(p(a),p(c),p(d),p(b),color,h?'stone':'paving')
  }
  slope(back,front,0,0xb5a599)
  for(let i=1;i<slabs.length;i++){
    const {shape,at}=slabs[i]
    m.prism(shape,.027,at(shape[0][0])-.027,i<2?0xb5a59a:0xb5b5ad,'paving')
  }
  const [a,b]=lines[0]
  m.quad(lift(a,top-rise),lift(b,top-rise),lift(b,top),lift(a,top),0x786f66,'stone')
  buildHallAccess(m,court.access,detail)
  if(!detail)return
  // A transverse row of ochre drain covers, with a short slot per cover.
  const t=-23.32
  slope(t-.163,t+.163,.005,0x574f45)
  const ends=bank(t)
  const x0=axis.local(ends[0])[0],x1=axis.local(ends[1])[0]
  const p=(x:number,d:number,h:number)=>{
    const a=cross(x,t+d)
    return lift(a,grade(a)+h)
  }
  for(let x=x0;x<x1;x+=.189){
    m.quad(p(x,-.14,.01),p(x,.14,.01),p(x+.176,.14,.01),p(x+.176,-.14,.01),
      [0x9b8b79,0x998779,0x87766a,0x998b7e][Math.round((x-x0)/.189)%4],'stone')
    m.quad(p(x+.073,-.084,.013),p(x+.073,.084,.013),p(x+.096,.084,.013),p(x+.096,-.084,.013),0x3e3c36,'metal')
  }
  for(const [i,line] of lines.entries()){
    const y=top-i*rise
    for(let j=1;j<line.length;j++){
      const {w,panel,edge}=wall(m,line[j-1],line[j])
      edge(.002,w-.002,y+.003,-.058,0,0xc9c8c2,'stone')
      panel(.002,w-.002,y-.034,y+.003,.002,0xc9c8c2,'stone')
      panel(.004,w-.005,y-.091,y-.062,.004,0x645f5c)
      edge(.01,w-.01,y+.006,-.034,-.027,0x877e76)
    }
  }
}
