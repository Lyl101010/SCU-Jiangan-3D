import type { Campus,Point,Polygon } from '../core/types'
import {inside} from '../core/polygon'
import {poolIds} from '../core/elevation'
import { frame } from './api'

// Measurements and uncertainties in docs/CANAL.md. This module is also
// used by the standalone 2D map. No scene or mesh dependencies here.
export const canalYaw=Math.atan(.7675)
export const canalAxis=frame([54.72,41.74],canalYaw)
export const deckTop=.07,seatPitch=1.42,seatZ=-1.531
export const edge=-1.783,opposite=2.997,run=.38,rise=.16
export const blocks=Array.from({length:13},(_,i)=>-.134+(i-6)*seatPitch)

function along(a:Point,b:Point){
  const gradient=(b[1]-a[1])/(b[0]-a[0])
  const at=(u:number)=>a[1]+(u-a[0])*gradient
  return {at,gradient}
}

function pool(data:Campus,id:string,east:boolean) {
  const water=data.areas.find(a=>a.id===id)!.plan
  const ring=water[0].map(canalAxis.local)
  // Use all four mapped edges, including the oblique end at the driveway.
  const [a,b,c,d]=ring.slice().sort((a,b)=>a[1]-b[1])
  const [nw,ne]=a[0]<b[0]?[a,b]:[b,a]
  const [sw,se]=c[0]<d[0]?[c,d]:[d,c]
  const vToU=([u,v]:Point):Point=>[v,u]
  const start=along(vToU(nw),vToU(sw)),end=along(vToU(ne),vToU(se))
  const sign=east?1:-1
  const yaw=canalYaw+(east?38:142)*Math.PI/180
  const origin=east?canalAxis.q(431.7,1.12):canalAxis.q(76.43,1.20)
  const view=frame(origin,yaw)
  const point=(x:number,z:number)=>view.q(x,z*sign)
  const local=(p:Point):Point=>{
    const [x,z]=view.local(p)
    return [x,z*sign]
  }
  const sides=[-1,1].map(side=>{
    const line=side<0?along(nw,ne):along(sw,se)
    // Positive depth is measured into the water. Solve for the limits
    // in U at each depth, including where the two edges of the deck meet it.
    const v=(u:number,depth=0)=>line.at(u)-side*depth
    const bound=(limit:typeof start,depth:number)=>limit.at(v(0,depth))/(1-limit.gradient*line.gradient)
    const meet=(z:number,depth:number)=>{
      const offset=(u:number)=>local(canalAxis.q(u,v(u,depth)))[1]
      return (z-offset(0))*100/(offset(100)-offset(0))
    }
    const limits=(depth:number)=>[bound(start,depth),meet(east?edge:opposite,depth),
      meet(east?opposite:edge,depth),bound(end,depth)]
    const shore=(u:number,depth=0)=>canalAxis.q(u,v(u,depth))
    return {side,v,limits,shore}
  })
  const [l,r]=sides.map(s=>s.limits(0).slice(1,3).map(u=>s.shore(u)))
  const plan:Polygon=[[l[0],l[1],r[1],r[0]]]
  const weirs=east?[323,402,502]:[54,123]
  return {east,sign,id,start,end,origin,yaw,sides,plan,water,local,point,weirs}
}

const plans=new WeakMap<Campus,ReturnType<typeof pool>[]>()
export function canalSite(data:Campus){
  let pools=plans.get(data)
  if(!pools){
    pools=poolIds.map((id,i)=>pool(data,id,i===1))
    plans.set(data,pools)
  }
  return pools
}

/** The two crosswalks sit on top of the OSM water polygons. The road
 * bridge has its own entry and a tapered sidewalk outside the main deck. */
export function canalHit(data:Campus,p:Point){
  const [u,v]=canalAxis.local(p)
  if(u< -4||u>605||Math.abs(v)>45)return
  for(const pool of canalSite(data)){
    if(inside(p,pool.plan))return pool.east?'culture-walk':'culture-west'
    if(inside(p,pool.water))return 'w604526845'
  }
  if(u>198&&u<289&&data.areas.some(a=>
    (a.deck?.way==='w681334498'||a.id==='canal-shoulder')&&inside(p,a.plan)))return 'corridor-bridge'
}

/** Called for points within the water safety margin, after testing solid
 * obstructions. Bank and deck agree without a raised sill. Block the
 * exposed deck and stair edges before the visitor steps off a drop. */
export function canalLevel(p:Point,pools:ReturnType<typeof canalSite>){
  const [u,v]=canalAxis.local(p)
  if(u< -1||u>579||Math.abs(v)>8)return
  const pool=pools[u>240?1:0]
  if(u<pool.start.at(v)||u>pool.end.at(v))return
  const side=pool.sides[v<0?0:1]
  const depth=side.side*(side.v(u)-v)
  if(depth<=0)return deckTop
  const z=pool.local(p)[1]
  const clearance=Math.min(z-edge,opposite-z)
  if(clearance>=0)return clearance<.24&&depth>run?null:deckTop
  if(depth>2*run-.16||depth>run&&clearance>-.19)return null
  return deckTop-(depth>run?2:1)*rise
}
