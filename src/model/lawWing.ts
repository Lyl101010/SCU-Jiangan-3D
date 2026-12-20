import {pairedBays,ventedTower} from './canalWall'
import type {Point} from '../core/types'
import {move,panes,span,type Plane} from './collegeWall'
import {lawSpec as spec} from './lawPlan'
import {lawRoofs} from './lawRoofs'

const mortar=0x929293, ash=0xe1e0d8, basalt=0x64646a, trim=0x757479, bevel=0xada598
const rib=0xb7ac9a, pillar=0x8b837d, gray=0x686667, sky=0x577382, blue=0x384e5f, dark=0x2e3741
const steel=0x89949a, panel=0x555554, shade=0x3c4144
const crimson=0x993c35
const {low,high,ledge,tower}=spec

// The gallery at the west corner wraps behind the name pier. The top
// floor and its balcony parapet step back from the deep soffit.
function glassCorner(f:Plane){
  const {box,detail}=f,h=spec.entrance
  const a=1.34,b=8.48
  panes(f,a,b,.29,h-1.17,.092,6,5,0x435e70,dark)
  box(1.34,4.05,0,17.84,.038,.421,basalt,'brick')
  box(8.31,9.48,0,h,-.07,.445,trim,'brick')
  box(-.829,9.49,h-1.13,h,-1.16,.454,trim,'brick')
  box(9.48,11.63,0,low.height-.32,.013,.097,dark,'darkGlass')
  for(let i=1;i<=4;i++){
    const y=4.81+(i-1)*3.96
    box(1.32,8.33,y-.43,y+.34,-.12,.459,mortar,'brick')
    box(9.46,11.67,y-.47,y+.37,.03,.47,trim,'brick')
    if(!detail)continue
    box(1.32,8.34,y+.241,y+.366,.331,.624,bevel,'plaster')
    box(9.41,11.68,y+.278,y+.422,.38,.613,bevel,'plaster')
    for(const u of [7.21,10.64]){
      const left=u>8?9.47:4.04,right=u>8?11.65:8.32
      const z=u>8?.077:.092
      box(left,right,y+2.17,y+2.25,z-.05,z+.13,dark,'metal')
      box((left+right)*.5-.047,(left+right)*.5+.047,y+.28,y+3.54,z,z+.195,steel,'metal')
    }
    if(i===4){
      box(a,b,y+1.06,y+1.14,.46,.54,steel,'metal')
      for(let j=0;j<23;j++){
        const x=a+.054+(b-a-.11)*j/22
        box(x-.024,x+.024,y+.34,y+1.09,.47,.513,shade,'metal')
      }
    }
  }
  for(const y of [4.91,8.75,12.82,16.67]){
    box(1.33,4.08,y-.19,y+.16,.42,.55,panel,'brick')
  }
}

const ironCap=0x66696c

// Between the two eaves the lower roof ends at a blank return. Beyond
// it, two pairs of slim slots run up the high stair wall.
function joint(f:Plane){
  const {box,detail}=f,l=low.last+.4,r=high.first-.41,x=high.left+spec.setback
  box(l,x,.02,low.height-.45,-.02,.26,0x494853,'brick')
  box(l,x,.01,4.59,.15,.42,ash,'ashlar')
  box(x,r,.03,high.height-.422,-.16,.354,trim,'brick')
  box(x,r,.01,4.87,.314,.53,ash,'ashlar')
  for(let j=0;j<7;j++){
    const a=j>0?5.77+(j-1)*3.82:1.86
    for(const u of [x+.59,x+1.26,r-1.6,r-.935]){
      box(u-.165,u+.165,a,a+1.925,.294,j?.401:.554,dark,'darkGlass')
      if(detail)box(u-.198,u+.198,a-.07,a+.04,.333,j?.544:.598,mortar,'plaster')
    }
  }
  if(detail){
    for(const u of [l+.46,r-.1]){
      box(u-.071,u+.071,.33,u<70?low.height-.43:high.height-.46,.287,.477,steel,'metal')
    }
    for(let j=0;j<3;j++){
      const a=5.79+3.71*j
      for(const v of [l+1.99,l+2.69])box(v-.2,v+.2,a,a+1.95,.23,.329,dark,'darkGlass')
    }
  }
}

// No direct close-up of the court-side glazing. Follow the stepped
// skyline and the same number of storeys with a simpler, muted infill.
function returnWall(f:Plane,w:number,h:number,n:number,levels:number,side=false){
  const {box,detail}=f,base=4.93,step=(h-base)/(levels-1),bay=w/n
  box(.023,w-.02,.21,h-.24,-.046,.11,0x3f5969,'glass')
  box(0,w,0,1.05,-.04,.429,ash,'ashlar')
  for(let i=0;i<levels;i++){
    const y=base+i*step
    box(.012,w-.013,y-.733,y+(i===levels-1?-.09:.481),.07,.523,i?gray:ash,i?'brick':'ashlar')
  }
  for(let i=0;i<=n;i++){
    const x=i*bay,l=Math.max(0,x-.43),r=Math.min(w,x+.43)
    box(l,r,0,base,.03,.455,ash,'ashlar')
    box(l,r,base,h-.15,.027,.576,i%2?basalt:trim,'brick')
    if(i===n)continue
    const cx=x+bay/2
    box(cx-.49,cx+.49,.97,h-step-.45,.049,.377,pillar,'brick')
    box(cx-.148,cx+.148,h-step-.11,h-.4,.08,.518,rib,'plaster')
    box(x+.414,x+bay-.413,h-1.41,h-.74,.15,.31,crimson,'metal')
    if(!detail)continue
    for(let j=0;j<levels;j++){
      const y=base+step*j,t=j?y-step+.462:.996
      for(const d of [-1,1]){
        const p=cx+d*bay*.24
        if((i*5+d*2+j*3+(side?7:0))%11<3)
          box(p-.86,p+.86,t,y-.74,.097,.138,sky,'lit')
        box(p-.039,p+.039,t,y-.699,.094,.202,steel,'metal')
      }
      box(x+.31,x+bay-.31,y-1.487,y-1.413,.074,.225,dark,'metal')
      box(x+.39,x+bay-.39,t-.07,t+.014,.193,.471,bevel,'metal')
    }
  }
}

export function lawWing(e:Plane&{w:number},r:Point[]){
  const {m,detail,box}=e
  const x=high.left+spec.setback,base=low.height-.17
  const highRing=[e.q(x,0),r[7],r[8],e.q(x,-21.824)]
  m.prism([highRing],base,high.height-base-.169,basalt,'brick')
  m.prism([highRing],high.height-.169,.169,ironCap,'roof')
  glassCorner(e)
  pairedBays(e,low,{rows:3})
  joint(e)
  pairedBays(e,high,{rows:4,ledge:ledge.height})
  panes(e,high.last+.37,tower.left,.34,high.height-.49,.147,4,13,blue,dark)
  box(high.last+.39,tower.left,.02,.94,.01,.414,trim,'ashlar')
  ventedTower(e,e.w,high.height,tower)
  const court=span(m,detail,r[8],r[9]),cut=e.w-x-.09
  returnWall(court,cut-.012,high.height,7,7)
  returnWall(move(court,cut,0),court.w-cut,low.height,6,5)
  const end=span(m,detail,r[7],r[8])
  returnWall(move(end,tower.depth,0),end.w-tower.depth,high.height,2,7,true)
  end.box(0,tower.depth,0,tower.height-.04,-.08,.24,trim,'brick')
  for(let j=0;j<7;j++)for(const u of [1.93,3.2,4.47]){
    const y=1.89+j*3.91
    end.box(u-.306,u+.306,y,y+2.048,.205,.317,blue,'darkGlass')
    if(detail)end.box(u-.348,u+.348,y-.077,y+.039,.205,.518,mortar,'metal')
  }
  const west=move(e,x,0,-Math.PI/2)
  panes(west,-16.91,-5.89,low.height+.698,high.height-.72,.069,9,2,blue,dark)
  west.box(-17.07,-5.68,24.628,25.66,-.094,.177,trim,'brick')
  lawRoofs(e)
}
