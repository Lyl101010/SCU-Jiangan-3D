import {seeded} from '../core/geometry'
import type {BankPlant} from './bankPlants'
import {frame} from './api'
import {hillFrame,hillGround,hillSpec,hillYaw,lawnEdge} from './hillPlan'

/** Finer growth along the paving, low and broken across the lawn.
 * Use the same swaying grass atlas and root slope as the riverbank. */
export function hillBeds():BankPlant[]{
  const plants:BankPlant[]=[],rand=seeded(9894)
  const grass=(u:number,v:number,h:number,leaf=false)=>{
    if(v>lawnEdge(u)-h*.62||u<5.4||u>34)return
    const [x,z]=hillFrame.q(u,v)
    const y=hillGround(x,z)
    const dx=(hillGround(x+.031,z)-y)/.031
    const dz=(hillGround(x,z+.031)-y)/.031
    const k=leaf?Math.floor(rand()*3):rand()<.28?7:6
    plants.push([x,y+.007,z,h,rand()*3.14,dx,dz,k,.12+rand()*.74,leaf?5:7])
  }
  for(let i=0;i<650;i++){
    const u=5.9+23.4*rand()
    grass(u,lawnEdge(u)-.083-1.2*rand()**2,.042+rand()*.058)
  }
  for(let i=0;i<176;i++){
    const u=6.6+rand()*24.8,v=-10.5-rand()*10.67
    const h=.039+.041*rand(),n=6+rand()*14
    for(let j=0;j<n;j++)grass(u+1.85*(rand()-.5),v+1.656*(rand()-.5),h*(.68+.48*rand()))
  }
  for(const [u,v,h] of [...hillSpec.palms,...hillSpec.cycads,[...hillSpec.pole,.32],[...hillSpec.low,.26]]){
    const bush=h>1&&h<2
    for(let j=0;j<(bush?73:26);j++){
      const a=j*2.399963,d=.132+rand()*(bush?.48:.346)
      grass(u+d*Math.cos(a),v+d*Math.sin(a),bush?.155+.267*rand():.057+.085*rand(),bush||rand()<.3)
    }
  }
  for(const [u,v,r] of [hillSpec.stem,hillSpec.slab]){
    const upright=u===hillSpec.stem[0]
    const local=frame([u,v],r)
    for(let j=0;j<166;j++){
      const a=j*2.399963
      const [s,t]=local.q((upright?1:1.13)*Math.cos(a)+.355*(rand()-.5),
        (upright?.617:.664)*Math.sin(a)+.286*(rand()-.5)-(upright?.586:0))
      grass(s,t,.043+rand()*(upright?.068:.136),rand()<.46)
    }
  }
  // The darker broad-leaved skirt is visible in the shade just left of
  // the sign. Leave a corridor of shorter growth in front of both stones.
  for(let j=0;j<647;j++){
    const u=12+rand()*9.111
    const v=-19.8+1.72*rand()+Math.sin(u*.728)
    grass(u,v,.131+rand()*.296,rand()<.55)
  }
  return plants
}
