import {bridgeFrame} from './axialPlan'
import layout from '../../data/forecourt.json'
import type {Point} from '../core/types'
import type {frame, Model} from './api'

type Basis=ReturnType<typeof frame>
const {u,width,gap,stations,centralLimit,lampU,lampV,top,trees}=layout
const radius=width/2,cut=gap/Math.SQRT2
// Finish after the last tree ring, before the Qiming lake facade.
export const treeStrip=[15.38,18.87,-63.11,trees[trees.length-1][1]+1.58]
const bands=[14.18,14.65,15.12]
export const courseHeight=.099

// Match the rounded, decimetre-precision roots in canopy.json. Other
// plantings beside the library must keep their own distance rules.
const rootKey=(x:number,z:number)=>Math.round(x*10)*32768+Math.round(z*10)
const rootKeys=new Set(trees.map(([x,z])=>rootKey(...bridgeFrame.q(x,z))))
export const bridgeTree=(x:number,z:number)=>x< -90&&x> -130&&z>110&&z<222&&rootKeys.has(rootKey(x,z))
// Negative clip spheres for walking overlap here. Keep the avenue's
// small radius and extend only the eight trees on the plaza.
export const walkRange={avenue:[17,23],square:[19,35]}

/** Each planter's right angle is (a,b) in bridge coordinates. Local x
 * and z increase inward from that corner. Offsetting an edge moves the
 * oblique face by the same perpendicular distance as the straight ones. */
export type Plot={
  a:number;b:number;dx:number;dz:number;leg:number;lake:boolean;
  i:number;v:number;turn:number;topY:number
}
export const plots=stations.flatMap((v,i):Plot[]=>{
  const turn=i<4?-1:1
  // Trim just the side nearest the mapped pedestrian centreline.
  const end=i===4?centralLimit-v:-radius
  return [
    {a:u-radius,b:v+turn*radius,dx:1,dz:-turn,leg:width-cut,lake:true,i,v,turn,topY:.943},
    {a:u+radius,b:v+turn*end,dx:-1,dz:turn,leg:radius-end-cut,lake:false,i,v,turn,topY:.754}
  ]
})
export const gardenLamps=plots.filter(p=>!p.lake).map(({v,turn})=>[u+lampU,v-turn*lampV] as Point)
export const lampLevel=top-.078
export function corners(bed:Plot,inset=0):Point[]{
  const end=bed.leg-inset*(1+Math.SQRT2)
  return [[inset,inset],[inset,end],[end,inset]].map(([x,z])=>[bed.a+x*bed.dx,bed.b+z*bed.dz])
}
export function gardenBlocked(x:number,z:number){
  if(x<u-radius-.32||x>u+radius+.32||z< -63||z>35)return false
  for(const bed of plots){
    const a=(x-bed.a)*bed.dx,b=(z-bed.b)*bed.dz
    const limit=bed.leg
    if(a<-.31||b<-.31||a>limit+.31||b>limit+.31||a+b>limit+.31*Math.SQRT2)continue
    // Offsetting three half-planes alone makes long spurs at sharp
    // corners. Use the actual closest point of the closed triangle.
    if(a<0||b<0){
      const da=Math.max(-a,a-limit,0),db=Math.max(-b,b-limit,0)
      if(da*da+db*db<=.31**2)return true
    }else if(Math.abs(a-b)<=limit)return true
    else if((Math.max(a,b)-limit)**2+Math.min(a,b)**2<=.31**2)return true
  }
  return false
}

/** Rendered elevation of the flush tree grates and dark stone strip.
 * Trunk and wall collisions have priority over this small correction. */
export function gardenLevel(x:number,z:number){
  if(x<14||x>treeStrip[1]||z<treeStrip[2]||z>treeStrip[3])return 0
  if(x<treeStrip[0])return bands.some(a=>Math.abs(x-a)<.07)?.089:0
  for(const [treeU,v] of trees){
    const r=(treeU-x)**2+(v-z)**2
    if(r<1.058**2)return r<.914**2?.139:.156
  }
  return courseHeight
}

function column(m:Pick<Model,'cylinder'>,f:Basis,x:number,z:number,detail:boolean){
  const pole=(lo:number,hi:number,r:number,s:number,c:number,light=false)=>
    m.cylinder(f.p(x,(lo+hi)*.5,z),r,hi-lo,c,light?'lit':'metal',s,detail?10:6)
  if(detail){
    pole(.474,.691,.261,.26,0x666357)
    pole(.688,.724,.274,.274,0x9d9683)
    pole(.718,.904,.222,.184,0x767573)
    pole(.895,1.093,.188,.143,0x97938a)
    pole(1.07,top-.431,.146,.103,0xb8babc)
    pole(1.12,1.168,.154,.154,0x535455)
    pole(top-.561,top-.502,.138,.142,0x595754)
    pole(top-.466,top-.393,.156,.152,0x464544)
  }else pole(.48,top-.411,.176,.107,0xa6a6a1)
  pole(top-.435,top-.154,.126,.323,0x53504d)
  pole(top-.16,top-.135,.331,.325,0x89847f)
  pole(top-.14,top-.017,.323,.231,0xfff2d6,true)
  pole(top-.018,top,.231,.156,0xf3e0cb)
}

export function gardenStructure(m:Pick<Model,'box'|'prism'|'cylinder'>,f:Basis,yaw:number,detail:boolean){
  const {p,q}=f
  // The paired white lines in the plaza end at u=18.9. Under the trees
  // the stone is darker, with long narrow courses towards the beds.
  const [l,r,start,end]=treeStrip,mid=(start+end)*.5
  m.box(p((l+r)*.5,.066,mid),[r-l,2*(courseHeight-.066),end-start],0x837a70,yaw,'paving')
  for(const x of bands){
    m.box(p(x,.063,mid),[.14,.052,end-start],0x756653,yaw,'stone')
  }
  for(const [treeU,v] of trees){
    // The shared tree system places each trunk at the same x and z.
    const rings=detail?24:12
    const loop=(w:number)=>Array.from({length:rings},(_,i)=>{
      const angle=i*2*Math.PI/rings
      return q(treeU+w*Math.cos(angle),v+w*Math.sin(angle))
    })
    m.prism([loop(1.058),loop(.914)],.078,.078,0xc2ab8c,'stone')
    // A low green disc surrounds a smaller patch of soil. Use the
    // same local frame as the rim, including in the distant mesh.
    const soil=loop(.27)
    m.prism([loop(.914),soil],.139,0,0x88924e,'grass')
    m.prism([soil],.139,0,0x5f4936,'plaster')
  }
  for(const bed of plots){
    const tri=(inset:number)=>[corners(bed,inset).map(([x,z])=>q(x,z))]
    // The two plinths and coping slabs never span the diagonal walkway.
    m.prism(tri(.073),.024,.459,0x806651,'stone')
    if(detail){
      m.prism(tri(.056),.069,.105,0x685644,'stone')
      m.prism(tri(.057),.397,.044,0x5d4938,'stone')
    }
    m.prism(tri(0),.451,.109,0xb9a088,'stone')
    m.prism(tri(.242),.553,.035,0x534133,'plaster')
    m.prism(tri(.335),.575,bed.topY-.575,bed.lake?0x637821:0x48512f,'foliage')
  }
  for(const [x,z] of gardenLamps)column(m,f,x,z,detail)
}
