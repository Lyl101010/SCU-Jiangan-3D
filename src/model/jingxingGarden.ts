import type { Model } from './api'
import { bridgeFrame,bridgeYaw } from './axialPlan'
import { vergePlots } from './jingxingPlan'

const {p}=bridgeFrame
const tones=[0x506825,0x394824,0x66782e,0x405722,0x596628]
export const vergeCenter=bridgeFrame.q(vergePlots[5].u,vergePlots[5].v)

/** Low clipped planting at the edge of the park. A passage between
 * each pair of plots stays open, without displacing trees or seats. */
export function vergeOutline(m:Pick<Model,'box'>){
  for(const {u,v,length:l,width:w} of vergePlots)
    m.box(p(u,.412,v),[w-.34,.732,l-.34],0x4f6527,bridgeYaw,'foliage')
}

export function roadVerge(m:Model,detail:boolean){
  for(const [i,{u,v,length:l,width:w}] of vergePlots.entries()){
    m.box(p(u,.091,v),[w,.184,l],0x988d7e,bridgeYaw,'stone')
    m.box(p(u,.166,v),[w-.28,.062,l-.28],0x433627,bridgeYaw,'stone')
    // Four bands read from above. Vary the top and shoulders instead of
    // intersecting identical blocks, with a continuous base at each end.
    const parts=detail?10:1
    for(let j=0;j<4;j++){
      const pitch=(w-.36)/4,x=u+(j-1.5)*pitch
      const tint=tones[(i*3+j*2)%tones.length]
      const h=.757+.045*Math.cos(i*1.47+j*4.06)
      const section=(k:number)=>{
        const z=v+(k/parts-.5)*(l-.38)
        const top=h+(detail?.034*Math.sin(k*8.57+i*32.62+j*14.24):0)
        const half=pitch*.483
        const d=detail?.033*Math.sin(j*78+k*17+i):0
        return [p(x-half,.179,z),p(x-half+d,top-.103,z),p(x-half+.106,top,z),
          p(x+half-.106,top+.019,z),p(x+half+d,top-.103,z),p(x+half,.179,z)]
      }
      let a=section(0)
      const end=(face:typeof a)=>{
        m.quad(face[0],face[1],face[4],face[5],0x3c5021,'foliage')
        m.quad(face[1],face[2],face[3],face[4],tint,'foliage')
      }
      end(a)
      for(let k=1;k<=parts;k++){
        const b=section(k)
        for(let s=0;s<5;s++)
          m.quad(a[s],b[s],b[s+1],a[s+1],s===0||s===4?0x354723:tint,'foliage')
        a=b
      }
      end(a.slice().reverse())
    }
  }
}
