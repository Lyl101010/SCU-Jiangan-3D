import type {Model} from './api'
import type {Vec} from '../core/types'
import court from '../../data/qizhi-garden.json'
import {qizhiFront,qizhiIsland,qizhiYaw} from './qizhiPlan'

const {p}=qizhiFront
const h=court.lampHeight
export const qizhiLamps=court.lanterns.map(([u,v])=>p(u,h,v))

function lantern(m:Model,u:number,v:number,detail:boolean){
  const tube=(a:number,b:number,r:number,t:number,color:number,glow=false)=>
    m.cylinder(p(u,(a+b)/2,v),r,b-a,color,glow?'opal':'metal',t,detail?12:8)
  tube(.038,.51,.186,.153,0x898e87)
  tube(.47,h-.25,.115,.075,0xd6dbd5)
  tube(h-.39,h-.22,.109,.23,0x7d8584)
  tube(h-.24,h+.1,.226,.393,0xf6f0db,true)
  tube(h+.092,h+.166,.446,.446,0x878d88)
  tube(h+.164,h+.23,.436,.082,0x636d69)
  if(!detail)return
  tube(.114,.17,.193,.193,0x949590)
  tube(.505,.565,.159,.132,0x686e69)
  tube(h-.38,h-.315,.119,.118,0xc0bba4)
  for(let i=0;i<4;i++){
    const x=Math.cos(i*Math.PI*.5),z=Math.sin(i*Math.PI*.5)
    m.beam(p(u+.229*x,h-.226,v+.229*z),p(u+.401*x,h+.109,v+.401*z),.028,.028,0x717970)
  }
}

/** Gently raised grass and a tapered wheel of stones around each trunk.
 * The greens of the low tufts stay inside the lip of the planter. */
function mound(m:Model,detail:boolean,u:number,v:number,r:number){
  m.cylinder(p(u,.287,v),r,.181,0x98b357,'grass',r*.46,detail?20:12)
  m.cylinder(p(u,.385,v),r*.47,.033,0x899b43,'grass',r*.349,detail?20:12)
  if(!detail)return
  // Alternate the direction of the leaves by the golden angle.
  for(let j=0;j<96;j++){
    const a=u+j*2.399963,t=.38+.555*(j%23)/22
    const x=u+r*t*Math.cos(a),z=v+r*t*Math.sin(a)
    const y=.377-.181*Math.max(0,t-.46)/.54
    for(let i=0;i<3;i++){
      const angle=i*2.12+2.1*j
      const du=.016*Math.cos(angle),dv=.016*Math.sin(angle)
      const tip=y+.073+.028*Math.cos(j*2+i*1.36)
      const lean=1.64+.76*Math.sin(a*7+i)
      m.quad(p(x-du,y-.024,z-dv),p(x+du,y-.024,z+dv),
        p(x+.14*du+lean*dv,tip,z+.14*dv-lean*du),p(x-.14*du+lean*dv,tip,z-.14*dv-lean*du),
        [0x688233,0x809840,0x94ac43,0x759348][(i+j)%4],'plaster')
    }
  }
}

export function qizhiGarden(m:Model,detail:boolean){
  for(const [u,v,r] of court.roundBeds){
    const n=detail?24:16
    // Batch.cylinder has a fixed world axis. Align the cap courses to
    // that axis and recess the grout, otherwise it cuts through the rim.
    const [x,,z]=p(u,0,v)
    m.cylinder([x,.112,z],r-.018,.156,0x746957,'stone',r-.018,n)
    m.cylinder([x,.181,z],r-.143,.062,0xa4b958,'grass',r-.143,n)
    for(let j=0;j<n;j++){
      const radial=(k:number,d:number,y:number):Vec=>{
        const a=k*2*Math.PI/n
        return [x+d*Math.cos(a),y,z+d*Math.sin(a)]
      }
      const a=j+.01,b=j+.99
      const c=j%3?0xc6bdb0:0xbdb4a7
      m.quad(radial(a,r,.21),radial(a,r-.15,.21),radial(b,r-.15,.21),radial(b,r,.21),c)
      m.quad(radial(a,r,.048),radial(a,r,.21),radial(b,r,.21),radial(b,r,.048),c)
      if(detail)for(const t of [a,b])
        m.quad(radial(t,r,.05),radial(t,r,.21),radial(t,r-.15,.21),radial(t,r-.15,.05),0x9b9283)
    }
    mound(m,detail,u,v,r-.2)
  }
  for(const [u,v] of court.islands){
    m.prism([qizhiIsland(u,v)],.037,.174,0xccc6b9,'stone')
    m.prism([qizhiIsland(u,v,.151)],.175,.052,0x91ad4e,'grass')
    mound(m,detail,u,v,1.4)
    if(detail)for(const sign of [-1,1]){
      for(let j=-1;j<=1;j++)
        m.box(p(u+j*1.182,.211,v+sign*1.573),[.018,.014,.159],0x635d56,qizhiYaw)
      m.box(p(u+sign*2.51,.211,v),[.157,.014,.019],0x726b5e,qizhiYaw)
    }
  }
  for(const [u,v] of court.lanterns)lantern(m,u,v,detail)
}
