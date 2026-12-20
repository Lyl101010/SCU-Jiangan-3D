import type {Campus,Point,Vec} from '../core/types'
import {frame,type Model} from './api'
import {coping,riverSite,type Stake} from './riverPlan'

type Builder=Pick<Model,'beam'|'box'|'quad'>
const browns=[0x796458,0x856f5e,0x6a544a,0x726053,0x756051,0x786354,0x665448]
const grooves=[0x322926,0x41352f,0x3a2f2a,0x302824]

function bollard(m:Builder,{p:pos,yaw}:Stake,i:number,detail:boolean){
  const {p}=frame(pos,yaw)
  const block=(y:number,side:number,h:number,tint:number)=>
    m.box(p(0,coping+y,0),[side,h,side],tint,yaw,'plaster')
  const finish=browns[(i+Math.floor(i*.583))%7]
  if(!detail){
    block(.39,.329,.8,finish)
    return
  }
  // Five masonry courses, recessed bed joints and a two-stage cap. The
  // foot projects about five centimetres over the dark retaining wall.
  block(.354,.287,.724,grooves[i%4])
  block(.034,.354,.088,0x524139)
  for(let j=0;j<5;j++){
    const n=(i*29+j*5)%7
    block(.146+j*.127,.313+n*.002,.106,browns[n])
  }
  block(.736,.347,.061,finish)
  block(.777,.308,.031,0x8a7360)
  for(const y of [.371,.644]){
    m.box(p(0,coping+y,0),[.37,.067,.066],0x352c26,yaw,'metal')
  }
}
function span(m:Builder,a:Point,b:Point,detail:boolean,slot:number){
  const bow=.133+.018*Math.sin(slot*3.713)
  const dark=[0x30261d,0x41372b,0x3c3025,0x4b392b]
  for(const row of [0,1]){
    const height=coping+[.371,.644][row],sag=bow+(row===0?.027:0)
    const point=(t:number,offset=0):Vec=>[a[0]+(b[0]-a[0])*t,
      height-4*sag*t*(1-t)+offset,a[1]+(b[1]-a[1])*t]
    const pieces=detail?6:2
    for(let j=0;j<pieces;j++){
      const t=j/pieces,u=(j+1)/pieces
      if(detail)m.beam(point(t),point(u),.028,.03,dark[(j+slot)%4],'metal')
      else m.quad(point(t,-.022),point(u,-.022),point(u,.022),point(t,.022),dark[0],'metal')
    }
  }
}
export function riverRailing(m:Builder,data:Campus,detail:boolean){
  for(const {walk:{posts}} of riverSite(data).banks)
    posts.forEach((post,i)=>{
      bollard(m,post,i,detail)
      if(!i)return
      const left=posts[i-1]
      // Start inside the 18.5 cm ferrules. A line sagging from the post
      // centre would exit under the socket at both ends.
      span(m,frame(left.p,left.yaw).q(.172,0),frame(post.p,post.yaw).q(-.172,0),detail,i)
    })
}
