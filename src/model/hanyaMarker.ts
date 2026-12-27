import type { Polygon } from '../core/types'
import { model } from '../../data/hanya-tower.json'
import type { Model, Surface } from './api'

// The marker has its own height. The occupied north wing remains at
// four floors. See docs/HANYA.md for the west and east sight lines.
const {x, z, span, depth, height}=model
const west=x-span/2, east=x+span/2, north=z-depth/2, south=z+depth/2
const roof=height-.14, sill=29.16, lintel=33.14
const tile=0xe4ded4, rim=0xeeeae0, coping=0xaca99f, stair=0xc6c6bd
const dark=0x4c5c62, reveal=0x778486, frame=0x839294
const levels=[8.06,12,15.95]
const turn=[-579.55,-577.51,101.85,114.98] as const
const cross=[turn[1],west+.06,south-2.36,south-.32] as const
const rectangle=(a:number,b:number,c:number,d:number):Polygon=>
  [[[a,c],[b,c],[b,d],[a,d]]]
export const markerBase=()=>rectangle(west,east,north,south)

export function markerVolumes(add:(p:Polygon,bottom:number,top:number)=>void){
  add(markerBase(),0,height)
  for(const y of levels){
    add(rectangle(...turn),y-.34,y+1)
    add(rectangle(...cross),y-.34,y+1)
  }
  add(rectangle(-579.8,-574.18,114.8,119.84),12.85,19.12)
}

export function hanyaMarker(m:Model,detail:boolean){
  const block=(a:number,b:number,c:number,d:number,y:number,t:number,
               color:number,surface:Surface='mosaic')=>
    m.box([(a+b)/2,(y+t)/2,(c+d)/2],[b-a,t-y,d-c],color,0,surface)
  // An uninterrupted blade to the west. The two returns have a clear
  // high opening. The east face exposes the repeated diagonal runs.
  block(west,west+.44,north,south,.1,roof,tile)
  const left=x-1.56,right=x+1.61
  for(const edge of [north,south-.43]){
    block(west+.44,east,edge,edge+.43,.1,sill,tile)
    block(west+.44,left,edge,edge+.43,sill,lintel,tile)
    block(right,east,edge,edge+.43,sill,lintel,tile)
    block(west+.44,east,edge,edge+.43,lintel,roof,tile)
    if(detail){
      block(left-.05,right+.05,edge-.044,edge+.474,sill-.13,sill+.026,coping,'metal')
      for(const a of [left,right-.058])
        block(a,a+.058,edge+.18,edge+.245,sill,lintel,dark,'metal')
      block(left,right,edge+.18,edge+.245,lintel-.78,lintel-.713,frame,'metal')
    }
  }
  // A narrow vertical strip between the tower and the lower wing.
  block(east-2.39,east-1.94,south+.008,south+.052,.18,20.36,dark,'metal')
  if(detail)for(const level of levels)
    block(east-2.41,east-1.92,south+.049,south+.092,level-.24,level+.04,rim)
  block(east-.46,east,north+.43,north+1,.1,30.26,rim)
  block(east-.46,east,south-1,south-.43,.1,30.26,rim)
  block(east-.46,east,north+.43,south-.43,.1,1.27,tile)
  block(east-.46,east,north+.43,south-.43,30.26,roof,tile)
  block(west,east,north,south,roof,height,coping,'metal')
  // Inner stair wall below the high slot. Do not run it through the
  // top opening. The landing rhythm is inferred, not a floor count.
  block(east-4.52,east-4.29,north+.43,south-.43,.12,sill-.16,0x859294)
  const pitch=3.94,start=.18
  const a=north+1.46,b=south-1.46
  const landing=(low:number,atNorth:boolean)=>{
    const c=atNorth?north+.43:b-.06,d=atNorth?a+.06:south-.43
    block(east-4.29,east-.48,c,d,low-.176,low,stair)
    if(detail)block(east-.51,east-.43,c,d,low-.18,low-.031,reveal,'metal')
  }
  landing(start,false)
  for(let i=0;i<15;i++){
    const out=i%2===0,from=out?b:a,to=out?a:b
    const u=east-(out?1.415:3.325)
    const low=start+i*pitch*.5,upper=low+pitch*.5
    landing(upper,out)
    if(!out&&!detail)continue
    m.beam([u,low-.07,from],[u,upper-.07,to],1.8,.192,out?stair:reveal,'mosaic')
    if(detail)for(let j=0;j<12;j++){
      const t0=from+(to-from)*j/12,t1=from+(to-from)*(j+1)/12
      const y=low+(upper-low)*(j+1)/12
      block(u-.89,u+.89,Math.min(t0,t1),Math.max(t0,t1),y-.191,y,stair,'stone')
    }
    if(out||detail){
      const edge=u+(out?.877:-.877)
      m.beam([edge,low+.08,from],[edge,upper+.08,to],.084,.36,rim,'mosaic')
      m.beam([edge,low+1.056,from],[edge,upper+1.056,to],.072,.072,dark)
      if(detail){
        m.beam([edge,low+.51,from],[edge,upper+.51,to],.036,.036,frame)
        for(let j=0;j<=12;j++){
          const t=from+(to-from)*j/12,y=low+(upper-low)*j/12
          block(edge-.021,edge+.021,t-.022,t+.022,y+.20,y+1.057,frame,'metal')
        }
      }
    }
  }

  // The three galleries remain anchored between the north and studio
  // blocks. Leave a passage below. Their returns towards the
  // marker are estimates from the oblique west view.
  const rail=(x0:number,z0:number,x1:number,z1:number,y:number)=>{
    m.beam([x0,y+.96,z0],[x1,y+.96,z1],.082,.07,frame)
    const count=detail?Math.ceil(Math.hypot(x1-x0,z1-z0)/.92):1
    if(detail)m.beam([x0,y+.48,z0],[x1,y+.48,z1],.041,.04,dark)
    for(let i=0;i<=count;i++){
      const x=x0+(x1-x0)*i/count,z=z0+(z1-z0)*i/count
      block(x-.033,x+.033,z-.033,z+.033,y,y+.97,frame,'metal')
    }
  }
  for(const y of levels){
    block(...turn,y-.34,y,0x7b898e,'metal')
    block(...cross,y-.34,y,0x6c7b80,'metal')
    rail(turn[0]+.06,turn[2],turn[0]+.06,turn[3],y)
    rail(turn[1]-.06,turn[2],turn[1]-.06,cross[2]+.06,y)
    rail(turn[1]-.06,cross[3]-.06,turn[1]-.06,turn[3],y)
    for(const q of [cross[2]+.06,cross[3]-.06])rail(turn[1]-.06,q,west,q,y)
    block(west-.056,west-.002,cross[2]+.27,cross[3]-.27,y,y+2.28,dark,'metal')
    if(detail){
      block(west-.081,west-.054,cross[2]+.36,cross[3]-.36,y+.6,y+2.19,0x455463,'glass')
      block(west-.095,west-.08,south-1.37,south-1.31,y+.57,y+2.2,frame,'metal')
    }
  }
  // Frame visible above the broad stair in the college's fourth image.
  // The top landing no longer ends against an unrelated low slab.
  const u=-579.8,v=-574.18
  block(u,v,114.98,119.84,15.67,15.95,rim)
  for(const c of [114.84,119.45])for(const w of [u,v-.41])
    block(w,w+.41,c,c+.39,12.94,18.64,rim)
  block(u,v,114.84,119.84,18.64,19.12,rim)
  rail(u+.12,115.14,u+.12,119.56,15.95)
  rail(v-.13,115.14,v-.13,119.56,15.95)
}
