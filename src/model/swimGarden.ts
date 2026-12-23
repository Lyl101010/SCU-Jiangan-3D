import type { Model } from './api'
import { swimFrame,swimYaw,swimBeds,stairBed,approachBeds,arcadeBeds,type Bed } from './swimPlan'
import { seeded } from '../core/geometry'
import type { Vec } from '../core/types'

const {p}=swimFrame
export type Crown={x:number;v:number;r:number;base:number;h:number;tint:number;tree:boolean}
export const swimCrowns:Crown[]=[]
const tall=(x:number,v:number,r:number,base:number,h:number,tint:number)=>
  swimCrowns.push({x,v,r,base,h,tint,tree:true})
const bush=(x:number,v:number,r:number,h:number,tint:number)=>
  swimCrowns.push({x,v,r,base:.22,h,tint,tree:false})

// Trimmed evergreens flanking the entrance, with a smaller mixed group
// at the western corner. Individual plants are illustrative.
tall(-16.24,32.11,1.83,1.61,3.73,0x406137)
tall(-28.72,31.81,1.194,.81,2.69,0x6f8a4a)
bush(-17.15,33.07,.886,1.27,0x5f5241)
bush(-15.3,33.06,.931,1.18,0x3b5d24)
bush(-13.83,31.89,.891,1.43,0x374c2a)
for(const [a,b,c,d] of approachBeds.slice(1)){
  const x=(a+b)/2
  tall(x,d-1.03,1.742,1.89,3.18,0x354d32)
  bush(x-.326,d-.75,.679,.94,0x4f5942)
  bush(x+.48,c+1.1,.71,1.13,0x283e28)
}
bush(-30.18,32.71,1.047,1.49,0x695345)
bush(-27.19,32.7,.717,.968,0x677d36)
bush(-23.9,32.53,.91,1.26,0x587337)

export const hedges:Bed[]=[
  [-34.68,-32.06,30.21,32.40],[-34.67,-22.33,32.44,33.92],
  [-31.14,-21.31,30.32,31.31],[-8.31,-3.89,35.06,36.19],
  ...[...approachBeds,...arcadeBeds].map(([a,b,c,d])=>[a+.072,b-.072,c+.072,d-.072] as Bed)
]
const belowStair=4+approachBeds.length+arcadeBeds.indexOf(stairBed)
export const hedgeHeight=(i:number)=>i===belowStair?.802:i===4?.633:i===5||i===6?.44:i===3?.593:i===1?.778:.891
export const hedgeTint=(i:number)=>i===3?0x865236:i<3?0x647d38:0x436333

export function swimGarden(m:Model,detail:boolean) {
  const rnd=seeded(51701)
  for(const [a,b,c,d] of swimBeds){
    const x=(a+b)/2,v=(c+d)/2,w=b-a,l=d-c
    m.box(p(x,.143,v),[w,.16,l],0xbcbeb5,swimYaw,'stone')
    m.box(p(x,.226,v),[w-.184,.033,l-.184],0x828742,swimYaw,'foliage')
    if(detail){
      for(let i=0;i<Math.floor(w);i++){
        const u=a+(b-a)*(i+.5)/Math.floor(w)
        m.box(p(u,.170,d+.003),[.013,.108,.016],0x7e8178,swimYaw,'stone')
      }
    }
  }
  for(const [i,[a,b,c,d]] of hedges.entries()){
    const h=hedgeHeight(i)-.23
    m.box(p((a+b)/2,.23+h*.5,(c+d)/2),[b-a,h,d-c],hedgeTint(i),swimYaw,'foliage')
  }
  for(const {x,v,r,h,base,tint,tree} of swimCrowns){
    if(tree){
      m.cylinder(p(x,.155+base/2,v),.123,base+.107,0x554434,'wood',.078,detail?8:5)
      for(const sign of [-1,1])m.beam(p(x,.56*base,v),
        p(x+sign*.36*r,base+.375,v+.175*sign),.081,.085,0x4d4334,'wood')
    }
    const count=detail?13:7
    const rings=tree?[[0,.82],[.26,.95],[.665,1],[.842,.843],[.967,.507],[1,.02]]:
      [[0,.92],[.41,1],[.75,.835],[.935,.51],[1,.015]]
    let previous:Vec[]=[]
    for(const [height,width] of rings){
      const ring=Array.from({length:count},(_,j)=>{
        const t=2*Math.PI*j/count,rad=r*width*(.953+.071*rnd())
        return p(x+rad*Math.cos(t),base+height*h,v+rad*Math.sin(t))
      })
      if(previous.length)for(let j=0;j<count;j++){
        const k=(j+1)%count
        m.quad(previous[j],ring[j],ring[k],previous[k],tint,'foliage')
      }
      previous=ring
    }
  }
}
