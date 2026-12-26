import type {Point,QuadUV,Ring,Vec} from '../core/types'
import {frame,type Model} from './api'
import {direction,length,offsetLine,ribbon,wall} from './wingFrame'

export type Wing='B'|'C'|'D'
const join=0x586166,frameGrey=0x97a4a7,edge=0xc6c8c2,cap=0xd7d8d0
const raised=.052,camber=.189
const settings={
  D:{head:[1.57,-11.97],heel:[-2.54,-12.31],sag:.22,width:[4.12,3.61,3.77,3.59],end:8,cells:8},
  C:{head:[1.04,-13.58],heel:[-3.04,-13.73],sag:.62,width:[4.24,4.28,4.18,3.81],end:10,cells:8},
  B:{head:[.94,-17.25],heel:[-3.08,-17.46],sag:1.08,width:[4.04,4.41,4.82,5.37],end:8,cells:14}
}
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const pos=(a:Point,y:number):Vec=>[a[0],y,a[1]]

// On B the return is barely 0.7 m long. Extrapolating its azimuth
// across the whole terrace used to leave up to 1 m of glazing unsupported.
export function terraceWall(k:Wing,x:number,[x2,z2]:Point){
  const [a,b]=settings[k].head
  return b+(z2-b)*(x-a)/(x2-a)
}

/** Place the inner edge where the curtain walls meet. Widths and the
 * end by the stair follow the independent surface traces in WINGS.md. */
export function lightPlan(ring:Ring,k:Wing){
  const {head,heel,sag,width,end,cells}=settings[k]
  const start=ring.at(-1)!
  const {q,local}=frame(start,direction(start,ring[0]))
  const origin=q(head[0],head[1]),finish=local(ring[4])
  const inside:Ring=[],panes:Ring=[]
  const count=k==='B'?6:4
  for(let j=0;j<=count;j++){
    const t=j/count
    const [x,z]=mix([head[0],head[1]],finish,t)
    inside.push(q(x-4*sag*t*(1-t),z))
    panes.push(mix(ring[2],ring[3],t))
  }
  inside.push(...ring.slice(5,end+1))
  const last=inside.length-1
  if(k==='B')inside[last]=mix(ring[7],ring[8],.613)
  const at=offsetLine(inside),dist=[0]
  for(let i=1;i<=last;i++)dist.push(dist[i-1]+length(inside[i-1],inside[i]))
  const outside=inside.map((_,i):Point=>{
    if(!i)return q(heel[0],heel[1])
    if(i===last){
      if(k==='B')return q(28.38,-52.86)
      return mix(ring[end],ring[end+1],width[3]/length(ring[end],ring[end+1]))
    }
    const t=dist[i]/dist[last]*3,j=Math.floor(t)
    const [x,,z]=at(i,0,-(width[j]+(width[j+1]-width[j])*(t-j)))
    return [x,z]
  })
  // Solve for two oblique grid axes. The last row of B's wedge is
  // only 1.4 m long. Forcing a square UV map there squeezes every pane.
  const [x,z]=ring[2],u=ring[3][0]-x,v=ring[3][1]-z
  const a=origin[0]-x,b=origin[1]-z
  const across=Math.round(Math.hypot(a,b)/1.51)
  const det=u*b-v*a
  const grid=([e,n]:Point):Point=>[
    ((e-x)*b-(n-z)*a)/det*cells,
    (u*(n-z)-v*(e-x))/det*across
  ]
  const returnWall=k==='B'?[inside[last],...ring.slice(end)]:[outside[last],...ring.slice(end+1)]
  return {inside,outside,panes,dist,grid,returnWall}
}

type Plan=ReturnType<typeof lightPlan>
function curb(m:Model,a:Point,b:Point,base:number,h:number,detail:boolean){
  m.quad(pos(a,base),pos(b,base),pos(b,h),pos(a,h),join,'metal')
  if(detail)m.beam(pos(a,h),pos(b,h),.094,.1,frameGrey)
}

function courtGlass(m:Model,plan:Plan,h:number,detail:boolean){
  const {inside,panes,grid}=plan
  const y=h+raised
  const n=panes.length-1
  for(let i=0;i<n;i++){
    const a=inside[i],b=panes[i],c=panes[i+1],d=inside[i+1]
    const uv:QuadUV=[...grid(a),...grid(b),...grid(c),...grid(d)]
    m.quad(pos(a,y),pos(b,y),pos(c,y),pos(d,y),0x698387,'skylight',uv)
  }
  curb(m,inside[0],panes[0],h-.448,y,detail)
  curb(m,panes[0],panes[n],h-.448,y,detail)
  curb(m,panes[n],inside[n],h-.448,y,detail)
}

function curvedLight(m:Model,plan:Plan,h:number,detail:boolean){
  const {inside,outside,dist}=plan
  const last=inside.length-1
  const y=h+raised
  const p=(i:number,t:number)=>pos(mix(inside[i],outside[i],t),y+4*camber*t*(1-t))
  const n=detail?4:2,scale=Math.round(dist[last]/1.246)/dist[last]
  for(let i=0;i<last;i++){
    curb(m,inside[i],inside[i+1],h-.448,y,detail)
    curb(m,outside[i+1],outside[i],h-.448,y,detail)
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n
      m.quad(p(i,a),p(i+1,a),p(i+1,b),p(i,b),0x92a9a8,'skylight',
        [dist[i]*scale,a*3,dist[i+1]*scale,b*3])
    }
  }
  for(const i of [0,last])for(let j=0;j<n;j++){
    const a=p(i,j/n),b=p(i,(j+1)/n)
    m.quad([a[0],h-.448,a[2]],[b[0],h-.448,b[2]],b,a,0x67767b,'metal')
    if(detail)m.beam(a,b,.092,.104,frameGrey)
  }
}

/** The masonry is slightly higher than the membrane inside it.
 * Leave the glazed sides free of a second continuous parapet. */
function parapet(m:Model,path:Ring,h:number,detail:boolean){
  const {strip}=ribbon(m,path)
  strip(h-.48,h+.046,.057,.057,0xc9c9c2,'plaster')
  strip(h+.046,h+.046,.069,-.222,cap)
  strip(h+.046,h-.427,-.21,-.21,0x8a8884,'plaster')
  if(!detail)return
  strip(h-.16,h-.098,-.214,-.214,edge)
  strip(h-.401,h-.401,-.21,-.59,0x5c5a55,'roof')
  strip(h-.393,h-.393,-.59,-.67,0xb9b6ac)
}

function deckSeams(m:Model,k:Wing,h:number,path:Ring,detail:boolean){
  const {q}=frame(path.at(-1)!,direction(path.at(-1)!,path[0]))
  const seam=(line:Ring,w:number,c:number)=>{
    const {strip}=ribbon(m,line.map(([x,z])=>q(x,z)))
    strip(h-.407,h-.407,-w/2,w/2,c)
  }
  if(k==='B'){
    seam([[-1.3,-.07],[-1.32,-9.28],[-.87,-16.28]],.137,0xbcb2a6)
    seam([[-1.12,-17.51],[-.54,-33.67],[11.1,-45.74],[31,-57.36],[39.2,-59.55]],.136,0xb4aaa0)
    seam([[3.72,-55.21],[13.61,-43.51]],.42,0x87523d)
    if(detail)seam([[3.44,-55.01],[13.32,-43.28]],.091,0xa9a499)
  }else if(k==='D'){
    seam([[.91,.26],[-1.3,-11.86],[3.29,-24.28],[15.98,-48.28]],.133,0xb7b2a7)
    if(detail)seam([[-7.43,-31.87],[4.12,-27.52]],.085,0xa39a91)
  }else{
    seam([[.34,.14],[.06,-12.41],[3.57,-30.71],[16.7,-43.8]],.144,0xaea69f)
  }
}

export function wingRoof(m:Model,ring:Ring,k:Wing,room:number,zRoom:number,h:number,detail:boolean){
  const plan=lightPlan(ring,k)
  courtGlass(m,plan,h,detail)
  curvedLight(m,plan,h,detail)
  const front=wall(m,ring.at(-1)!,ring[0])
  const path=plan.returnWall.concat([front.q(room,0),front.q(room,zRoom+.1)])
  parapet(m,path,h,detail)
  deckSeams(m,k,h,ring,detail)
}
