import type {Model} from './api'
import {parkedCycle} from './arenaCycles'
import {entranceRail,labBikes,shuimingFront,shuimingSlab,shuimingYaw,treeWells} from './shuimingPlan'

const {p}=shuimingFront
const yaw=shuimingYaw

export function shuimingGarden(m:Model,detail:boolean){
  for(const [u,v,w,d] of treeWells){
    m.box(p(u,.122,v),[w,.16,d],0xc3bfb7,yaw,'stone')
    m.box(p(u,.203,v),[w-.28,.052,d-.28],0x6c983d,yaw,'grass')
    if(!detail)continue
    // Split the edging into fitted stones, staying inside the bed.
    for(const k of [-1,1]){
      const n=Math.round(d/.86)
      for(let i=0;i<n;i++){
        m.box(p(u+k*(w/2-.07),.197,v+d*((i+.5)/n-.5)),
          [.143,.062,d/n-.012],i%2?0xd7d5ce:0xcfccc6,yaw)
      }
      for(const i of [-1,1])m.box(p(u+i*(w-.28)/4,.197,v+k*(d/2-.07)),
        [(w-.28)/2-.013,.062,.143],0xcac8c0,yaw)
    }
    // The tree heights and slim raised grass belong to separate layers.
    // Scatter low clusters just above the grass, not across the pavement.
    for(let i=0;i<50;i++){
      const a=u+.42*(w-.49)*Math.sin(i*2.4),b=v+.42*(d-.51)*Math.sin(5.83*i+1)
      if(Math.hypot(a-u,b-v)<.2)continue
      for(const t of [i*2.9,i*2.9+1.46]){
        const x=Math.cos(t)*.057,z=Math.sin(t)*.057,h=.276+.052*Math.cos(i*1.32)
        m.quad(p(a-x,.219,b-z),p(a+x,.219,b+z),p(a+x*.17+z*.53,h,b+z*.17-x*.53),
          p(a-x*.17+z*.53,h,b-z*.17-x*.53),[0x87a73e,0x66832b,0x527c39][i%3],'plaster')
      }
    }
  }
  for(const {origin,yaw,color} of labBikes)parkedCycle(m,detail,origin,shuimingSlab,yaw,color)
  const {p:bar,yaw:direction,length,feet,upper,lower}=entranceRail
  const blue=0x318fb2
  for(const y of [lower,upper]){
    m.box(bar(length/2,y,0),[length,.076,.075],0xe4e2d9,direction,'metal')
    if(detail){
      m.box(bar(length/2,y+.031,.035),[length,.011,.012],0xfffefa,direction,'metal')
      m.box(bar(length/2,y-.029,.037),[length,.013,.009],0xaaa9a4,direction,'metal')
    }
  }
  for(const u of feet){
    // The blue foot is wider than the open uprights. Its full base and
    // both horizontal bars use the same frame as the walk barriers.
    m.box(bar(u,shuimingSlab+.036,0),[.38,.072,.34],0x196586,direction,'metal')
    m.box(bar(u,shuimingSlab+.088,0),[.288,.044,.24],blue,direction,'metal')
    for(const d of [-.117,.117])
      m.box(bar(u+d,.407,0),[.025,.51,.097],0x477f99,direction,'metal')
    for(const y of [lower,upper]){
      m.box(bar(u,y,0),[.216,.133,.155],blue,direction,'metal')
      if(detail){
        m.box(bar(u,y+.047,.063),[.19,.021,.036],0x58bdea,direction,'metal')
        m.box(bar(u,y-.046,.065),[.188,.02,.034],0x1b658f,direction,'metal')
      }
    }
  }
  if(!detail)return
  // Transverse white separators beside parked cycles on the left.
  for(let i=0;i<9;i++)
    m.box(p(16.36,.061,18.23+2.94*i),[.12,.01,1.89],0xe6e4d8,yaw,'plaster')
  m.box(p(12.72,.101,27.96),[.15,.119,22.84],0xb9b4a9,yaw)
  m.box(p(39.24,.101,29.97),[.18,.119,29.27],0xacaaa1,yaw)
}
