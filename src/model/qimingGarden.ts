import { bridgeFrame,bridgeYaw } from './axialPlan'
import type { Polygon } from '../core/types'
import {cutHedge} from './cutHedge'
import type { Model } from './api'
import plan from '../../data/qiming-garden.json'

const {u,centres,width,length,top}=plan.hedge
const {p,q}=bridgeFrame
const a=width/2,b=length/2
const colours=[0x65873b,0x688434,0x67893b]

export function hedgeBarriers():Polygon[]{
  return centres.map(v=>[[q(u-a,v-b),q(u+a,v-b),q(u+a,v+b),q(u-a,v+b)]])
}

/** The three short hedges on the light paving, pointing along the end
 * wall of Qiming A. Also used as the low-sun projection silhouette. */
export function gardenHedges(m:Pick<Model,'box'>,filled=true){
  for(const v of centres){
    m.box(p(u,.117,v),[width,.16,length],0x928377,bridgeYaw,'stone')
    m.box(p(u,.173,v),[width-.18,.086,length-.18],0x594633,bridgeYaw,'stone')
    if(filled)m.box(p(u,(.19+top)/2,v),[width-.23,top-.19,length-.24],0x4c6528,bridgeYaw,'foliage')
  }
}

/** Replace the distant blocks with rounded, closed ends at eye level. */
export function gardenDetail(m:Pick<Model,'box'|'quad'>,detail:boolean){
  gardenHedges(m,!detail)
  if(!detail)return
  for(const [i,v] of centres.entries())
    cutHedge(m,u,v,width-.16,length-.22,top,colours[i],48769+i*577,'bed')
  // A flush pale frame in the turf. Its use is unknown.
  const [x,z]=plan.inset
  m.box(p(x,.193,z),[1.08,.064,1.17],0xc9c3b7,bridgeYaw,'stone')
  m.box(p(x,.222,z),[.69,.033,.75],0x564d43,bridgeYaw,'metal')
}
