import type { Model } from './api'
import { bridgeFrame,bridgeYaw } from './axialPlan'
import { cutHedge } from './cutHedge'
import { vergePlots } from './jingxingPlan'

const {p}=bridgeFrame
const tones=[0x5f7931,0x485a2d,0x7b8d36,0x47662f,0x68792c]
export const vergeCenter=bridgeFrame.q(vergePlots[5].u,vergePlots[5].v)

/** Low clipped planting at the edge of the park. A passage between
 * each pair of plots stays open, without displacing trees or seats. */
export function vergeOutline(m:Pick<Model,'box'>){
  for(const {u,v,length:l,width:w} of vergePlots)
    m.box(p(u,.412,v),[w-.34,.732,l-.34],0x4f6527,bridgeYaw,'foliage')
}

export function roadVerge(m:Pick<Model,'box'|'quad'>,detail:boolean){
  for(const [i,{u,v,length:l,width:w}] of vergePlots.entries()){
    m.box(p(u,.091,v),[w,.184,l],0x988d7e,bridgeYaw,'stone')
    m.box(p(u,.166,v),[w-.28,.062,l-.28],0x433627,bridgeYaw,'stone')
    // Four bands read from above. Vary the top and shoulders instead of
    // intersecting identical blocks, with a continuous base at each end.
    for(let j=0;j<4;j++){
      const pitch=(w-.36)/4,x=u+(j-1.5)*pitch
      const tint=tones[(i*3+j*2)%tones.length]
      const h=.757+.045*Math.cos(i*1.47+j*4.06)
      cutHedge(m,x,v,pitch*.966,l-.38,h,tint,4597+i*199+j*67,detail?'band':'far')
    }
  }
}
