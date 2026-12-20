import type {Building,Point} from '../core/types'
import {move,panes,span,type Plane} from './collegeWall'
import {lawSpec as spec} from './lawPlan'
import {lawRoofs} from './lawRoofs'

const mortar=0x929293, ash=0xe1e0d8, basalt=0x64646a, trim=0x757479, bevel=0xada598
const rib=0xb7ac9a, pillar=0x8b837d, gray=0x686667, sky=0x577382, blue=0x384e5f, dark=0x2e3741
const steel=0x89949a, silver=0xbcbdb6, panel=0x555554, shade=0x3c4144
const crimson=0x993c35, shadow=0x4a2023, sill=0xd6d1c6, cream=0xede3ce
const {low,high,ledge,tower}=spec

/** Grille units sit on narrow shelves on the lower outside corner of a
 * window. The fan and parallel blades are local detail, never a texture. */
function compressor(f:Plane,x:number,y:number,z:number,key:number){
  const {box}=f
  const paint=[0xd9d1bd,0xd6d1c6,0xbcb9ae,0xe6e0d6][key%4]
  box(x-.535,x+.535,y-.09,y-.015,z-.29,z+.217,steel,'metal')
  box(x-.476,x+.476,y-.02,y+.646,z-.239,z+.16,paint,'plaster')
  const cx=x+(key%2?.121:-.12)
  box(cx-.284,cx+.284,y+.048,y+.589,z+.147,z+.18,0x777878,'metal')
  for(let j=0;j<5;j++){
    const h=y+.096+.104*j
    box(cx-.286,cx+.286,h-.017,h+.017,z+.176,z+.203,silver,'metal')
  }
  box(2*x-cx-.046+(cx<x?.193:-.193),2*x-cx+.046+(cx<x?.193:-.193),
    y+.438,y+.524,z+.156,z+.18,0x819ca2,'metal')
}

// A single reveal across the bay, with a narrow brick pier between the
// two openings. A white frame and a lipped sill sit in front of the glass.
function upperPair(f:Plane,x:number,half:number,y:number,ht:number,code:number){
  const {box,detail}=f
  const a=y+.65,b=y+ht-.63
  box(x-.84,x+.84,a-.06,b+.05,.08,.482,pillar,'brick')
  for(const d of [-1,1]){
    const i=code+(d>0?1:0),bright=i%17<5,k=i%13
    const inner=x+.973*d,outer=x+(half-1.15)*d
    const l=Math.min(inner,outer),r=Math.max(inner,outer),m=(l+r)/2
    const paint=bright?0x557484:k<3?0x32465a:k>8?0x466575:0x415865
    box(l-.047,r+.047,a,b,.086,.196,paint,bright?'lit':'glass')
    box(inner-.154,inner+.154,a-.092,b+.054,.14,.597,cream,'plaster')
    box(l-.097,r+.09,a-.112,a+.025,.124,.644,sill,'plaster')
    if(!detail)continue
    box(outer-.063,outer+.063,a,b,.103,.516,shade,'metal')
    box(l,r,b-.706,b-.62,.186,.289,dark,'metal')
    box(m-.041,m+.041,a,b,.172,.28,dark,'metal')
    box(l,r,b-.088,b+.029,.157,.38,shade,'metal')
    if(k===0||k===8){
      const x1=k===0?l:m
      box(x1,x1+(r-l)/2,b-.49,b-.1,.201,.23,0x83a1a2,'glass')
    }
    if(i%6!==1&&i%4!==0)compressor(f,outer-d*.583,a+.09,.52,i)
  }
  if(detail) {
    box(x-.052,x+.052,a,b,.453,.56,bevel,'plaster')
    for(const u of [x-.72,x+.72])box(u-.03,u+.03,a,b,.469,.523,trim,'metal')
  }
}

function screens(f:Plane,x:number,half:number,a:number,b:number,i:number){
  const {box,detail}=f
  box(x-half+.34,x+half-.34,a,b,-.04,.117,blue,'darkGlass')
  for(const d of [-1,1]){
    const c=x+d*half/2
    if(detail){
      const k=(i*11+d+13)%5
      box(c-1.42,c+1.42,a+.17,b-.89,.106,.157,k<2?sky:dark,k<2?'lit':'glass')
      for(const u of [c-1,c,c+1])box(u-.055,u+.055,a+.08,b-.73,.115,.25,dark,'metal')
      box(c-1.46,c+1.46,b-1.69,b-1.59,.142,.289,dark,'metal')
    }
  }
  // Dark recess and three blades under the upper white soffit.
  box(x-half+.31,x+half-.31,b-1.33,b-.18,.119,.328,shadow,'plaster')
  if(detail)for(let j=0;j<3;j++){
    const h=b-1.32+j*.386
    box(x-half+.39,x+half-.39,h,h+.151,.28,.73,j<2?crimson:0xa54d3c,'metal')
  }
  else box(x-half+.35,x+half-.35,b-1.32,b-.37,.35,.422,crimson,'plaster')
  box(x-.15,x+.15,a-.14,b,.057,.765,rib,'plaster')
}

function windows(f:Plane,p:typeof low,large:boolean){
  const {box,detail}=f
  const {first:l,last:r,height:h}=p
  const width=(r-l)/6,half=width/2,n=large?4:3,base=4.95,wall=large?20.56:16.44
  const ht=(wall-base)/n
  box(l,r,.19,base,.005,.133,0x465257,'darkGlass')
  box(l-.32,r+.32,0,.966,-.072,.543,0xc6c3bb,'ashlar')
  box(l-.32,r+.32,base-.73,base+.236,.03,.632,ash,'ashlar')
  box(l-.46,r+.46,base+.211,base+.386,.021,.747,sill,'plaster')
  box(l,r,base,h-.44,-.08,.077,shade,'brick')
  for(let j=0;j<=n;j++){
    const y=base+ht*j
    box(l+.047,r-.047,j?y-.65:y+.29,y+(j===n?.31:.656),.04,.583,pillar,'brick')
    if(detail)box(l+.025,r-.025,y+.23,y+.28,.527,.616,bevel,'plaster')
  }
  if(large){
    // The dark clerestory is lower than the second eave. Its narrow
    // glazing and condenser shelves are independent of the top red strip.
    box(l,r,wall+.238,ledge.height-.48,.013,.114,0x36434a,'darkGlass')
    box(l,r,wall+.282,wall+.38,.267,.51,mortar,'metal')
    box(l,r,ledge.height-.48,ledge.height+.21,-.04,.74,basalt,'brick')
  }
  for(let i=0;i<=6;i++){
    const u=l+width*i
    box(u-.53,u+.53,0,base+.17,.092,.684,ash,'ashlar')
    box(u-.415,u+.415,base+.181,h-.45,.024,.721,basalt,'brick')
    if(detail){
      box(u-.44,u+.44,base+.2,wall+.43,.696,.817,trim,'brick')
      box(u-.447,u+.447,wall-.073,wall+.081,.67,.894,bevel,'metal')
    }
    if(i===6)continue
    const x=u+half
    box(x-1.07,x+1.07,.915,base-.42,.021,.572,ash,'ashlar')
    for(const s of [-1,1]){
      box(x+s*(half-1.015)-.497,x+s*(half-1.015)+.497,.864,base-.43,.096,.581,ash,'ashlar')
      if(detail){
        const e=x+s*(half/2-.11)
        box(e-.054,e+.054,.93,base-.58,.097,.36,dark,'metal')
        box(e-1.19,e+1.19,base-1.48,base-1.367,.121,.483,dark,'metal')
      }
    }
    for(let j=0;j<n;j++)upperPair(f,x,half,base+j*ht,ht,i*17+j*5+(large?3:8))
    if(large){
      box(x-.121,x+.121,wall+.227,ledge.height-.32,.046,.613,rib,'metal')
      if(detail) {
        for(let k=-3;k<=3;k++){
          const v=x+k*(half-.48)/3
          if(k!==0)box(v-.049,v+.049,wall+.22,ledge.height-.36,.103,.234,dark,'metal')
        }
        for(const v of [u+1.01,u+width-1.01])compressor(f,v,wall+.466,.364,i+2)
        box(u+.4,u+width-.4,wall+1.71,wall+1.806,.066,.28,dark,'metal')
      }
    }
    screens(f,x,half,large?ledge.height+.054:wall+.29,h-.44,i+(large?10:0))
  }
}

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

function endTower(f:Plane,w:number){
  const {box,detail}=f,a=tower.left,h=tower.height,m=(a+w)/2
  const z=-tower.depth,t=h-6.27
  box(a,w,high.height-.46,h,z,-.002,trim,'brick')
  box(a+.7,w-.69,0,h-.72,.014,.063,dark,'darkGlass')
  for(const x of [a,w-.715]){
    box(x,x+.714,0,h,-.051,.516,0x9a9184,'brick')
  }
  box(a+.69,w-.683,h-.832,h,-.047,.511,pillar,'brick')
  box(a+.708,w-.7,t,t+1.22,.09,.184,blue,'glass')
  box(a+.695,w-.698,t-.13,t+.066,.063,.36,steel,'metal')
  box(a+.693,w-.699,t+1.11,t+1.251,.057,.35,silver,'metal')
  box(a+.697,w-.698,t+1.244,h-.81,.012,.088,0x202834,'darkGlass')
  box(m-.088,m+.088,.28,t,.082,.38,steel,'metal')
  box(a+.68,w-.682,.15,.99,.051,.414,trim,'ashlar')
  box(a-.07,w+.07,h-.05,h+.071,z-.043,.572,ironCap,'metal')
  if(!detail){
    for(let j=0;j<13;j++){
      const y=1.42+(t-1.9)*j/12
      box(a+.75,w-.75,y,y+.31,.067,.21,0x48505a,'metal')
    }
    return
  }
  for(const x of [m-.235,m+.235])box(x-.031,x+.031,1,t,.057,.389,0x697988,'metal')
  for(let j=0;j<98;j++){
    const y=1.08+(t-1.316)*j/98
    box(a+.706,w-.711,y,y+.098,.083,.315,j%5?0x596169:0x6b757b,'metal')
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
  windows(e,low,false)
  joint(e)
  windows(e,high,true)
  panes(e,high.last+.37,tower.left,.34,high.height-.49,.147,4,13,blue,dark)
  box(high.last+.39,tower.left,.02,.94,.01,.414,trim,'ashlar')
  endTower(e,e.w)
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
