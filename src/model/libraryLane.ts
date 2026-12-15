import layout from '../../data/library-east-garden.json'
import type {frame,Model,Surface} from './api'
import type {Polygon,Vec} from '../core/types'

// Shuiming side of the library. Local measurements from SCU 37484.
// The lane outside the two lamps is terrain, separate from this model.
type Axes=ReturnType<typeof frame>&{yaw:number}
const {lamps,slope,porch,bed}=layout
const {inner,outer,edge,cap,rail}=porch
const half=slope.depth/2
export const laneLights=({p}:Axes)=>lamps.map(([u,v,h])=>p(u,h,v))
export function laneBarriers({q}:Axes){
  const rect=(a:number,b:number,y:number,z:number):Polygon=>[[q(a,y),q(a,z),q(b,z),q(b,y)]]
  return [
    rect(27.78,43.57,-20.18,-18.96),
    rect(inner,outer,edge,-20.1),
    rect(outer,slope.end,edge-half,edge+half),
    rect(bed[0],bed[1],bed[2],bed[3]),
    ...lamps.map(([u,v])=>rect(u-.16,u+.16,v-.16,v+.16))
  ]
}

export function libraryLane(m:Model,{p,yaw}:Axes,detail:boolean){
  const blocks=0xae9f8e,steel=0x65717b,light=0xc4beb1,grout=0x695f54
  const slab=(a:number,b:number,h:number,t:number,c:number,d:number,color:number,s:Surface='stone')=>
    m.box(p((a+b)/2,h+t/2,(c+d)/2),[b-a,t,d-c],color,yaw,s)
  const tube=(a:Vec,b:Vec,r=.056,color=steel)=>m.beam(a,b,r,r,color,'metal')
  const post=(x:number,z:number,a:number,b:number,r=.052)=>tube(p(x,a,z),p(x,b,z),r)
  const middle=(inner+outer)/2
  const reach=-7.86
  // A short return of the podium ends in a recessed window. A shallow
  // canopy above it continues round the outer corner of the wing.
  slab(inner,outer,0,rail-.084,edge,-19.94,blocks)
  slab(inner-.04,outer+.04,rail-.084,.084,edge-.045,-19.94,light)
  slab(inner,outer,rail,cap-rail-.78,-20.40,-19.58,0x897967)
  slab(inner,outer,cap-.92,.92,edge,reach,0xaa9c8d)
  slab(inner+.28,outer-.26,cap,.046,edge+.24,reach-.22,0x756c60,'roof')
  slab(inner,inner+.38,rail,cap-rail-.92,edge,-20.4,0xaca08f)
  const a=inner+.4,b=outer-.32,z=-20.49
  const y0=rail+.08,y1=cap-1.02
  m.quad(p(b,y0,z),p(a,y0,z),p(a,y1,z),p(b,y1,z),0xbacace,'lit')
  const sill=rail+1.04
  tube(p(inner,sill,edge+.08),p(outer-.08,sill,edge+.08),.067)
  tube(p(outer-.08,sill,edge+.08),p(outer-.08,sill,-19.48),.067)
  for(let i=0;i<=6;i++)post(inner+.08+i*(outer-inner-.16)/6,edge+.08,rail,sill)
  if(detail){
    for(let j=0;j<=6;j++)post(a+j*(b-a)/6,z-.032,y0,y1,.084)
    for(const y of [y0,y1,y0+1.67,y1-1.14])tube(p(a,y,z-.036),p(b,y,z-.036),.088)
    for(const x of [inner+.28,middle,outer-.21])
      slab(x-.095,x+.095,cap-.98,.069,edge+.08,z,0x535d65,'metal')
    for(let j=1;j<5;j++){
      const y=rail+.17*j
      tube(p(inner,y,edge+.08),p(outer-.08,y,edge+.08),.028,0x979c99)
      tube(p(outer-.08,y,edge+.08),p(outer-.08,y,-19.48),.028,0x979c99)
    }
    for(let j=0;j<=7;j++){
      const x=inner+(outer-inner)*j/7
      tube(p(x,cap-.91,edge),p(x,cap,edge),.019,grout)
    }
    for(let j=0;j<=12;j++){
      const v=edge+(reach-edge)*j/12
      tube(p(outer,cap-.91,v),p(outer,cap,v),.019,grout)
    }
    for(const y of [cap-.46,cap-.91]){
      tube(p(inner,y,edge),p(outer,y,edge),.027,grout)
      tube(p(outer,y,edge),p(outer,y,reach),.027,grout)
    }
    for(let i=0;i<4;i++){
      const h=.035+i*.836
      tube(p(inner,h,edge),p(outer,h,edge),.022,grout)
      tube(p(outer,h,edge),p(outer,h,-20.21),.022,grout)
      for(let x=inner+.26+.71*(i%2);x<outer;x+=1.42)
        tube(p(x,h,edge),p(x,h+.84,edge),.017,grout)
    }
  }

  // Short sloping cheek wall and stone coping alongside the path.
  const last=slope.end,e0=edge-half,e1=edge+half
  const h=(x:number)=>slope.tip+(slope.start-slope.tip)*(last-x)/(last-outer)
  for(const v of [e0,e1]){
    m.quad(p(outer,0,v),p(last,0,v),p(last,h(last),v),p(outer,h(outer),v),blocks,'stone')
    if(detail){
      for(const dy of [-.08,-.38])tube(p(outer,h(outer)+dy,v),p(last,h(last)+dy,v),.018,grout)
      for(let x=outer+.63;x<last;x+=1.26)tube(p(x,.065,v),p(x,h(x),v),.014,grout)
    }
  }
  m.quad(p(outer,h(outer),e0),p(outer,h(outer),e1),p(last,h(last),e1),p(last,h(last),e0),light,'stone')
  m.quad(p(last,0,e1),p(last,0,e0),p(last,h(last),e0),p(last,h(last),e1),blocks,'stone')
  // The green strip along the stone wall is a short bed. Shrub centres
  // share these dimensions with scripts/landscape.py. Keep its edging
  // clear of the three routes in checkLibraryGarden.
  const [lo,hi,side,wall]=bed
  slab(lo,hi,.015,.216,side,wall,0xa7947c)
  slab(lo+.075,hi-.075,.231,.021,side+.08,wall-.08,0x594437,'plaster')
  if(detail){
    for(let j=1;j<14;j++){
      const x=lo+j*(hi-lo)/14
      tube(p(x,.077,side),p(x,.234,side),.018,grout)
    }
    slab(lo,hi,.228,.039,side-.009,side+.07,0xb8ad97)
  }
  // A transverse dark and pale chevron band at the change of pavement.
  slab(last+.11,last+.64,.06,.026,-27.06,e0-.04,0x555651,'metal')
  if(detail)for(let j=0;j<18;j++){
    const v=e0-.35-j*.26
    m.quad(p(last+.14,.093,v),p(last+.54,.093,v+.125),
      p(last+.54,.093,v+.273),p(last+.14,.093,v+.148),0xd3cfc4,'stone')
  }
  // Lamps are anchored outside the clear path. Only the bright diffuser
  // gets a halo, at the same centre as libraryLights().
  for(const [u,v,y] of lamps){
    const pole=0xa3a499
    if(!detail){
      slab(u-.064,u+.064,.02,y-.13,v-.064,v+.064,pole,'metal')
      slab(u-.18,u+.18,y-.112,.225,v-.18,v+.18,0xffebc4,'opal')
      continue
    }
    m.cylinder(p(u,.073,v),.19,.146,0x88837d,'stone',.18,10)
    m.cylinder(p(u,.267,v),.096,.25,pole,'metal',.082,8)
    m.cylinder(p(u,(y+.21)/2,v),.073,y-.51,pole,'metal',.041,8)
    m.cylinder(p(u,y-.145,v),.072,.095,steel,'metal',.155,10)
    m.cylinder(p(u,y,v),.129,.21,0xffefc4,'opal',.224,12)
    m.cylinder(p(u,y+.115,v),.273,.046,0x717478,'metal',.273,12)
    m.cylinder(p(u,y+.173,v),.28,.077,pole,'metal',.057,12)
  }
}
