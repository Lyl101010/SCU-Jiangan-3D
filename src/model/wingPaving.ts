import type {Point,Polygon,Ring,Vec} from '../core/types'
import {frame,type Model} from './api'
import {qimingFrame as axis,qimingYaw} from './qimingArcade'
import {lakeLanding,planterCorner,type Guard,type Pavement} from './wingLanding'
import {wall} from './wingFrame'

// The terraced court and the narrower flight turn through the same
// three risers. All distances refer to the A colonnade in plan only.
const hall=frame(axis.q(170.65,-2.5),qimingYaw+Math.atan2(24.74,7.71))
const base=.076,top=.46,rise=.13,back=-27.12
const head=2.16,side=1.54,run=.447,wide=.582
// Leave nearly 0.9 m between the outside post and the last mitre.
const pillars=[head+.052,7.22]
const station=(a:Point)=>{
  const [u,v]=axis.local(a)
  return v+.046*(u-194.36)
}
const cross=(u:number,t:number)=>axis.q(u,t-.046*(u-194.36))
const corner=(d:number,t:number)=>{
  const a=station(hall.q(0,d)),b=station(hall.q(1,d))
  return hall.q((t-a)/(b-a),d)
}
const bank=(t:number):[Point,Point]=>[corner(-.076,t),cross(200.71,t)]
const flight=(x:number,d:number,y:number)=>hall.p(x,y,d)
const lift=(a:Point,y:number):Vec=>[a[0],y,a[1]]

export function terrace(ring:Ring){
  const {q,local}=lakeLanding(ring)
  // The upper arris meets the back left corner of the B planter.
  const [u,v]=planterCorner
  const start=q(u,v),front=station(start)
  const stop=(dt:number)=>q(u,v+dt/(station(q(u,v+1))-front))
  const grade=(a:Point)=>base+(top-base)*Math.min(1,Math.max(0,(station(a)-back)/(front-back)))
  const lines=Array.from({length:3},(_,i):[Point,Point,Point]=>{
    const d=side+i*run,t=wide*i
    return [hall.q(head,d),corner(d,front+t),stop(t)]
  })
  const [a,b]=bank(back),[c,e]=bank(front)
  const cap=q(local(e)[0]+.06,v)
  const landing:Polygon=[[hall.q(head,-.076),lines[0][0],lines[0][1],c]]
  const rim:Polygon=[[start,e,cap]]
  const walks:Pavement[]=[
    {shape:[[a,c,e,b]],at:grade},
    {shape:landing,at:()=>top},
    {shape:rim,at:()=>top}
  ]
  for(const i of [1,2]){
    const shape:Polygon=[lines[i-1].concat(lines[i].slice().reverse())]
    walks.push({shape,at:()=>top-i*rise})
  }
  const guards:Guard[]=pillars.map(x=>({
    shape:[[hall.q(x-.049,.12),hall.q(x+.049,.12),
      hall.q(x+.049,2.655),hall.q(x-.049,2.655)]],top:top+.984
  }))
  const riseAt=(a:Point)=>grade(a)-base
  return {lines,front,walks,guards,grade,riseAt}
}

function stairRails(m:Model,detail:boolean){
  const steel=0x9aadaa,post=0x677678
  for(const x of pillars){
    const rail=(d:number,y:number)=>flight(x,d,y)
    const leg=(d:number,bottom:number,h:number)=>{
      m.cylinder(rail(d,(h+bottom)/2),.038,h-bottom,steel,'metal',.038,6)
      if(detail)m.cylinder(rail(d,bottom+.018),.078,.036,post,'metal',.078,8)
    }
    leg(.31,top,1.428)
    leg(side-.067,top,1.428)
    leg(2.576,.067,1.058)
    for(const high of detail?[1.428,1.089,.766]:[1.428,.91]){
      const w=high>1.4?.064:.038
      m.beam(rail(.14,high),rail(side-.067,high),w,w,steel)
      m.beam(rail(side-.067,high),rail(2.585,high-.37),w,w,steel)
      m.beam(rail(2.579,high-.37),rail(2.656,high-.37),w,w,steel)
    }
  }
}

// The opposite end meets the level B walkway with a very shallow grade.
// The drain and nosings use this same plane to avoid floating seams.
export function courtSteps(m:Model,court:ReturnType<typeof terrace>,detail:boolean){
  const {front,lines,walks,grade}=court
  const slope=(lo:number,hi:number,h:number,color:number)=>{
    const [a,b]=bank(lo),[c,d]=bank(hi)
    const p=(a:Point)=>lift(a,h+grade(a))
    m.quad(p(a),p(c),p(d),p(b),color,h?'stone':'paving')
  }
  slope(back,front,0,0xb5a599)
  for(let i=1;i<walks.length;i++){
    const {shape,at}=walks[i]
    m.prism(shape,.027,at(shape[0][0])-.027,i<3?0xb5a59a:0xb5b5ad,'paving')
  }
  const [,a,b]=lines[0]
  m.quad(lift(a,top-rise),lift(b,top-rise),lift(b,top),lift(a,top),0x786f66,'stone')
  stairRails(m,detail)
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
