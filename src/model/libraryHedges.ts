import type {Point,Polygon,Vec} from '../core/types'
import type {Model} from './api'
import {seeded} from '../core/geometry'

// World metres. Silhouettes at the foot of the three spreading trees in
// SCU 40394. Depth, the partly hidden fourth crown and the back face of
// the low edging are estimates. Leave the road and bench to the east.
export const lowCrowns=[
  [-220,40.28,1.208,1.576],
  [-221.14,54.48,.929,1.064],
  [-220.2,55.62,.767,.869],
  [-215.3,60.6,.838,1.136],
] as const
export const lakeBeds=[
  {x:-209.15,from:33.1,to:39.7,width:1.21,lip:1.18,top:1.736},
  {x:-210.1,from:47.55,to:57.8,width:1.46,lip:1.37,top:2.028},
] as const
export const post:Point=[-212.43,49.67]
type Sample=(x:number,z:number)=>number|undefined
export function rootY(sample:Sample,x:number,z:number){
  const h=sample(x,z)
  if(h===undefined)throw Error('Lake shrub outside slope')
  return h
}
const circle=(x:number,z:number,r:number,n:number):Point[]=>
  Array.from({length:n},(_,j)=>[x+r*Math.cos(j*Math.PI*2/n),z+r*Math.sin(j*Math.PI*2/n)])
export function hedgeWalk(block:(o:Polygon)=>void){
  for(const [x,z,r] of lowCrowns)block([circle(x,z,.903*r,10)])
  for(const {x,from,to,width} of lakeBeds){
    const a=x-width*.5,b=x+width*.5
    block([[[a,from],[b,from],[b,to],[a,to]]])
  }
  block([circle(...post,.113,7)])
}
// Both detail levels keep a connected dark interior with the same crown
// profile. The skirt follows the bank and tucks into it at the lower edge.
export function crownExtent(t:number){
  return Math.sqrt(Math.max(.00015,1-Math.pow(Math.max(0,t-.215)/.785,2)))
}
export function lakeHedges(m:Model,detail:boolean,sample:Sample){
  const random=seeded(403948)
  for(const [x,z,r,h] of lowCrowns){
    const floor=rootY(sample,x,z)
    const sides=detail?16:9
    let prev:Vec[]=[]
    const rings=detail?[0,.215,.48,.739,.91,.979,1]:[0,.215,.735,.932,1]
    for(const t of rings){
      const turn=circle(x,z,r*crownExtent(t),sides)
      const ring=turn.map(([a,b]):Vec=>{
        const w=t<1?.967+.057*random():0
        const px=x+w*(a-x),pz=z+w*(b-z)
        const g=rootY(sample,px,pz)
        const y=t===0?g-.049:floor+t*h+(1-t)*Math.min(0,g-floor)
        return [px,y,pz]
      })
      if(prev.length)for(let j=0;j<sides;j++){
        const k=(j+1)%sides
        const shade=t<.3?0x15291a:t<.87?0x20341e:0x35492d
        m.quad(prev[j],ring[j],ring[k],prev[k],shade,'foliage')
      }
      prev=ring
    }
  }
  for(const {x,from,to,width,lip,top} of lakeBeds){
    const z=(from+to)/2,l=to-from
    m.box([x,lip/2-.062,z],[width,lip+.124,l],0x756458,0,'stone')
    m.box([x,lip-.039,z],[width+.06,.078,l+.064],0x998575,0,'stone')
    m.box([x,(lip+top)/2,z],[width-.19,top-lip,l-.197],0x304429,0,'foliage')
    if(!detail)continue
    const n=Math.ceil(l/1.38)
    for(const sign of [-1,1])for(let i=1;i<n;i++){
      const u=x+width*.5*sign,v=from+i*l/n
      m.box([u,lip/2-.035,v],[.008,lip-.097,.017],0x483e34,0,'stone')
    }
  }
  const [x,z]=post,y=rootY(sample,x,z)
  m.cylinder([x,y+2.44,z],.075,4.98,0x706c58,'metal',.052,detail?9:6)
  m.cylinder([x,y+.168,z],.135,.389,0x504d3e,'metal',.119,7)
  m.cylinder([x,y+5.07,z],.124,.28,0xf0e3c1,'opal',.171,8)
  m.cylinder([x,y+5.24,z],.201,.077,0x504e43,'metal',.083,8)
}
