import {hallBay,hallFrame} from './auditoriumPlan'
import {wall} from './wingFrame'
import type {Model} from './api'
import type {Point} from '../core/types'

const {p,q,sill,length,windowStart,turn,returnFace,local}=hallBay
const far=returnFace.q(turn,0)
const [edge,depth]=local(far)
const rise=4.005
const ivory=0xd5c9b7, metal=0x6f8084, dark=0x3a4646, maple=0xb58e65

/** The mapped corner is hollow behind both glass faces. The exterior
 * outline, roof and walk barrier keep the original corner. */
export function hollowCorner(plan:Point[]){
  return [...plan.slice(0,-2),hallFrame.local(q(windowStart,0)),
    hallFrame.local(q(windowStart,depth)),hallFrame.local(far),...plan.slice(-1)]
}

function room(m:Model,detail:boolean){
  const f=wall(m,q(0,0),q(length,0))
  const {box,panel}=f
  const a=windowStart,b=edge
  m.prism([[q(a,0),q(length,0),far,q(a,depth)]],.016,sill-.016,0xaa9980,'hall')
  // Low back wall and the edge of each recessed upper gallery.
  panel(a,b,sill,16.753,depth+.037,0x455452,'hall')
  for(let j=0;j<4;j++){
    const y=sill+j*rise
    const limit=j?b+.26:b
    if(j){
      box(a,limit,y-.22,y,depth,-2.04,0xb4b4aa,'hall')
      panel(a,limit,y-.37,y-.22,-2.033,dark,'hall')
      panel(a,limit,y,y+.92,-2.12,0x496165,'hall')
      box(a,limit,y+.904,y+.963,-2.17,-2.04,metal,'hall')
    }
    for(let i=0;i<6;i++){
      const x=a+.1+i*(b-a-.2)/6
      const x1=x+(b-a-.2)/6
      const doorway=i===1||(!j&&i===4)
      panel(x+.049,x1-.05,y+.03,y+2.63,depth+.097,
        doorway?0x344543:(i+j)%3?0x82796c:0x877c69,'hall')
      panel(x+.05,x1-.05,y+2.71,y+3.51,depth+.095,0xc0c5bf,'hall')
      if(!detail)continue
      if(!doorway){
        panel(x+.12,x1-.12,y+1.01,y+2.49,depth+.123,0x527177,'hall')
        box(x+.11,x1-.11,y+.961,y+1.02,depth+.108,depth+.38,ivory,'hall')
      }
      if(j)box(x,x+.062,y-.015,y+.96,-2.19,-2.05,metal,'hall')
    }
    if(detail&&j){
      for(let i=0;i<3;i++){
        const x=a+1.46+i*3.86
        box(x,x+1.84,y+3.493,y+3.549,-4.29,-4.095,0xeee4ca,'hall')
      }
    }
  }
  // Structural line and blind boxes visible across the two glazed faces.
  for(const x of [a+.15,16.21,20.07,23.06]){
    box(x-.105,x+.105,sill,16.775,-2.572,-2.304,0x9eaaa8,'hall')
    if(detail)box(x-.079,x+.079,sill,16.78,-2.306,-2.278,0xc6c9bf,'hall')
  }
  box(15.73,length-1.5,4.964,5.04,-1.298,-1.056,metal,'hall')
  for(const x of [16.21,20.07,23.06])box(x-.06,x+.06,4.972,5.03,-2.08,-.81,metal,'hall')
  for(const y of [5.018,9.024,13.029,16.65]){
    box(a,length-.57,y-.152,y,-.85,-.638,0x9caaab,'hall')
  }
}

function furnishings(m:Model,detail:boolean){
  const box=wall(m,q(0,0),q(1,0)).box
  const surface=sill+.752
  const lamp=(x:number,d:number,i:number)=>{
    const y=3.54+(i%3)*.09
    const shade=i%3===1?0xd6bb7d:0xc27354
    m.cylinder(p(x,y,d),.234,.208,shade,'hall',.092,detail?10:6)
    if(detail){
      m.cylinder(p(x,y-.112,d),.215,.021,0xffe49c,'hall',.217,10)
      box(x-.01,x+.01,y+.09,4.96,d-.01,d+.01,dark,'hall')
      box(x-.11,x+.11,4.932,5.04,d-.092,d+.092,metal,'hall')
    }
  }
  const table=(x:number,d:number,i:number)=>{
    box(x-.91,x+.91,surface-.079,surface,d-.392,d+.392,maple,'hall')
    for(const s of [-1,1]){
      const u=x+s*.728
      box(u-.061,u+.061,sill,surface-.071,d-.27,d+.27,0x4a4942,'hall')
    }
    lamp(x,d,i)
    if(!detail)return
    // Painted timber chair backs and dark legs behind the tables.
    for(const s of [-1,1])for(const t of [-1,1]){
      const u=x+.428*s+.034*(i%2),v=d+.51*t,back=v+.165*t
      const wood=i%2===0?0xd0c19c:0xeee1c1
      box(u-.19,u+.19,sill+.393,sill+.451,v-.177,v+.177,0x936e4b,'hall')
      box(u-.195,u+.195,sill+.758,sill+.886,back-.026,back+.026,wood,'hall')
      for(const j of [-1,1]){
        const leg=u+j*.159
        box(leg-.021,leg+.021,sill,sill+.848,back-.022,back+.022,wood,'hall')
        box(leg-.021,leg+.021,sill,sill+.409,v-.161*t-.022,v-.161*t+.022,dark,'hall')
      }
    }
  }
  for(let i=0;i<4;i++)table(16.52+i*2.16,-1.17,i)
  table(22.01,-4.24,4)
  table(19.55,-4.24,5)
}

export function hallRoom(m:Model,detail:boolean){
  room(m,detail)
  furnishings(m,detail)
}
