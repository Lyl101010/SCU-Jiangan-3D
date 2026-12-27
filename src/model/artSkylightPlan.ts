import type {Point,Polygon,Ring} from '../core/types'
import {right} from './artGalleryPlan'
import {model} from '../../data/art-skylights.json'

export const {corner,edge,piers,soffit,sill}=model
const {west,east,z,rw,re,section}=model
export const shaft=-548.36,balcony=edge+.57
export const postRows=Array.from({length:11},(_,i)=>102.15+i*(corner-.42-102.15)/10)
export const flightTop=postRows.at(-3)!,flightFoot=postRows.at(-2)!,stairWest=balcony+.291
export const arcadePosts:Polygon[]=postRows.map(z=>[[[balcony-.286,z-.266],[balcony+.286,z-.266],
  [balcony+.286,z+.266],[balcony-.286,z+.266]]])
export const stairBody:Polygon=[[[stairWest,flightTop-.12],[-541.75,flightTop-.12],
  [-541.75,corner],[balcony-.14,corner],[balcony-.14,flightFoot],[stairWest,flightFoot]]]
export const arcadeDeck:Polygon=[[[balcony-.285,postRows[0]],[-541.75,postRows[0]],
  [-541.75,flightTop],[balcony-.285,flightTop]]]
export const pierBody=(u:number):Polygon=>[[[shaft-.4,u-.41],[shaft+.4,u-.41],
  [shaft+.4,u+.41],[shaft-.4,u+.41]]]
export const rimWidth=.092
export const apron:Polygon=[[[right,177.81],[-541.75,177.81],[-541.75,178.04],[right,178.04]]]
export const circle=(x:number,u:number,r:number,n:number):Ring=>
  Array.from({length:n},(_,i)=>[x+r*Math.cos(2*Math.PI*i/n),u+r*Math.sin(2*Math.PI*i/n)])

// Two openings next to the north walk end in a chord. The second
// also has a flat across one corner where the path turns east.
function half(arc:Ring,test:(x:number,z:number)=>number){
  const result:Ring=[]
  for(let i=0;i<arc.length;i++){
    const a=arc[i],b=arc[(i+1)%arc.length]
    const u=test(...a),v=test(...b)
    if(u>=0)result.push(a)
    if((u<0)!==(v<0)){
      const f=u/(u-v)
      result.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])])
    }
  }
  return result
}

export function gardenPlan(detail:boolean){
  const outline:Ring=[ [edge,101.79],[-529.49,101.79],[-518.75,137.46],
    [-518.75,209],[-541.75,209],[-541.75,178.03],[-584.43,178.03],
    [-584.43,corner],[edge,corner] ]
  const holes:Ring[]=[]
  for(let i=0;i<z.length;i++){
    const n=detail?(i>=3?56:36):16
    const arc=circle(east[i],z[i],re[i],n)
    let well=i<2?half(arc,x=>section-x):arc
    if(i===1)well=half(well,(x,t)=>153.1-t-.468*(x-section))
    holes.push(circle(west[i],z[i],rw[i],n),well)
  }
  return {outline,holes}
}

// Walks over the garden are only visible above the ceiling. The
// traversable part begins farther south, at the northern guardrail.
const walks:[Point,Point][]=[
  [[-583.73,corner+.91],[-556.14,149.18]], [[-583.6,176.92],[-556.14,174.56]],
  [[-556.14,149.18],[-555.93,174.56]], [[-555.96,171.42],[-533.08,171.42]],
  [[-544.3,153.5],[edge+1.06,124.3]], [[edge+1.06,124.3],[-519.78,142.03]],
  [[-544.3,153.5],[-519.78,142.03]], [[-544.3,153.5],[-548.6,155.51]],
  [[-548.6,155.51],[-548.6,171.42]],
  [[-544.3,153.5],[-536.53,171.42]],
  [[-533.08,171.42],[-520.2,209]], [[-533.08,171.42],[-538.8,209]]
]
export const roofPaths=walks.map(([a,c]):[Point,Point]=>{
  const dx=c[0]-a[0],dz=c[1]-a[1]
  const f=.38/Math.hypot(dx,dz)
  return [[a[0]-dx*f,a[1]-dz*f],c[1]===209?c:[c[0]+dx*f,c[1]+dz*f]]
})
