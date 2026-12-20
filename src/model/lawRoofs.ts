import {lawSpec as spec} from './lawPlan'
import type {Vec} from '../core/types'
import type {Plane} from './collegeWall'

const iron=0x626267, slate=0x676a6e, drip=0xc1bdb2, fascia=0xa6a29b
const soffit=0xeaddba, oak=0x6e362b, purlin=0x8e5540, shade=0x393d44, bone=0xd9d2bd

// Broad buff soffits with a line of projecting ends. The furring and
// rafters go under the paint line, never through the tiled slope.
function eave(f:Plane,a:number,b:number,y:number,v:number,outer:boolean,second=false,returnEdge=16.43){
  const {box,beam,detail}=f
  const d=outer?1:-1,inner=outer?-.46:-returnEdge
  const sheet=(u:number,w:number,l:number,h:number,from:number,to:number,c:number)=>
    box(u,w,l,h,Math.min(from,to),Math.max(from,to),c,'plaster')
  sheet(a,b,y-.48,y-.23,v-d*.29,inner,soffit)
  sheet(a-.04,b+.04,y-.36,y-.055,v-d*.54,v+.005*d,fascia)
  sheet(a-.1,b+.1,y-.067,y+.06,v-d*.59,v+.128*d,drip)
  sheet(a-.056,b+.056,y-.31,y-.237,v-d*.15,v+d*.037,drip)
  sheet(a+.18,b-.18,y-.523,y-.437,v-d*.61,v-d*.38,bone)
  if(second){
    box(a,b,y-.26,y+.096,inner,v-.57,slate,'roof')
    box(a-.07,b+.07,y+.051,y+.176,v-.57,v+.016,iron,'metal')
  }
  // Only the projecting edge turns up. Keep the darker cap on the ridge.
  for(const side of [-1,1]){
    const x=side<0?a:b,dx=side*.39
    beam([x-dx*1.4,y-.051,v],[x+dx,y+.19,v],.31,.155,drip,'stone')
    beam([x-dx,y+.035,v],[x+dx*1.18,y+.26,v],.24,.108,iron)
  }
  if(!detail)return
  const n=Math.round((b-a)/1.03)
  for(let i=0;i<n;i++){
    const x=a+(i+.5)*(b-a)/n
    box(x-.074,x+.074,y-.573,y-.448,Math.min(inner,v-.67*d),Math.max(inner,v-.67*d),oak,'metal')
    if(outer)box(x-.081,x+.081,y-.592,y-.467,v-.783,v-.624,purlin,'metal')
  }
  box(a+.11,b-.11,y-.126,y-.076,v-.01,v+.017,iron,'metal')
}

// A triangular ventilating panel has an inset black reveal with a narrow
// stone frame. Build the two ends separately so both normals face out.
function gable(f:Plane,x:number,side:number,y:number,top:number,front:number,rear:number,m:number){
  const {beam,quad,detail}=f
  const a=side<0?front:rear,b=side<0?rear:front
  const face=(left:number,right:number,base:number,h:number,depth:number,c:number,glass=false)=>{
    const px=x+side*depth
    quad([px,base,left],[px,h,m+side*.04],[px,h,m-side*.04],[px,base,right],c,glass?'darkGlass':'brick')
  }
  face(a,b,y-.39,top,0,shade)
  const s=y+.285,r=top-.81
  const v=[m+(a-m)*.784,m+(b-m)*.784]
  face(v[0],v[1],s,r,.062,0x304859,true)
  const px=x+side*.165
  beam([px,s,v[0]],[px,s,v[1]],.22,.18,bone)
  for(const z of v)beam([px,s,z],[px,r,m],.19,.21,bone)
  for(let i=-2;i<=2;i++){
    const part=Math.abs(i)/3,z=m+((i<0?v[0]:v[1])-m)*part
    beam([px,s,z],[px,s+(r-s)*(1-part),z],.185,.185,bone)
  }
  if(detail){
    for(const v0 of [front,rear]){
      beam([px,y+.09,v0],[px,top-.15,m],.27,.37,fascia)
      beam([px+side*.14,y+.19,v0],[px+side*.14,top-.052,m],.23,.18,drip)
    }
    const bar=s+(r-s)*.36
    beam([px,bar,m+(v[0]-m)*.64],[px,bar,m+(v[1]-m)*.64],.118,.116,bone)
  }
}

interface Roof {left:number;right:number;height:number;ridge:number;over:number}
interface Depth {setback:number;back:number;ridgeDepth:number}

export function collegeRoof(f:Plane,p:Roof,depth:Depth){
  const {quad,box,beam,detail}=f
  const {left:a,right:b,over,height:y,ridge}=p
  const rear=-depth.back,mid=-depth.ridgeDepth,top=ridge-.21,dx=depth.setback
  const slope=(front:boolean)=>{
    const lip=front?over:rear,extent=lip-mid
    const pos=(edge:number,t:number):Vec=>{
      const u=edge===0?a+dx*t:b-dx*t
      // A slightly steeper last third leaves daylight above the rafter ends.
      return [u,y+(top-y)*t*(.91+.09*t),lip-extent*t]
    }
    const layers=detail?8:3
    for(let i=0;i<layers;i++){
      const lo=i/layers,hi=(i+1)/layers
      const [l,r]=front?[0,1]:[1,0]
      quad(pos(l,lo),pos(r,lo),pos(r,hi),pos(l,hi),slate,'roof')
      if(i>0&&detail){
        const [u,h,z]=pos(0,lo)
        box(u,pos(1,lo)[0],h-.022,h+.055,z-.056,z+.056,iron,'metal')
      }
    }
    for(const d of [0,1]){
      const p=pos(d,0),q=pos(d,1)
      beam(p,q,.36,.234,iron)
      beam([p[0],p[1]-.16,p[2]],[q[0],q[1]-.16,q[2]],.27,.29,drip,'stone')
      // Close the underside of the raking verge as it runs out toward the lip.
      const x=q[0]
      const under:Vec=[p[0],y-.22,lip], along:Vec=[x,y-.22,lip], peak:Vec=[x,top-.17,mid]
      quad(under,along,peak,[x+(p[0]-x)*.01,top-.17,mid],fascia,'plaster')
    }
    eave(f,a,b,y,lip,front,false,depth.back-3.41)
  }
  slope(true)
  slope(false)
  box(a+dx-.24,b-dx+.24,top-.092,ridge-.066,mid-.23,mid+.23,iron,'metal')
  box(a+dx-.41,b-dx+.41,ridge-.087,ridge,mid-.121,mid+.121,0x91918d,'metal')
  for(const side of [-1,1]){
    const x=side<0?a+dx:b-dx
    gable(f,x,side,y,top,over,rear,mid)
    beam([x-side*.67,ridge-.138,mid],[x+side*.46,ridge+.156,mid],.233,.17,slate,'roof')
  }
}

export function lowerEave(f:Plane,p:Omit<Roof,'ridge'>){
  eave(f,p.left,p.right,p.height,p.over,true,true)
}

export function lawRoofs(f:Plane){
  collegeRoof(f,spec.low,spec)
  collegeRoof(f,spec.high,spec)
  lowerEave(f,{...spec.ledge,right:spec.high.right})
}
