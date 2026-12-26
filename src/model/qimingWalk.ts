import {frame,type Model} from './api'
import type {Point,Vec} from '../core/types'
import {avenueBeds,ginkgos,turfLevel,walkLights,walkPoint,walkTap,walkYaw} from './qimingWalkPlan'

/** The walk in SCU 35570 and the reverse view of the auditorium entrance.
 * Beds are flush. Only the trunk, lamps and hydrant stop a pedestrian. */
export function qimingWalk(m:Model,detail:boolean){
  const top=turfLevel
  const rim=(a:Point,b:Point,c:number)=>{
    m.beam([a[0],top-.027,a[1]],[b[0],top-.027,b[1]],.095,.079,c,'stone')
  }
  for(const {plan:[p],lo,hi,south,north} of avenueBeds){
    const [a,b,c,d]=p.map(([x,z]):Vec=>[x,top,z])
    m.quad(a,d,c,b,0x88945a,'grass')
    if(!detail)continue
    for(const v of [south,north]){
      const n=Math.ceil((hi-lo)/1.21)
      const at=(k:number,gap:number)=>walkPoint(lo+(hi-lo)*k/n+gap,v)
      for(let i=0;i<n;i++)rim(at(i,.008),at(i+1,-.008),i%7===1?0xa29f94:0xb3afa1)
    }
    rim(walkPoint(lo,south),walkPoint(lo,north),0xb9b4a6)
    rim(walkPoint(hi,south),walkPoint(hi,north),0xb9b4a6)
  }
  if(detail)for(const {root:[x,z],height:h} of ginkgos){
    m.cylinder([x,.081,z],h*.032,.036,0x665542,'stone',h*.028,11)
  }
  for(const {root,top:cap} of walkLights){
    const {p}=frame(root,walkYaw)
    m.box(p(0,.448,0),[.231,.724,.231],0x878983,walkYaw,'metal')
    m.box(p(0,.917,0),[.162,.224,.162],0xf4e5bf,walkYaw,'lit')
    m.box(p(0,cap-.023,0),[.324,.046,.324],0xb7b6ac,walkYaw,'metal')
    if(!detail)continue
    m.box(p(0,.136,0),[.252,.092,.252],0x565756,walkYaw,'metal')
    m.box(p(0,.979,0),[.291,.054,.291],0x564e40,walkYaw,'metal')
    for(const k of [-1,1]){
      const stem=(side:boolean,d:number,y:number)=>side?p(k*d,y,0):p(0,y,k*d)
      for(const side of [true,false]){
        m.beam(stem(side,.135,.105),stem(side,.135,1.022),.046,.051,0xbebcb1,'metal')
        m.beam(stem(side,.108,.731),stem(side,.201,1.019),.035,.029,0x9b9990,'metal')
      }
    }
  }
  const {p}=frame(walkTap.root,walkYaw)
  m.cylinder(p(0,.469,0),.111,.761,0x9b3026,'metal',.119,12)
  m.cylinder(p(0,.891,0),.147,.104,0xcc4931,'metal',.075,12)
  m.cylinder(p(0,.944,0),.044,.06,0x583f38,'metal',.041,6)
  if(detail){
    m.cylinder(p(0,.14,0),.173,.087,0x673931,'metal',.155,12)
    for(const y of [.207,.481,.842])m.cylinder(p(0,y,0),.146,.04,0x882f24,'metal',.146,12)
    for(const k of [-1,1]){
      m.beam(p(.068*k,.651,0),p(.201*k,.651,0),.137,.138,0xcd4936,'metal')
      m.beam(p(.196*k,.651,0),p(.229*k,.651,0),.162,.162,0x65403c,'metal')
    }
  }
}
