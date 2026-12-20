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
  for(let j=0;j<54;j++){
    const a=u+j*2.399963,t=.49+.491*(j%13)/12
    const x=u+r*t*Math.cos(a),z=v+r*t*Math.sin(a)
    const y=.368-.181*(t-.46)/.54
    for(let i=0;i<2;i++){
      const du=.068*Math.cos(i*1.38+2.1*j),dv=.068*Math.sin(i*1.38+2.1*j)
      const tip=y+.091+.026*Math.cos(j)
      m.quad(p(x-du,y-.021,z-dv),p(x+du,y-.021,z+dv),
        p(x+.18*du+.48*dv,tip,z+.18*dv-.48*du),p(x-.18*du+.48*dv,tip,z-.18*dv-.48*du),
        [0x6f8b34,0x899f3f,0xb1bb4c,0x7c9c4e][(i+j)%4],'plaster')
    }
  }
}

export function qizhiGarden(m:Model,detail:boolean){
  for(const [u,v,r] of court.roundBeds){
    const n=detail?24:16
    m.cylinder(p(u,.111,v),r,.154,0x736b60,'stone',r,n)
    m.cylinder(p(u,.181,v),r-.147,.061,0x92ae4b,'grass',r-.147,n)
    for(let j=0;j<n;j++){
      const radial=(k:number,d:number,y:number):Vec=>{
        const a=k*2*Math.PI/n
        return p(u+d*Math.cos(a),y,v+d*Math.sin(a))
      }
      const a=j+.014,b=j+.986
      const c=j%3?0xc6bdb0:0xbdb4a7
      m.quad(radial(a,r,.21),radial(a,r-.15,.21),radial(b,r-.15,.21),radial(b,r,.21),c)
      m.quad(radial(a,r,.115),radial(a,r,.21),radial(b,r,.21),radial(b,r,.115),c)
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
