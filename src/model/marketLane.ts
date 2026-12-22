import type {Point} from '../core/types'
import {frame,type Model} from './api'

// Local u follows the east leg of the street, v crosses towards the south.
// The origin is the intersection in w484351220. Never use a camera as
// the basis for the collision or lamp index.
export const marketOrigin:Point=[-739.53,423.75]
export const marketYaw=.605
export const marketAxis=frame(marketOrigin,marketYaw)
export const marketSurface=.102

export const marketCycles=[
  [-19.73,-8.61,-.39,0x359ac1],
  [-18.97,-8.44,-.34,0xd74932]
].map(([u,v,a,color])=>({origin:marketAxis.q(u,v),yaw:marketYaw+a,color}))
export const creamBike={origin:marketAxis.q(-17.38,-7.75),yaw:marketYaw-1.22,color:0xe9dcc3}
export const laneLights=[
  {u:-20.92,v:.62,h:3.72},
  {u:-2.51,v:-2.76,h:3.63},
  {u:-2.39,v:2.26,h:3.63}
]
export const hydrant:Point=[-4.55,-8.19]

/** Twin metal uprights, a narrow collar and four inclined stays supporting
 * a shallow disc. A viewer sees through the gap in the stem when looking along the street. */
export function laneLamp(m:Model,detail:boolean,u:number,v:number,h:number){
  const {p}=marketAxis
  const silver=0xa6a8a3,dark=0x46494a,edge=0x353335
  const ring=(y:number,r:number,t:number,c:number,rt=r,glow=false)=>
    m.cylinder(p(u,y,v),r,t,c,glow?'lit':'metal',rt,detail?16:8)
  ring(marketSurface+.034,.164,.07,0x797571,.142)
  ring(marketSurface+.173,.09,.228,silver,.075)
  const start=marketSurface+.20,stop=h-.34
  for(const side of [-1,1]){
    const z=v+side*.047
    m.box(p(u,(stop+start)*.5,z),[.049,stop-start+.02,.037],silver,marketYaw,'metal')
  }
  for(const y of detail?[.47,1.79,stop-.067]:[stop-.067])
    m.box(p(u,y,v),[.062,.085,.145],silver,marketYaw,'metal')
  ring(stop,.091,.139,dark)
  ring(stop+.098,.075,.135,edge,.091)
  // Leave the sloping underside of the diffuser visible from the ground.
  ring(h-.148,.08,.129,dark,.202)
  ring(h-.064,.182,.089,0xfff0cc,.317,true)
  ring(h-.008,.324,.03,edge,.32)
  if(!detail)return
  ring(h+.027,.32,.041,dark,.227)
  for(let i=0;i<4;i++){
    const a=.48+i*Math.PI*.5,c=Math.cos(a),s=Math.sin(a)
    m.beam(p(u+.065*c,stop-.015,v+.065*s),p(u+.337*c,h+.027,v+.337*s),.028,.041,edge)
  }
}

export function marketHydrant(m:Model,detail:boolean){
  const [u,v]=hydrant
  const steel=0xf0d5c6,red=0xc33531,base=marketSurface
  const p=(x:number,y:number,z:number)=>marketAxis.p(u+x,base+y,v+z)
  m.cylinder(p(0,.269,0),.091,.538,red,'metal',.083,10)
  m.cylinder(p(0,.542,0),.115,.107,red,'metal',.036,10)
  m.beam(p(0,.36,-.177),p(0,.36,.177),.11,.11,red)
  if(!detail)return
  for(const y of [.031,.201,.457,.483])m.cylinder(p(0,y,0),y<.035?.128:.104,.024,red,'metal',undefined,10)
  m.cylinder(p(0,.609,0),.037,.046,steel,'metal',.032,6)
  for(const s of [-1,1])m.box(p(0,.36,.18*s),[.086,.093,.029],steel,marketYaw,'metal')
}
