import type {Point,Polygon,Ring} from '../core/types'
import {right} from './artGalleryPlan'
import {model} from '../../data/art-skylights.json'

export const {corner,edge,piers,soffit,sill}=model
const {west,east,z,rw,re,section}=model
export const shaft=-548.36,balcony=edge+.57
export const postRows=Array.from({length:6},(_,i)=>102.15+i*(corner-.42-102.15)/5)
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
export const roofPaths:[Point,Point][]=[
  [[-583.73,corner+.91],[-556.14,149.18]], [[-583.6,176.92],[-556.14,174.56]],
  [[-556.14,149.18],[-555.93,174.56]], [[-555.96,171.42],[-533.08,171.42]],
  [[-544.3,153.5],[edge+1.06,127.54]], [[edge+1.06,127.54],[-527.12,115.94]],
  [[-544.3,153.5],[-519.78,142.03]], [[-544.3,153.5],[-548.6,155.51]],
  [[-548.6,155.51],[-548.6,171.42]],
  [[-544.3,153.5],[-536.53,171.42]],
  [[-533.08,171.42],[-520.2,209]], [[-533.08,171.42],[-538.8,209]]
]
