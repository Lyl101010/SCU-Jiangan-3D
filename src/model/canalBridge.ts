import type {Point,Vec} from '../core/types'
import {seeded} from '../core/geometry'
import type {Model} from './api'
import {at,type Pass,type Site} from './placeFrame'
import {avenue,roadYaw} from './canalGardenPlan'
import {hedges,pots,potSoil,hedgeSoil,planterSize} from './canalBeds'
import {palms} from './palms'

const red=[0x995f51,0x9e6a5d,0xa26855,0xab735f,0x945f50,0x9b624f,0xa06451]
const mortar=0xd4b999

// A shallow bevel follows the irregular joints on the red sandstone.
// Only the exposed courses need dressed faces. The back of each block
// remains inside the solid mortar bed.
function masonry(m:Model,wall:Site,width:number,level:number,courses:number,seed:number){
  const rnd=seeded(seed)
  const p=wall.p
  function piece(a:number,b:number,y:number,h:number){
    const depth=.015+.013*rnd(),d=.0095+.003*rnd()
    const colour=red[Math.floor(rnd()*red.length)]
    const outline=(inset:number,z:number)=>[p(a+inset,y+inset,z),p(b-inset,y+inset,z),
      p(b-inset,y+h-inset,z),p(a+inset,y+h-inset,z)]
    const foot=outline(0,-.023),edge=outline(0,depth-d),face=outline(d,depth)
    m.quad(face[0],face[1],face[2],face[3],colour,'plaster')
    for(const [j,point] of edge.entries()){
      const k=(j+1)%4
      m.quad(point,edge[k],face[k],face[j],colour,'plaster')
      m.quad(foot[j],foot[k],edge[k],point,colour,'plaster')
    }
  }
  for(let j=0;j<courses;j++){
    let x=-width*.5
    const end=width*.5
    const n=courses===1?7:j===0?3:4
    for(let i=0;i<n;i++){
      const target=j===1&&courses===2?(i+.48)/(n-1):(i+1)/n
      const next=i===n-1?end:width*(target-.5)+(rnd()-.5)*.061
      piece(x+.010,next-.010,level+.010+.259*j,.239)
      x=next
    }
  }
}

function border(pass:Pass,centre:Point,w:number,d:number,courses:number,y:number,seed:number){
  const f=at(pass,centre,roadYaw)
  const t=.148,top=y+.259*courses,{box}=f
  f.barrier(0,0,w+.035,d+.035,top)
  if(!pass.m)return
  // The bridge narrows slightly at the far ends. Carry the ledge
  // down into the adjacent paved verge, without a floating base.
  box(0,.061,0,w-.015,.139,d-.015,0x765444,'plaster')
  const soil=courses===2?potSoil:hedgeSoil
  box(0,(soil+y)*.5-.007,0,w+.006,soil-y-.014,d+.006,pass.detail?mortar:0x905242,'plaster')
  box(0,soil-.027,0,w-2*t,.054,d-2*t,0x546329,'foliage')
  for(const side of [-1,1]){
    const z=side*(d-t)*.5
    box(0,top-.019,z,w,.037,t,side>0?0xa97866:0x9a6855,'plaster')
    box(side*(w-t)*.5,top-.018,0,t,.036,d-2*t,0xb27a65,'plaster')
    if(!pass.detail)continue
    const face=at(pass,f.q(side*w*.5,0),roadYaw+side*Math.PI/2)
    masonry(pass.m,face,d,y,courses,seed+side*321)
    if(courses===2){
      const end=at(pass,f.q(0,d*side*.5),roadYaw+(side>0?0:Math.PI))
      masonry(pass.m,end,w,y,courses,seed+side*197)
    }
  }
}

export function roadGarden(pass:Pass){
  const {m,detail}=pass
  for(const {r,x,cycad} of pots)border(pass,avenue.q(x,r),planterSize,planterSize,2,.13,cycad.seed)
  if(m)palms(pass,pots.map(p=>p.cycad))
  for(const [i,{x,r,length,stems}] of hedges.entries()){
    border(pass,avenue.q(x,r),1.001,length,1,.13,7741+i*571)
    if(!m)continue
    const f=at(pass,avenue.q(x,r),roadYaw)
    if(!detail){
      f.box(0,.898,0,.566,.385,length-.04,0x50612c,'foliage')
      for(let j=0;j<5;j++)f.box(0,.556,(j-2)*length*.2,.047,.378,.051,0x57432a,'wood')
      continue
    }
    const rnd=seeded(211+i*433)
    for(const {across,along,h} of stems){
      const p=(u:number,y:number,v:number)=>avenue.p(across+u,y,along+v)
      const root=p(0,hedgeSoil,0),joint=p(.054*(rnd()-.5),.572,.071*(rnd()-.5))
      m.beam(root,joint,.029,.043,0x583e25,'wood')
      for(const s of [-1,1]){
        m.beam(joint,p(s*.105,h-.072,s*.119),.022,.024,0x553d27,'wood')
        m.beam(joint,p(s*.119,h-.163,-s*.142),.016,.019,0x765034,'wood')
      }
      let last:Vec[]=[]
      for(const [y,w] of [[-.293,.067],[-.168,.142],[.073,.177],[.136,.117],[.148,.009]]){
        const band:Vec[]=Array.from({length:8},(_,j)=>{
          const a=j*Math.PI/4,t=w*(.876+.224*rnd())
          return p(Math.cos(a)*t,h+y+.047*(rnd()-.5),-Math.sin(a)*t*1.136)
        })
        if(last.length)for(let j=0;j<8;j++){
          const k=(j+1)%8
          m.quad(last[j],last[k],band[k],band[j],y<0?0x263817:y>.10?0x445c24:0x304317,'foliage')
        }
        last=band
      }
    }
  }
}
