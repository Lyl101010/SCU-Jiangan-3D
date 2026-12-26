import {frame,type Model} from './api'
import type {Point,Polygon,Ring,Vec} from '../core/types'
import {hallBay} from './auditoriumPlan'
import {backFrame as back} from './qimingArcade'
import {direction,length,wall,wingFrame,type Face} from './wingFrame'
import type {Wing} from './wingRoof'

// The windows above the bridge belong to the fourth storey. The outer
// edge is measured along each wall, not at right angles to the crossing.
export const deckY=8.72,underside=8.14,roofY=12.24,half=1.86
const inset={D:2.30,C:2.15,B:2.49}
const metal=0x586464,silver=0xbdc5c1,shadow=0x374042

/** Return the intersection with the back wall for each longitudinal
 * member separately. Neither face is perpendicular to the bridge. */
export function linkPlan(ring:Ring,k:Wing){
  const side=frame(ring[0],direction(ring[0],ring[1]))
  const origin=length(ring[0],ring[1])-inset[k]
  const target=k==='B'?hallBay.returnFace:back
  const slope=k==='B'?.407:.397
  const vec=wingFrame.local(side.q(origin,0))
  const [u,v]=target.local(side.q(origin,0))
  const [x,z]=target.local(wingFrame.q(vec[0]-slope,vec[1]+1))
  const hit=(across:number)=>{
    const [i,j]=target.local(side.q(origin+across,0))
    return i-j*(x-u)/(z-v)
  }
  const anchor=hit(0),span=length(side.q(origin,0),target.q(anchor,0))
  const q=(across:number,d:number):Point=>{
    const start=side.q(origin+across,0),finish=target.q(hit(across),0)
    return [start[0]+(finish[0]-start[0])*d/span,start[1]+(finish[1]-start[1])*d/span]
  }
  const p=(across:number,y:number,d:number):Vec=>{
    const [x,z]=q(across,d)
    return [x,y,z]
  }
  const strip=(w:number,d=0):Polygon=>[[q(-w,d),q(w,d),q(w,span-d),q(-w,span-d)]]
  return {k,q,p,strip,span,side,origin,target,anchor,outline:strip(half)}
}

type Plan=ReturnType<typeof linkPlan>

/** A door at either end and a separate run of windows in the solid
 * return beside the wing. The ground-level entrance is around the corner. */
function doors(f:Face,detail:boolean,wing:boolean){
  const {w,panel,box}=f
  const center=w/2
  if(wing){
    for(const [bottom,top] of [[.56,3.51],[4.94,7.73],[12.49,15.56]]){
      box(.02,w-.02,bottom-.06,top+.03,-.04,.065,0x33434a,'darkGlass')
      if(!detail)continue
      for(let i=0;i<=4;i++){
        const x=w*i/4
        box(x-.043,x+.043,bottom,top,.043,.135,i===0||i===4?0xcccfc6:silver,'metal')
        if(i<4)panel(x+.046,x+w/4-.046,bottom+.12,top-.74,.069,
          i%3===2?0x5a7177:0x3f515e,top>14&&i===1?'lit':'glass')
      }
      for(const y of [bottom+.11,top-1.03,top-.71,top])
        box(0,w,y-.036,y+.036,.057,.123,silver,'metal')
      box(-.05,w+.05,bottom-.113,bottom,-.03,.208,0xd2d1c9)
    }
  }
  // Cover the ends of the plate and the existing masonry reveals.
  const front=wing?.17:.403
  box(0,w,deckY,11.96,-.074,front,0x2c3a41,'darkGlass')
  for(const x of [0,w])box(x-.075,x+.075,deckY,12.01,-.05,front+.062,silver,'metal')
  box(.035,w-.035,11.01,11.14,front-.014,front+.054,metal,'metal')
  if(!detail)return
  for(const x of [center-.914,center,center+.914]){
    box(x-.035,x+.035,deckY,11.89,front-.016,front+.031,silver,'metal')
  }
  for(const s of [-1,1]){
    const x=center+s*.109
    box(x-.018,x+.018,9.46,10.01,front+.033,front+.076,silver,'metal')
  }
  panel(.085,w-.085,9.79,9.85,front+.002,0x976352)
}

function landings(m:Model,link:Plan,detail:boolean){
  for(const [face,u,atWing] of [[link.side,link.origin,true],[link.target,link.anchor,false]] as const){
    const halfWidth=atWing?1.702:1.68
    const f=wall(m,face.q(u-halfWidth,0),face.q(u+halfWidth,0))
    doors(f,detail,atWing)
  }
}

/** Short enclosed segment, viewed almost square-on down the avenue.
 * Rails continue behind the blue sheets. Finish the open crosses at
 * the jamb instead of crossing either sheet or entering the doorway. */
function sleeve(m:Model,{p,span}:Plan,open:number,detail:boolean){
  const foot=deckY+.048,top=roofY-.103,offset=1.736
  const frame=0x3a5666,stamp=0x8aa7ad
  for(const sign of [-1,1]){
    const x=sign*offset
    m.quad(p(x,foot,open),p(x,foot,span),p(x,top,span),p(x,top,open),0x67aaca,'linkGlass',[0,0,1,1])
    for(const v of [open,span-.07]){
      m.beam(p(x,deckY,v),p(x,top+.047,v),.131,.131,frame)
      if(detail)m.beam(p(x+sign*.07,foot,v),p(x+sign*.07,top,v),.017,.023,stamp)
    }
    for(const y of [foot,top])m.beam(p(x,y,open),p(x,y,span),.148,.122,frame)
    if(!detail)continue
    m.beam(p(x,deckY-.027,open),p(x,deckY-.027,span),.167,.057,stamp)
    m.beam(p(x-sign*.29,top-.25,open+.22),p(x-sign*.29,top-.25,span-.23),.082,.074,0xf9f4d9,'lit')
    m.beam(p(x,top-.112,open),p(x,top-.112,span),.143,.036,frame)
  }
  m.beam(p(-offset,top,open),p(offset,top,open),.132,.136,frame)
}

export function wingBridge(m:Model,link:Plan,detail:boolean){
  const {p,strip,span}=link
  landings(m,link,detail)
  const deck=1.76,post=1.602,cap=11.964,hand=9.89
  m.prism(strip(deck,-.12),underside,deckY-underside,0xa6a9af,'linkFinish')
  // The first two roof corners are on the wing. A's overhang hides
  // the other end in the aerial photograph.
  m.quad(p(-half,roofY,0),p(-half,roofY,span),p(half,roofY,span),p(half,roofY,0),
    0x9fb4af,'skylight',[0,0,0,22,3,22,3,0])
  const beam=(x:number,y:number,a:number,b:number,w:number,h:number,c:number,part?:'guard')=>
    m.beam(p(x,y,a),p(x,y,b),w,h,c,'metal',part)
  const open=span-(link.k==='B'?1.462:1.652)
  sleeve(m,link,open,detail)
  const sections=10,pitch=open/sections
  for(const s of [-1,1]){
    const x=s*post
    beam(s*(half-.07),roofY-.074,0,span,.114,.172,metal)
    beam(x,cap+.092,0,span,.15,.204,shadow)
    beam(x,hand,.08,span-.10,.054,.067,silver,'guard')
    beam(s*(deck-.055),underside+.026,.02,span-.02,.13,.088,metal)
    if(detail){
      beam(s*(deck-.02),deckY-.023,.015,span-.015,.098,.062,0xdcdcd4)
      for(let j=1;j<=6;j++)beam(x,deckY+j*.158,.08,span-.14,.026,.026,silver,'guard')
    }
    for(let i=0;i<=sections;i++){
      const u=i*pitch
      if(!detail&&i%2&&i!==sections)continue
      const at=i===0?.17:u
      beamUpright(x,at)
      if(i===sections)continue
      const limit=Math.min(open,u+(detail?1:2)*pitch)
      const bottom=deckY+.07,top=cap-.025
      m.beam(p(x+s*.056,bottom,at),p(x+s*.056,top,limit),.034,.034,metal,'metal','guard')
      if(detail){
        m.beam(p(x-s*.052,top,at),p(x-s*.052,bottom,limit),.034,.034,metal,'metal','guard')
        m.beam(p(x,deckY,u+pitch/2),p(x,hand,u+pitch/2),.028,.031,silver,'metal','guard')
        for(const start of [u,u+pitch*.5]){
          const j=s*(deck+.004)
          m.beam(p(j,underside+.04,start),p(j,deckY-.04,start),.018,.021,0x676d69)
        }
      }
    }
  }
  function beamUpright(x:number,d:number){
    m.beam(p(x,deckY,d),p(x,cap+.03,d),.106,.109,0x8c9694,'metal','guard')
  }
  if(detail)for(let i=1;i<12;i++){
    const x=-half+2*half*i/12
    beam(x,roofY-.091,0,span,.062,.097,i%4?0x919996:metal)
  }
  for(let i=1;i<sections;i++){
    const a=i*pitch
    if(!detail&&i%2)continue
    m.beam(p(-half,cap+.074,a),p(half,cap+.074,a),.104,.146,metal)
    if(!detail)continue
    m.beam(p(-deck,underside-.004,a),p(deck,underside-.004,a),.028,.018,metal)
    m.beam(p(-deck,deckY+.004,a),p(deck,deckY+.004,a),.028,.014,0x8b8e89)
  }
}
