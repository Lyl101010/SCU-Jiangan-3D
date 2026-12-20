import type {Plane} from './collegeWall'

const mortar=0x929293, ash=0xe1e0d8, basalt=0x64646a, trim=0x757479, bevel=0xada598
const rib=0xb7ac9a, pillar=0x8b837d, sky=0x577382, blue=0x384e5f, dark=0x2e3741
const steel=0x89949a, silver=0xbcbdb6, shade=0x3c4144
const crimson=0x993c35, shadow=0x4a2023, sill=0xd6d1c6, cream=0xede3ce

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
  const badge=x+(cx<x?.313:-.314)
  box(badge-.046,badge+.046,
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

interface Piers {first:number;last:number;height:number;wall?:number}
interface Strip {rows:3|4;count?:5|6;ledge?:number;seed?:number;door?:number;baseFace?:Plane}

/** A pair of openings per bay, repeated along the wall. Red screens sit above a
 * narrow extra row on the two blocks with a second eave. */
export function pairedBays(f:Plane,p:Piers,{rows:n,count=6,ledge,seed=0,door,baseFace=f}:Strip){
  const {box,detail}=f,plinthBox=baseFace.box
  const {first:l,last:r,height:h}=p
  const width=(r-l)/count,half=width/2,base=4.95,wall=p.wall??(n===4?20.56:16.44)
  const ht=(wall-base)/n
  plinthBox(l,r,.19,base,.005,.133,0x465257,'darkGlass')
  const plinth=(a:number,b:number)=>plinthBox(a,b,0,.966,-.072,.543,0xc6c3bb,'ashlar')
  if(door===undefined)plinth(l-.32,r+.32)
  else {
    const c=l+width*(door+.5)
    plinth(l-.32,c-1.813)
    plinth(c+1.813,r+.32)
  }
  plinthBox(l-.32,r+.32,base-.73,base+.236,.03,.632,ash,'ashlar')
  plinthBox(l-.46,r+.46,base+.211,base+.386,.021,.747,sill,'plaster')
  box(l,r,base,h-.44,-.08,.077,shade,'brick')
  for(let j=0;j<=n;j++){
    const y=base+ht*j
    box(l+.047,r-.047,j?y-.65:y+.29,y+(j===n?.31:.656),.04,.583,pillar,'brick')
    if(detail)box(l+.025,r-.025,y+.23,y+.28,.527,.616,bevel,'plaster')
  }
  if(ledge!==undefined){
    // The dark clerestory is lower than the second eave. Its narrow
    // glazing and condenser shelves are independent of the top red strip.
    box(l,r,wall+.238,ledge-.48,.013,.114,0x36434a,'darkGlass')
    box(l,r,wall+.282,wall+.38,.267,.51,mortar,'metal')
    box(l,r,ledge-.48,ledge+.21,-.04,.74,basalt,'brick')
  }
  for(let i=0;i<=count;i++){
    const u=l+width*i
    plinthBox(u-.53,u+.53,0,base+.17,.092,.684,ash,'ashlar')
    box(u-.415,u+.415,base+.181,h-.45,.024,.721,basalt,'brick')
    if(detail){
      box(u-.44,u+.44,base+.2,wall+.43,.696,.817,trim,'brick')
      box(u-.447,u+.447,wall-.073,wall+.081,.67,.894,bevel,'metal')
    }
    if(i===count)continue
    const x=u+half
    if(door!==i)plinthBox(x-1.07,x+1.07,.915,base-.42,.021,.572,ash,'ashlar')
    for(const s of [-1,1]){
      plinthBox(x+s*(half-1.015)-.497,x+s*(half-1.015)+.497,.864,base-.43,.096,.581,ash,'ashlar')
      if(detail&&door!==i){
        const e=x+s*(half/2-.11)
        plinthBox(e-.054,e+.054,.93,base-.58,.097,.36,dark,'metal')
        plinthBox(e-1.19,e+1.19,base-1.48,base-1.367,.121,.483,dark,'metal')
      }
    }
    for(let j=0;j<n;j++)upperPair(f,x,half,base+j*ht,ht,i*17+j*5+(ledge?3:8)+seed)
    if(ledge!==undefined){
      box(x-.121,x+.121,wall+.227,ledge-.32,.046,.613,rib,'metal')
      if(detail) {
        for(let k=-3;k<=3;k++){
          const v=x+k*(half-.48)/3
          if(k!==0)box(v-.049,v+.049,wall+.22,ledge-.36,.103,.234,dark,'metal')
        }
        for(const v of [u+1.01,u+width-1.01])compressor(f,v,wall+.466,.364,i+2)
        box(u+.4,u+width-.4,wall+1.71,wall+1.806,.066,.28,dark,'metal')
      }
    }
    screens(f,x,half,ledge?ledge+.054:wall+.29,h-.44,i+(ledge?10:0)+seed)
  }
}

export function ventedTower(f:Plane,w:number,base:number,tower:{left:number;height:number;depth:number}){
  const {box,detail}=f,a=tower.left,h=tower.height,m=(a+w)/2
  const z=-tower.depth,t=h-6.27
  box(a,w,base-.46,h,z,-.002,trim,'brick')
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
