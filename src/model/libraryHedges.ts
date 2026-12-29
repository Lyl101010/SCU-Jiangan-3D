import type {Point,Polygon,Vec} from '../core/types'
import type {Model} from './api'
import edge from '../../data/library-grove-edges.json'
import {seeded} from '../core/geometry'

// World metres. Silhouettes at the foot of the three spreading trees in
// SCU 40394. Depth, the partly hidden fourth crown and the back face of
// the low edging are estimates. Leave the road and bench to the east.
export const {shrubs:lowCrowns,beds:lakeBeds}=edge
export const post=edge.lamp as Point
type Sample=(x:number,z:number)=>number|undefined
export function rootY(sample:Sample,x:number,z:number){
  const h=sample(x,z)
  if(h===undefined)throw Error('Lake shrub outside slope')
  return h
}
export const hedgeLamp=(sample:Sample):Vec=>[post[0],rootY(sample,...post)+5.07,post[1]]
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
    const sides=16
    let prev:Vec[]=[],previousUV:Point[]=[],oldLight=0
    const rings=detail?[0,.215,.48,.739,.91,.979,1]:[0,.215,.48,.739,.923,1]
    for(const t of rings){
      const turn=circle(x,z,r*crownExtent(t),sides)
      const ring=turn.map(([a,b]):Vec=>{
        const w=t<1?.967+.057*random():0
        const px=x+w*(a-x),pz=z+w*(b-z)
        const g=rootY(sample,px,pz)
        const y=t===0?g-.049:floor+t*h+(1-t)*Math.min(0,g-floor)
        return [px,y,pz]
      })
      if(t===1)ring.fill(ring[0])
      // Unfold the rounded shrub from the crown outwards. Each shared
      // vertex has one place on the leaf texture, including the pole.
      const radius=Math.acos(Math.min(1,Math.max(0,t-.215)/.785))*(.785*h+r)*.5+Math.max(0,.215-t)*h
      const uv=circle(x,z,radius*.81,sides)
      const light=.36+.84*t
      if(prev.length)for(let j=0;j<sides;j++){
        const k=(j+1)%sides
        m.quad(prev[j],ring[j],ring[k],prev[k],0x38502a,'foliage',
          [...previousUV[j],...uv[j],...uv[k],...previousUV[k]],[oldLight,light,light,oldLight],true)
      }
      prev=ring;previousUV=uv;oldLight=light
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
  m.cylinder(hedgeLamp(sample),.124,.28,0xf0e3c1,'opal',.171,8)
  m.cylinder([x,y+5.24,z],.201,.077,0x504e43,'metal',.083,8)
}
