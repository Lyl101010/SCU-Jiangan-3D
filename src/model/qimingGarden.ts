import { bridgeFrame,bridgeYaw } from './axialPlan'
import type { Polygon,Vec } from '../core/types'
import type { Model } from './api'
import plan from '../../data/qiming-garden.json'

const {u,centres,width,length,top}=plan.hedge
const {p,q}=bridgeFrame
const a=width/2,b=length/2
const colours=[0x617633,0x5a6e28,0x627d2c,0x576d2b,0x62762a]

export function hedgeBarriers():Polygon[]{
  return centres.map(v=>[[q(u-a,v-b),q(u+a,v-b),q(u+a,v+b),q(u-a,v+b)]])
}

/** The three short hedges on the light paving, pointing along the end
 * wall of Qiming A. Also used as the low-sun projection silhouette. */
export function gardenHedges(m:Pick<Model,'box'>){
  for(const v of centres){
    m.box(p(u,.117,v),[width,.16,length],0x928377,bridgeYaw,'stone')
    m.box(p(u,.173,v),[width-.18,.086,length-.18],0x594633,bridgeYaw,'stone')
    m.box(p(u,(.19+top)/2,v),[width-.23,top-.19,length-.24],0x4c6528,bridgeYaw,'foliage')
  }
}

/** A few uneven courses along the cut faces. Preserve the common
 * footprint and height at distance, including the low stone surround. */
export function gardenDetail(m:Model,detail:boolean){
  gardenHedges(m)
  if(!detail)return
  for(const [row,v] of centres.entries()){
    const point=(k:number,l:number):Vec=>{
      const h=Math.sin(k*5.13+l*3+row*7.4),d=Math.cos(k*3.1+l*9.5+row)
      const r=[-.59,-.656,-.647,-.514,0,.514,.647,.656,.59][l]
      const y=[.19,.316,.632,top+.014,top+.041,top+.014,.632,.316,.19][l]
      return p(u+r+.038*d,y+.026*h,v+(2*k/20-1)*(b-.086)+.026*d)
    }
    for(let k=0;k<20;k++)for(let l=0;l<8;l++){
      const tint=l===0||l===7?0x344825:colours[(k*3+l+row*2)%5]
      m.quad(point(k,l),point(k+1,l),point(k+1,l+1),point(k,l+1),tint,'foliage')
    }
    for(const k of [0,20]){
      for(let l=0;l<3;l++){
        const pts=[l,l+1,7-l,8-l].map(i=>point(k,i))
        if(k)pts.reverse()
        m.quad(pts[0],pts[1],pts[2],pts[3],colours[(l+row)%5],'foliage')
      }
      const mid=point(k,4)
      m.quad(point(k,k?5:3),point(k,4),point(k,k?3:5),[mid[0],.731,mid[2]],0x596927,'foliage')
    }
  }
  // A flush pale frame in the turf. Its use is unknown.
  m.box(p(60.57,.193,21.74),[1.08,.064,1.17],0xc9c3b7,bridgeYaw,'stone')
  m.box(p(60.57,.222,21.74),[.69,.033,.75],0x564d43,bridgeYaw,'metal')
}
