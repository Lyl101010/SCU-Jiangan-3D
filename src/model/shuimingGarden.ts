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
  const [a,b,v]=entranceRail
  for(let i=0;i<=4;i++){
    const u=a+(b-a)*i/4
    m.cylinder(p(u,.472,v),.064,.858,0x277299,'metal',.061,10)
    if(!detail)continue
    m.cylinder(p(u,.879,v),.066,.07,0x388db7,'metal',.053,10)
    m.cylinder(p(u,.093,v),.106,.093,0x54575a,'metal',.093,10)
    for(const y of [.37,.794])m.cylinder(p(u,y,v),.073,.108,0x428eba,'metal',.073,10)
  }
  for(const y of [.37,.794])m.beam(p(a,y,v),p(b,y,v),.075,.074,0xd8d9d2,'metal')
  if(!detail)return
  // Transverse white separators beside parked cycles on the left.
  for(let i=0;i<9;i++)
    m.box(p(16.36,.061,18.23+2.94*i),[.12,.01,1.89],0xe6e4d8,yaw,'plaster')
  m.box(p(12.72,.101,27.96),[.15,.119,22.84],0xb9b4a9,yaw)
  m.box(p(39.24,.101,29.97),[.18,.119,29.27],0xacaaa1,yaw)
}
