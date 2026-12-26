import type {Building,Point,Polygon,Ring,Vec} from '../core/types'
import {frame,type Model,type Surface} from './api'

// Only the two four-corner plans, their alignment with the lane, and the
// relative roof brightness are mapped. See docs/NORTHWEST_LABS.md.
const northId='w599535946',southId='w599535947'
const base=0x7f807b,stone=0xbdbeb9,metal=0x737f84,trim=0xaab3b5,shadow=0x515a60
const panes=[0x5b7380,0x5f7887,0x4f6775,0x5d7481,0x536f80]
export function isNorthwestRow(b:Building){
  return (b.id===northId||b.id===southId)&&b.plan.length===1&&b.plan[0].length===4
}

// Start both plans at the left corner when viewed from the lane. The long
// axes differ by over a degree. Keep each original edge, including the skew.
function corners(b:Building,north:boolean):Ring{
  const pts=b.plan[0].slice().sort((a,c)=>a[0]-c[0])
  const [nw,sw]=pts.slice(0,2).sort((a,c)=>a[1]-c[1])
  const [ne,se]=pts.slice(2).sort((a,c)=>a[1]-c[1])
  return north?[sw,se,ne,nw]:[ne,nw,sw,se]
}

function wallFrame(a:Point,b:Point){
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {w,yaw,...frame(a,yaw)}
}

function wall(m:Model,a:Point,b:Point){
  const {w,yaw,p}=wallFrame(a,b)
  function panel(l:number,r:number,y:number,h:number,v:number,tint:number,key:Surface='metal'){
    m.quad(p(l,y,v),p(r,y,v),p(r,h,v),p(l,h,v),tint,key)
  }
  function box(l:number,r:number,y:number,h:number,v:number,d:number,tint:number,key:Surface='metal'){
    m.box(p((l+r)/2,(y+h)/2,(v+d)/2),[r-l,h-y,d-v],tint,yaw,key)
  }
  return {w,p,panel,box,m}
}
type Wall=ReturnType<typeof wall>

const entryWidth=(north:boolean)=>north?2.26:2.72

// No supports in the path. The southern setback to the mapped road is
// particularly short, so keep its hood shallow.
function canopy(w:number,north:boolean,detail:boolean,box:Wall['box']){
  const l=(w-entryWidth(north))/2-.32,r=w-l,d=north?1.12:.68
  box(l,r,2.99,3.126,-.018,d,north?metal:0xa39f94)
  if(detail){
    box(l-.035,r+.035,3.126,3.178,-.022,d+.04,trim)
    for(const x of [l+.16,r-.16])box(x-.051,x+.051,2.85,2.99,-.012,d-.09,shadow)
  }
}

// Retain the cap and both brackets at either detail tier. Leave the
// entire pedestrian approach open below the suspended parts.
export function northwestRowOverhangs(b:Building,add:(shape:Polygon,low:number,high:number)=>void){
  if(!isNorthwestRow(b))return
  const north=b.id===northId,[a,c]=corners(b,north)
  const {q,w}=wallFrame(a,c)
  canopy(w,north,true,(l,r,low,high,v,d)=>{
    add([[q(l,v),q(r,v),q(r,d),q(l,d)]],low,high)
  })
}

// Recessed glazing. No opaque wall behind the near windows. Return both
// jambs and the head to the glass, with a solid sill below each opening.
function opening(f:Wall,l:number,r:number,y:number,h:number,divisions:number,seed:number,detail:boolean,door:boolean){
  const {m,p,panel,box}=f
  const u=(l+r)/2,d=detail?(door?-.231:-.154):.042
  const colour=door?0x354b56:panes[seed%panes.length]
  panel(l,r,y,h,d,colour,door?'darkGlass':seed%7===1?'lit':'glass')
  if(!detail)return
  m.quad(p(l,y,0),p(l,y,d),p(l,h,d),p(l,h,0),stone,'plaster')
  m.quad(p(r,y,d),p(r,y,0),p(r,h,0),p(r,h,d),stone,'plaster')
  m.quad(p(l,h,d),p(r,h,d),p(r,h,0),p(l,h,0),base,'stone')
  // The foundation already supplies the threshold at 0.10 m.
  if(!door){
    m.quad(p(l,y,0),p(r,y,0),p(r,y,d),p(l,y,d),stone,'stone')
    box(l-.046,r+.046,y-.076,y,-.012,.1,stone,'stone')
  }
  const edge=door?.077:.046,bar=door?.061:.045
  panel(l,l+edge,y,h,d+.023,shadow)
  panel(r-edge,r,y,h,d+.023,shadow)
  for(const v of [y,h-edge])panel(l+edge,r-edge,v,v+edge,d+.023,shadow)
  for(let i=1;i<divisions;i++){
    const x=l+(r-l)*i/divisions
    panel(x-bar/2,x+bar/2,y+edge,h-edge,d+.026,door?trim:metal)
  }
  panel(l+edge,r-edge,h-.51,h-.51+bar,d+.04,door?trim:metal)
  if(door){
    panel(l+edge,r-edge,y+edge,y+.21,d+.044,metal)
    for(const s of [-1,1]){
      const x=u+.114*s
      box(x-.018,x+.018,.94,1.49,d+.071,d+.109,trim)
      for(const v of [.98,1.41])box(x-.014,x+.014,v,v+.032,d,d+.071,metal)
    }
  }
}

function elevation(f:Wall,side:number,north:boolean,deck:number,paint:number,detail:boolean){
  const {w,panel,box}=f
  const end=side%2===1,front=side===0
  const bays=end?2:north?11:9
  const plinth=.43,floor=(deck-plinth)/3
  const doorWidth=entryWidth(north)
  const kick=(l:number,r:number)=>panel(l,r,.1,plinth,detail?0:.023,base,'stone')
  if(front){
    kick(0,(w-doorWidth)/2)
    kick((w+doorWidth)/2,w)
  }else kick(0,w)
  for(let k=0;k<3;k++){
    const low=plinth+floor*k
    const plaster=(a:number,b:number,y:number,h:number)=>panel(a,b,y,h,0,paint,'plaster')
    let left=0
    for(let i=0;i<bays;i++){
      const door=front&&k===0&&i===(bays-1)/2
      const centre=(i+.5)*w/bays
      const width=door?doorWidth:end?(north?1.16:1.5):north?2.16:2.98
      const l=centre-width/2,r=centre+width/2
      const y=door?.1:low+(end?1.11:north?.79:.67)
      const head=door?2.79:low+(end?2.65:north?2.59:2.73)
      if(detail){
        plaster(left,l,low,low+floor)
        if(!door)plaster(l,r,low,y)
        plaster(l,r,head,low+floor)
      }
      opening(f,l,r,y,head,door||end?2:north?3:4,side*23+k*11+i,detail,door)
      left=r
    }
    if(detail)plaster(left,w,low,low+floor)
    if(k>0&&detail){
      // Pale belt courses on the wider southern window runs. The northern
      // row has a narrow horizontal joint flush with the wall instead.
      if(north)panel(0,w,low-.041,low+.014,.009,stone,'stone')
      else box(.01,w-.01,low-.153,low+.015,-.014,.064,0xd7d0bd,'stone')
    }
  }
  if(front)canopy(w,north,detail,box)
  if(detail&&side===2){
    for(const x of [.34,w-.34]){
      box(x-.048,x+.048,.26,deck,.012,.103,trim)
      for(const h of [.57,4.45,8.43,deck-.28])box(x-.064,x+.064,h,h+.053,-.018,.12,metal)
    }
  }
}

function roof(m:Model,r:Ring,h:number,deck:number,north:boolean,paint:number,detail:boolean){
  const lift=(a:Point,y:number):Vec=>[a[0],y,a[1]]
  const between=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  // Mitre each coping at its actual corner. Avoid a rectangular proxy at
  // either end. The low falls remain below the estimated parapet height.
  const inner=r.map((a,i):Point=>{
    const step=(b:Point)=>between(a,b,.214/Math.hypot(b[0]-a[0],b[1]-a[1]))
    const p=step(r[(i+1)%4]),q=step(r[(i+3)%4])
    return [p[0]+q[0]-a[0],p[1]+q[1]-a[1]]
  })
  const tint=north?0x918e86:0xc9bfa9,lip=north?0xb9bec0:0xe0dace
  const bottom=detail?deck:deck-.09
  for(let i=0;i<4;i++){
    const j=(i+1)%4,a=r[i],b=r[j],c=inner[j],d=inner[i]
    m.quad(lift(a,bottom),lift(b,bottom),lift(b,h),lift(a,h),paint,'plaster')
    m.quad(lift(a,h),lift(b,h),lift(c,h),lift(d,h),lip,'metal')
    m.quad(lift(c,deck),lift(d,deck),lift(d,h),lift(c,h),base,'stone')
    if(i%2)continue
    const left=between(d,inner[(i+3)%4],.5),right=between(c,inner[(i+2)%4],.5)
    const ridge=deck+.135
    m.quad(lift(d,deck),lift(c,deck),lift(right,ridge),lift(left,ridge),tint,'roof')
    if(detail){
      // Narrow cover strips run down each fall, stopping at the parapet.
      const seams=north?8:12
      for(let k=1;k<seams;k++){
        const t=k/seams
        const u=(s:number)=>lift(between(d,c,s),deck+.018)
        const v=(s:number)=>lift(between(left,right,s),ridge+.018)
        m.quad(u(t-.001),u(t+.001),v(t+.001),v(t-.001),north?0x807e78:0xb9ae97,'roof')
      }
    }
  }
}

export function northwestRow(m:Model,b:Building,detail:boolean){
  if(!isNorthwestRow(b))return
  const north=b.id===northId,r=corners(b,north)
  const paint=north?0xdedfd9:0xe7e2d5,deck=b.height-.52
  m.prism([r],0,.1,base,'stone')
  if(!detail)m.prism([r],.1,deck-.19,paint,'plaster')
  for(let i=0;i<4;i++)elevation(wall(m,r[i],r[(i+1)%4]),i,north,deck,paint,detail)
  roof(m,r,b.height,deck,north,paint,detail)
}
