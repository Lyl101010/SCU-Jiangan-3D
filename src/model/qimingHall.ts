import {panel} from './auditoriumPlan'
import { lakeLevel } from '../core/elevation'
import type { Vec } from '../core/types'
import type { Site } from './teaching'

/** Position in the A block frame, from the lake and bridge views.
 * Keep the corners of the room on the mapped cantilever. */
const {a,b,top,deck,nose,lip,inset}=panel
const root=-1.65,bend=17.165,low=4.653
const glassZ=(y:number)=>nose+(y-deck)*(lip-nose)/(top-deck)
const bottom=(v:number)=>low+Math.min(1,(v-root)/(bend-root))*(deck-low)
const cols=[142.284,155.485],rows=[10.806,14.343]
const trim=0x37444a, paper=0xf5eee1, edge=0xd3ccc0

// Depth, elevation and two opening dimensions in metres. The last three
// are only clear on the far side. The narrow vertical lights are separate
// from the pairs of horizontal sashes above and below them.
const holes=[
  [20.23,12.27,1.044,.983],[19.04,9.69,1.99,.555],[15.32,12.28,1.71,.54],
  [14.805,9.06,.91,.72],[11.725,9.045,.395,1.68],[8.19,13.185,.795,.79],
  [7.82,9.575,1.725,.58],[5.245,8.24,2.07,.52],[4.43,12.265,.315,1.81],
  // At the junction the unconstrained last openings would run outside
  // the wall. Preserve a narrow reveal and keep the two end lights apart.
  [2.13,8.58,.8,.825],[1.44,12.205,1.857,.585],[-.038,9.06,1.64,.57],
  [-1.12,12.24,.75,.83],[-1.16,7.15,.147,1.69]
].map(([v,y,w,h])=>({v,y,w,h,l:v-w/2,r:v+w/2,lo:y-h/2,hi:y+h/2}))

/** Strip decomposition rather than a dark rectangle pasted on a wall.
 * Windows cut the surface. Each has four reveals and inset glass. */
function sideWall(s:Site,x:number,detail:boolean){
  const {quad,box}=s
  const direction=x===a?1:-1
  const face=(P:Vec,Q:Vec,R:Vec,S:Vec)=>{
    if(x===b)quad(P,Q,R,S,paper,'facingPanel')
    else quad(S,R,Q,P,paper,'facingPanel')
  }
  const edges=[root,...holes.flatMap(o=>[o.l,o.r]),bend,nose].sort((l,r)=>l-r)
  for(let i=1;i<edges.length;i++){
    const l=edges[i-1],r=edges[i],mid=(l+r)*.5
    const cut=holes.filter(h=>h.l<mid&&h.r>mid).sort((l,r)=>l.lo-r.lo)
    let first=bottom(l),last=bottom(r)
    const fill=(hi:number)=>{
      if(hi<=first||hi<=last)throw Error('Overlapping auditorium openings')
      // The last strip follows the slant of the glass at its leading edge.
      face([x,first,l],[x,hi,l],[x,hi,r===nose?lip:r],[x,last,r])
    }
    for(const h of cut){fill(h.lo);first=last=h.hi}
    fill(top)
  }
  for(const [i,h] of holes.entries()){
    const pane=x+direction*.225
    const U:Vec=[x,h.lo,h.l],V:Vec=[x,h.hi,h.l],W:Vec=[x,h.hi,h.r],Y:Vec=[x,h.lo,h.r]
    const u:Vec=[pane,h.lo,h.l],v:Vec=[pane,h.hi,h.l],w:Vec=[pane,h.hi,h.r],z:Vec=[pane,h.lo,h.r]
    quad(U,V,v,u,0xbdbbb6)
    quad(Y,W,w,z,0xd3cabe)
    quad(U,Y,z,u,0xb2afa7)
    quad(V,W,w,v,0x726f65)
    quad(u,v,w,z,i%5===2?0x73847c:0x465665,i%4===2?'lit':'darkGlass')
    if(!detail)continue
    const x1=x+direction*.188,x2=x+direction*.237
    const bar=(l:number,r:number,y1:number,y2:number)=>
      box(Math.min(x1,x2),Math.max(x1,x2),y1,y2,l,r,trim,'metal')
    if(h.w>1.2)bar(h.v-.031,h.v+.031,h.lo,h.hi)
    bar(h.l,h.r,h.lo,h.lo+.038)
    bar(h.l,h.r,h.hi-.038,h.hi)
    if(h.w>.616&&i%6===3){
      const rim=x-direction*.138
      const open:Vec=[rim,h.lo+.03,h.l]
      const end:Vec=[rim,h.lo+.03,h.r]
      quad(open,end,W,V,0x4a615f,'darkGlass')
      s.beam(open,end,.055,.05,trim)
    }
  }
}

/** The roof overhang and the folded lower edge wrap around both cheeks
 * of the hall. Cylinders continue below the water plane. */
export function qimingHall(s:Site,detail:boolean){
  const {m,box,p,quad,beam}=s
  for(const u of cols)for(const v of rows){
    const h=bottom(v), base=lakeLevel-.443
    m.cylinder(p(u,(h+base)*.5,v),.68,h-base,0xd1cdbf,'stone',.66,detail?28:12)
    if(detail){
      m.cylinder(p(u,lakeLevel+.147,v),.693,.113,0x7d796d,'metal',.69,24)
      m.cylinder(p(u,lakeLevel+.415,v),.682,.036,0x999486,'metal',.683,24)
      m.cylinder(p(u,h-.338,v),.742,.174,0xaba79d,'stone',.74,28)
    }
  }
  // A darker bearing surface and light folded nose beneath the panel.
  for(const [v0,v1] of [[root,bend],[bend,nose]]){
    const y0=bottom(v0),y1=bottom(v1)
    quad([a,y0-.12,v0],[b,y0-.12,v0],[b,y1-.12,v1],[a,y1-.12,v1],0xb3ad9c)
    for(const u of [a+.147,b-.147]){
      beam([u,y0-.054,v0],[u,y1-.054,v1],.295,.191,0xa39a8c,'stone')
      const x=u+(u<a+1?-.167:.167)
      beam([x,y0-.031,v0],[x,y1-.031,v1],.06,.096,0x59534e)
      beam([u,y0-.36,v0],[u,y1-.36,v1],.33,.135,edge,'stone')
    }
    for(const x of cols)
      beam([x,y0-.244,v0],[x,y1-.244,v1],1.48,.302,0xaba696,'stone')
    if(detail){
      for(let j=0;j<11;j++){
        const x=a+1.2+j*2.215
        beam([x,y0-.128,v0],[x,y1-.128,v1],.023,.032,0x757367)
      }
    }
  }
  for(const z of rows)box(a+.31,b-.31,bottom(z)-.407,bottom(z)-.032,z-.591,z+.591,0xbeb9a9)
  for(const x of [a,b])sideWall(s,x,detail)
  box(a+.009,b-.009,top-.14,top+.057,root-.03,lip-.001,0xbab4a9,'roof')
  box(a+.257,b-.257,top+.051,top+.134,root+.24,lip-.264,0x9b9e99,'roof')
  // One continuous tilted plane in a recessed perimeter frame. The roof
  // catches light above it and a separate drip edge shadows the sill.
  quad([a+.136,deck,nose-inset],[b-.136,deck,nose-inset],
    [b-.136,top,lip-inset],[a+.136,top,lip-inset],0x617b79,'glass')
  // Fold the stone strip from the front edge of each side wall
  // around to the glass. A closed box had a narrow rear face behind
  // the cladding which leaked through in subpixel strips at grazing angles.
  for(const edge of [a,b]){
    const direction=edge===a?1:-1
    const low=deck+.566,high=top-.69
    const strip=(x0:number,v0:number,x1:number,v1:number,color:number)=>{
      const end=(x:number,y:number,v:number):Vec=>[edge+direction*x,y,glassZ(y)+v]
      quad(end(x0,low,v0),end(x1,low,v1),end(x1,high,v1),end(x0,high,v0),color,'stone')
    }
    strip(0,0,0,.059,paper)
    strip(0,.059,.408,.059,paper)
    strip(.408,.059,.408,-inset,0xaca797)
  }
  box(a,b,deck-.174,deck+.578,nose-.466,nose+.023,edge,'facingPanel')
  box(a+.057,b-.057,deck-.384,deck-.192,nose-.842,nose-.014,0x968879,'stone')
  box(a+.116,b-.116,deck+.496,deck+.586,nose-.321,nose+.123,0xe7e2d6,'metal')
  box(a,b,top-.71,top+.018,lip-.544,lip+.017,paper,'facingPanel')
  box(a+.245,b-.245,top-.816,top-.681,lip-.376,lip-.086,0x9b9c91,'metal')
  const spacing=(b-a-.802)/10
  for(let i=0;i<=10;i++){
    if(!detail&&i%2)continue
    const x=a+.401+i*spacing
    const wide=i===3||i===7
    const w=wide?.195:.086
    beam([x,deck+.56,glassZ(deck+.56)-.175],[x,top-.64,glassZ(top-.64)-.175],w,.152,trim)
    if(detail&&i<10){
      const j=x+spacing*.5
      beam([j,top-2.924,glassZ(top-2.924)-.19],[j,top-.675,glassZ(top-.675)-.19],.069,.102,trim)
    }
  }
  for(const y of [deck+1.003,deck+2.38,top-2.957,top-1.967,top-.89]){
    if(!detail&&y<top-4)continue
    beam([a+.27,y,glassZ(y)-.183],[b-.27,y,glassZ(y)-.183],.134,.089,trim)
  }
}
