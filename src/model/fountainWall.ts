import type {Point,Ring} from '../core/types'
import {at,type Pass,type Site} from './placeFrame'
import { poolLevel } from '../core/elevation'
import { southLevel } from './southGatePlan'

const cap=1.786,signX=.632,signY=1.039
const panelTints=[0x92533b,0x945740,0xa56648,0x9a5b40,0x985739,0x8a4d36,0x995c45]
/** Across the front from east to west. The outer face of the middle
 * stone course is at v = 0. The pool lies behind it at negative v. */
function fountainWall({m,detail}:Pass,f:Site,width:number){
  const {p,barrier,volume}=f
  const box:Site['box']=(u,y,v,w,h,d,c,s='cutStone')=>f.box(u,y,v,w,h,d,c,s)
  barrier(0,0,width+.068,.88,cap)
  // The projection over water is outside the pedestrian area. Keep a
  // low-flying observer clear of both faces of the coping.
  volume(0,-.574,width+.16,.516,poolLevel,cap)
  if(!m)return
  const bottom=poolLevel-.08
  // Bond courses, granite foot, thin shadow lines below each overhang.
  box(0,(bottom+.583)/2,-.332,width,.583-bottom,.708,detail?0x64605b:0x8a8177)
  box(0,.722,-.35,width+.064,.279,detail?.801:.831,detail?0x714637:0x985339)
  box(0,1.169,-.363,width-.066,.629,.678,detail?0x674939:0x97583f)
  box(0,1.53,-.356,width+.06,.134,.792,0x824830)
  box(0,1.644,-.355,width+.129,.122,detail?.844:.88,detail?0x79513c:0xa76b4e)
  box(0,1.741,-.357,width+.152,detail?.082:.09,detail?.864:.906,detail?0x875643:0xcb9472)
  box(signX,signY,.097,.904,.624,.05,0x185290,'metal')
  if(!detail)return

  box(0,.113,-.346,width+.018,.093,.764,0x494441)
  box(0,.571,-.353,width+.056,.058,.804,0x50362d)
  box(0,.852,-.351,width+.062,.048,.848,0xb57a5c)
  box(0,1.464,-.358,width+.018,.054,.761,0x573526)
  box(0,1.58,-.357,width+.115,.032,.86,0x60382b)
  // Both end stones are cut to length. The offset and pitch come from
  // nine joints visible on either side of the blue panel.
  const edges=[-width/2+.018,...Array.from({length:50},(_,i)=>(i-25)*.643+.204),width/2-.018]
  for(let i=1;i<edges.length;i++){
    const x=(edges[i-1]+edges[i])/2,span=edges[i]-edges[i-1]
    const color=panelTints[(i*17+Math.floor(i/3))%panelTints.length]
    box(x,1.159,-.362,span-.014,.57,.724,color)
    if(i%2===0||i===edges.length-1){
      const left=edges[i===edges.length-1?i-1:i-2],right=edges[i]
      const tone=[0x958a7c,0x877e75,0x8c837e,0x91877e][(i>>1)%4]
      box((left+right)/2,.34,-.334,right-left-.014,.438,.744,tone)
    }
    const extension=i===1?-.096:i===edges.length-1?.096:0
    const top=span+Math.abs(extension)-.009
    box(x+extension*.255,.71,-.35,span+Math.abs(extension)*.51-.012,.244,.831,i%3?0x97593f:0x8b5038)
    box(x+extension/2,1.649,-.355,top,.115,.88,i%3?0xa5664c:0xac7253)
    box(x+extension/2,1.744,-.357,top,.084,.906,i%4?0xc8916e:0xc08a6b)
  }
  // Applied enamel panel. Wording is illustrative, see docs/FOUNTAIN.md.
  box(signX,signY,.078,.932,.65,.017,0x333c48,'metal')
  for(const s of [-1,1]){
    box(signX+s*.43,signY,.124,.009,.582,.005,0xcbe1ec,'metal')
    box(signX,signY+s*.287,.124,.866,.009,.005,0xcbe1ec,'metal')
    for(const t of [-1,1])box(signX+s*.406,signY+t*.264,.128,.018,.016,.011,0x8c999c,'metal')
  }
  m.sign('池内湿滑\n请勿入内',p(signX,signY,.133),.758,.485,f.yaw,0xe7f1f5,'sans-serif')
  plazaBands(f,width)
}

function plazaBands({box}:Site,width:number){
  // Inlaid courses and two flush pale inserts on the pedestrian side.
  // These have no raised collision hull, the continuous slab is walkable.
  const span=width+4.388
  box(0,southLevel+.002,5.76,span,.014,.291,0xb7816c)
  box(0,southLevel+.001,11.68,span,.014,.066,0x514843,'metal')
  for(const sign of [-1,1]){
    box(0,southLevel+.004,11.68+sign*.051,span,.017,.027,0xa19381,'metal')
    const x=3.602*sign-.084
    box(x,southLevel+.002,11.486,2.09,.014,.284,0x908c80,'metal')
    box(x,southLevel+.009,11.486,1.934,.014,.205,0x738481,'metal')
    box(x,southLevel+.016,11.486,1.868,.011,.146,0xabc5bc,'metal')
  }
}

/** Each pair of adjacent copings shares the same mitre. Normalised
 * sums would narrow the slabs at the corner; the dot product keeps the
 * offset perpendicular to each mapped edge. The three rings face out. */
export function poolEdges(pass:Pass,ring:Ring,main:boolean){
  const {detail,m}=pass,count=ring.length
  const edges=ring.map(([x,z],i)=>{
    const [e,n]=ring[(i+1)%count]
    const width=Math.hypot(x-e,z-n)
    return {x,z,e,n,width,dx:(z-n)/width,dz:(e-x)/width}
  })
  const corner=edges.map(({dx,dz},i)=>{
    const prev=edges[(i+count-1)%count]
    const k=1+dx*prev.dx+dz*prev.dz
    return [(dx+prev.dx)/k,(dz+prev.dz)/k]
  })
  const north=main?Math.min(...edges.map(a=>a.z+a.n)):0
  for(const [i,{x,z,e,n,width:w,dx,dz}] of edges.entries()){
    const yaw=Math.atan2(dx,dz)
    if(main&&z+n===north){
      fountainWall(pass,at(pass,[(x+e)/2,(z+n)/2],yaw),w)
      continue
    }
    const depth=main?.88:.612,cap=main?.4365:.3735
    const thick=main?.955:.665,bed=cap-.103
    const j=(i+1)%count
    at(pass,[x,z],yaw).barrier(w/2,0,w+.068,depth,cap)
    if(!m)continue
    const point=(t:number,d:number):Point=>{
      const a=x+corner[i][0]*d,b=z+corner[i][1]*d
      return [a+t*(e+corner[j][0]*d-a),b+t*(n+corner[j][1]*d-b)]
    }
    const layer=(d:number,lo:number,hi:number,c:number,first=0,last=1)=>{
      const r=d*.5
      m.prism([[point(first,r),point(last,r),point(last,-r),point(first,-r)]],lo,hi-lo,c,'cutStone')
    }
    const face=main?0x9d624d:0xb5aa9a
    const top=main?0xbf8062:0xb4785d
    layer(depth,poolLevel-.08,bed,face)
    if(!detail){
      layer(thick,bed,cap,top)
      continue
    }
    layer(depth+.012,bed-.044,bed,0x644235)
    layer(thick-.033,bed,cap-.013,0x805f4b)
    const pieces=Math.max(1,Math.round(w/(main?1.31:1.52)))
    const gap=.006/w
    for(let k=0;k<pieces;k++){
      const tint=top+[0,-0x070404,0x070307,-0x010202,0x040405][(k+2*i)%5]
      layer(thick,bed+.003,cap,tint,k/pieces+gap,(k+1)/pieces-gap)
    }
  }
}
