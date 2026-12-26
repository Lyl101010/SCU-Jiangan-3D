import type {Vec} from '../core/types'
import type {Model} from './api'
import {courtWall,eastTrees,sixWall,sixSupports,eightWall,eightSupports} from './eastCourtPlan'

/** Three short poles anchored to the soil below the first fork.
 * Offsets are along / across the wall. Leave the two street trees alone.
 * At the narrow front notch turn the long leg into the wider flower bed. */
export function supports(){
  return eastTrees.filter(t=>t.soil>0).map(({x,z,width,height,soil},i)=>{
    const [u,v]=courtWall.local([x,z])
    const h=soil+Math.min(1.5,height*(.327+.007*(i%4)))
    const r=width*height*.0204+.009
    const sign=i%2?1:-1
    const spread=v<9?.34:.585
    const reach=.86+.041*(i%4)
    const feet=i===0?[[.015,1.14],[-.303,-.449],[.298,-.435]]:
      [[sign*reach,.016],[-sign*reach*.63,spread],[-sign*reach*.57,-spread]]
    return {u,v,h,r,soil,feet}
  })
}

export function eastStakes(m:Pick<Model,'quad'>){
  draw(m,courtWall,supports())
}
export function sixStakes(m:Pick<Model,'quad'>){
  draw(m,sixWall,sixSupports())
}
export function eightStakes(m:Pick<Model,'quad'>){
  draw(m,eightWall,eightSupports())
}
function draw(m:Pick<Model,'quad'>,{p}:typeof courtWall,group:ReturnType<typeof supports>){
  for(const [i,{u,v,h,r,soil,feet}] of group.entries()){
    const band=(from:number,to:number,radius:number,tint:number)=>{
      const point=(j:number,y:number)=>p(u+radius*Math.cos(j*Math.PI/5),h+y,v-radius*Math.sin(j*Math.PI/5))
      for(let k=0;k<10;k++)m.quad(point(k,from),point(k+1,from),point(k+1,to),point(k,to),tint,'metal')
    }
    band(-.083,.082,r,0x423c36)
    // The lower ends run a short distance into the bed. A pole stops
    // at the side of the trunk rather than crossing through its centre.
    for(const [j,[du,dv]] of feet.entries()){
      const span=Math.hypot(du,dv),c=du/span,s=dv/span
      const run=span-r-.009,rise=h-soil+.041
      const len=Math.hypot(run,rise),a=rise/len,b=run/len
      const at=(k:number,t:number):Vec=>{
        const rad=.031-.007*t
        const x=rad*Math.cos(k*Math.PI/3),y=rad*Math.sin(k*Math.PI/3)
        const out=span-run*t+y*a
        return p(u+out*c-x*s,h+(t-1)*rise+y*b,v+out*s+x*c)
      }
      const tint=[0x8d7d6b,0x796d60,0x7c6958,0x867562][(i+j)%4]
      for(let k=0;k<6;k++){
        const v0=.012+.019*k
        m.quad(at(k,0),at(k+1,0),at(k+1,1),at(k,1),tint,'wood',
          [.13,v0,.13,v0+.019,.13+len,v0+.019,.13+len,v0])
      }
      m.quad(at(0,1),at(1,1),at(2,1),at(3,1),0xa9997f,'wood')
      m.quad(at(0,1),at(3,1),at(4,1),at(5,1),0xa9997f,'wood')
    }
    band(-.031,-.011,r+.051,0x4b4640)
    band(.017,.035,r+.009,0xaca796)
  }
}
