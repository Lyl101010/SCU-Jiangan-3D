import garden from '../../data/library-arc.json'
import type {Polygon,Ring,Vec} from '../core/types'
import type {frame,Model,Surface} from './api'

// Southwest elevation. Anchor it to the same longest OSM edge as the
// entrance. The raised curved bay does not close the passage beneath it.
type Frame=ReturnType<typeof frame>&{yaw:number}
const x=-38.49,far=-56.60,near=-38.83,base=1.96
const wall=-35.8
const first=-34.105,last=-24.218,foot=4.69
const tower:Ring=[[-38.39,-66.42],[-38.39,-63.30],[-30.61,-59.06],[-30.61,-67.52]]
const plinth:Ring=[[x,far],[x,near],[wall,near+.93],[wall,far-.94]]
const wrap=({q}:Frame,face:Ring):Polygon=>[face.map(([u,v])=>q(u,v))]
export const gardenBeacons=({p}:Frame)=>garden.lamps.map(([u,v])=>p(u,.98,v))
export function westLibraryBarriers(axes:Frame){
  const posts=garden.lamps.map(([u,v])=>wrap(axes,[[u-.157,v-.157],[u+.157,v-.157],
    [u+.157,v+.157],[u-.157,v+.157]]))
  return [wrap(axes,tower),wrap(axes,plinth),...posts]
}

export function westElevation(m:Model,axes:Frame,detail:boolean){
  const {p,yaw}=axes
  const stone=0xd8b293,trim=0x566472,rail=0x7a878e,kicker=0x615042
  const box=(u:number,h:number,v:number,w:number,rise:number,d:number,color:number,s:Surface='stone')=>
    m.box(p(u,h,v),[w,rise,d],color,yaw,s)
  const slab=(face:Ring,y:number,h:number,color:number,s:Surface='stone')=>
    m.prism(wrap(axes,face),y,h,color,s)
  const panel=(u:number,a:number,b:number,y:number,h:number,color:number,s:Surface)=>
    m.quad(p(u,y,a),p(u,y,b),p(u,h,b),p(u,h,a),color,s)
  const bead=(a:Vec,b:Vec,w=.061,h=.061,color=trim)=>m.beam(a,b,w,h,color,'metal')

  for(const [u,v] of garden.lamps){
    if(!detail){
      box(u,.495,v,.245,.868,.245,0x45453f,'metal')
      box(u,.98,v,.29,.198,.29,0xffefc9,'opal')
      continue
    }
    m.cylinder(p(u,.126,v),.171,.118,0x625c50,'stone',.143,8)
    m.cylinder(p(u,.535,v),.125,.721,0x4b4941,'metal',.104,8)
    m.cylinder(p(u,.98,v),.144,.176,0xffebbb,'opal',.144,10)
    for(const y of [.887,1.071])m.cylinder(p(u,y,v),.157,.039,0x4a463a,'metal',.157,10)
    m.cylinder(p(u,1.11,v),.157,.048,0x555343,'metal',.076,10)
  }

  // Stone fin at the high end of the descending window and its narrow slit.
  slab(tower,0,27,stone)
  slab(plinth,0,base,0xb9a28e)
  if(detail){
    panel(x-.01,far,near,.22,.41,kicker,'stone')
    panel(x-.01,far,near,1.74,1.86,0xb2957d,'stone')
    panel(-38.40,-66.42,-63.3,.21,.43,kicker,'stone')
    slab(tower,27,.105,0xaf9888,'roof')
  }
  // The shoulder rises very gently to the stone jamb beside the entrance.
  const v0=-59.4,v1=-19.38,t0=25.77,t1=26.85
  const height=(v:number)=>t0+(t1-t0)*(v-v0)/(v1-v0)
  const at=(v:number,u=wall-.036)=>p(u,height(v),v)
  m.quad(p(wall-.036,25.48,v0),p(wall-.036,25.48,v1),at(v1),at(v0),stone,'stone')
  m.quad(at(v0),at(v1),at(v1,-33.8),at(v0,-33.8),0xb9a596,'roof')
  m.quad(p(-33.8,25.55,v0),at(v0,-33.8),at(v1,-33.8),p(-33.8,25.55,v1),stone,'stone')
  box(-35.09,13.41,-20.25,1.432,26.8,1.74,stone)
  box(-35.15,13.14,-21.16,1.38,26.24,1.12,stone)
  if(detail){
    bead(at(v0),at(v1),.095,.098,0xb39e89)
    for(let i=1;i<28;i++){
      const v=v0+(v1-v0)*i/28
      bead(p(wall-.041,25.5,v),at(v),.022,.022,0x95735d)
    }
  }
  function slot(u:number,v:number,w:number,lo:number,hi:number){
    const a=v-w/2,b=v+w/2
    panel(u,a,b,lo,hi,0x83a3b6,'glass')
    for(const z of [a,b])bead(p(u,lo,z),p(u,hi,z),.086,.083,trim)
    if(detail){
      for(let j=0;j<=11;j++){
        const y=lo+j*(hi-lo)/11
        bead(p(u,y,a),p(u,y,b),.098,.068,j%2?rail:trim)
      }
      for(const end of [a,b])m.quad(p(u,lo,end),p(u+.13,lo,end),
        p(u+.13,hi,end),p(u,hi,end),0xa4826a,'stone')
    }
  }
  slot(-38.48,-64.86,1.19,1.04,25.81)
  slot(-35.93,-20.24,.91,6.35,24.06)

  // Recessed stair glazing is interleaved with the stone piers.
  const back=wall-.046
  for(let j=0;j<5;j++){
    const y=1.02+4.59*j,z=first-2.17
    const cap=y+3.93
    panel(back,z,first+.25,y,cap,0x86a6b9,'lit')
    if(detail){
      for(const h of [y,y+2.03,cap])bead(p(back,h,z),p(back,h,first+.24),.081,.063)
      for(const v of [z,z+1.09])bead(p(back,y,v),p(back,cap,v))
    }
  }
  // The opposite end of the sloping head also meets a narrow lit link.
  // It is easy to miss below the trees in the view along the bridge.
  for(let j=0;j<5;j++){
    const y=1.03+4.57*j
    panel(back,-59.46,far-.28,y,y+3.89,0x88a6bc,'lit')
    if(detail){
      bead(p(back,y,-58.29),p(back,y+3.89,-58.29))
      bead(p(back,y+2.05,-59.46),p(back,y+2.05,far-.28))
    }
  }
  panel(back,first-.12,-30.41,.51,4.51,0x70909e,'darkGlass')
  box(-35.91,2.32,-28.15,.35,4.64,3.22,0x5d747d,'darkGlass')
  if(detail){
    for(const v of [-29.65,-28.15,-26.65])box(-36.102,2.32,v,.107,4.64,.094,trim,'metal')
    box(-36.1,2.33,-28.15,.118,.069,3.22,rail,'metal')
  }

  // Each station fixes one mullion. Keep all four corners even at low
  // detail and draw the folded return between the glass and the wall.
  type Skin={u:number,v:number,top:number}
  function sheet(rows:Skin[],start:number,rounded:boolean){
    const last=rows.length-1
    for(const j of [0,last]){
      const {u,v,top}=rows[j]
      const z=rounded?v:v+(j===0?-.94:.93)
      m.quad(p(u,start,v),p(wall,start,z),p(wall,top,z),p(u,top,v),0x728b9a,'darkGlass')
      if(detail){
        bead(p(u,start,v),p(u,top,v),.093,.093)
        for(let k=1;k<=9;k++){
          const h=start+2.29*k
          if(h<top-.1)bead(p(u,h,v),p(wall,h,z),.069,.063)
        }
      }
    }
    for(let i=0;i<last;i++){
      const a=rows[i],b=rows[i+1]
      const dx=b.u-a.u,dz=b.v-a.v,l=Math.hypot(dx,dz)
      const pos=(t:number,h:number,d=0)=>p(a.u+dx*t-d*dz/l,h,a.v+dz*t+d*dx/l)
      const pane=(lo:number,hi:number,d:number,c:number,s:Surface)=>{
        if(lo>=Math.min(a.top,b.top)||hi<=start)return
        m.quad(pos(0,Math.max(start,lo),d),pos(1,Math.max(start,lo),d),
          pos(1,Math.min(b.top,hi),d),pos(0,Math.min(a.top,hi),d),c,s)
      }
      pane(start,40,0,rounded?0x72a5c2:0x9abac9,rounded?'glass':'lit')
      const edges=(v:number)=>rounded?v:v+(v-far)/(near-far)*1.87-.94
      m.quad(pos(0,a.top),pos(1,b.top),p(wall,b.top,edges(b.v)),
        p(wall,a.top,edges(a.v)),0x918177,'roof')
      if(rounded)m.quad(p(wall,start,a.v),p(wall,start,b.v),pos(1,start),pos(0,start),0x62594e,'metal')
      // Horizontal rails cross the sloped head at different heights.
      for(let j=0;j<5;j++){
        const h=(rounded?foot:4.01)+4.57*j
        pane(h-.23,h+.13,.016,0x819dac,'darkGlass')
        if(detail){
          pane(h-.044,h+.02,.03,rail,'metal')
          pane(h+1.85,h+1.904,.03,trim,'metal')
          pane(h+3.94,h+3.992,.03,rail,'metal')
        }
      }
      const w=(detail?.051:.068)/l
      m.quad(pos(0,start,.044),pos(w,start,.044),pos(w,a.top+(b.top-a.top)*w,.044),
        pos(0,a.top,.044),trim,'metal')
      if(!detail)continue
      bead(pos(0,a.top),pos(1,b.top),.087,.091)
      if(rounded)bead(pos(0,start),pos(1,start),.119,.083)
      // Three tilted panes in the bottom band are visible in 037.
      if(!rounded&&[4,6,8].includes(i)){
        const y=6.71
        const A=pos(.023,y,.37),B=pos(.977,y,.37),C=pos(.977,y+1.59,.089),D=pos(.023,y+1.59,.089)
        m.quad(A,B,C,D,0x8aadc2,'glass')
        m.quad(pos(0,y,.03),A,B,pos(1,y,.03),0x263638,'metal')
        bead(A,B,.073,.069)
        bead(A,D,.058,.053)
        bead(B,C,.058,.053)
      }
    }
  }
  const bays=detail?14:7
  sheet(Array.from({length:bays+1},(_,i)=>{
    const t=i/bays
    return {u:x,v:far+(near-far)*t,top:22.18-2.5*t}
  }),base,false)
  const round=detail?10:6
  sheet(Array.from({length:round+1},(_,i)=>{
    const t=i/round
    return {u:-37.18-2.72*Math.sin(t*Math.PI),v:first+(last-first)*t,top:25.51}
  }),foot,true)
}
