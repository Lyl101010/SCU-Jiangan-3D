import type { Point } from '../core/types'
import type { Model } from './api'
import {floor,sectionHeight,sideStair,stairDeck,stairHead,stairRail,stairRuns,
  stairSoffit,stairToe,stairWall,swimFrame,swimYaw,terrace} from './swimPlan'

const [west,east,,lip]=sideStair
const {p}=swimFrame
const enamel=0xefece4,concrete=0xc7ccc6,steel=0xabbaba,glass=0x99bcc3
const thickness=.18
// Tuck the outside cheek under the rounded terrace cover at the last turn.
const edge=(v:number)=>west+.36*Math.max(0,Math.min(1,(v+9.08)/2.4))
const skirt=(v:number)=>west+.36*Math.max(0,Math.min(1,(v-lip)/(stairDeck-lip)))
const at=(line:Point[],v:number)=>floor+sectionHeight(line,v)

function shell(m:Model){
  const {base,u}=terrace
  m.quad(p(-u,base,lip),p(-u+.72,base,lip),p(-u+.72,base,stairDeck),
    p(-u,base,stairDeck),concrete,'metal')
  const stops=[...new Set([...stairSoffit,...stairWall].map(([v])=>v))].sort((a,b)=>a-b)
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i]
    const y=at(stairSoffit,a),z=at(stairSoffit,b)
    const hi=at(stairWall,a),end=at(stairWall,b)
    if(z>floor)m.quad(p(skirt(a),y,a),p(east,y,a),p(east,z,b),p(skirt(b),z,b),concrete,'plaster')
    for(const left of [true,false]){
      const x=left?skirt(a):east,u=left?skirt(b):east
      const r=left?edge(a):east,s=left?edge(b):east
      const dx=left?thickness:-thickness
      // Split both edges at every knot. The upper cap and bottom folds
      // do not start or finish at the same station on each landing.
      // Subdivide the one twisting panel along the return. On a single
      // broad quad the diagonal divides the highlights into two triangles.
      const slices=left&&Math.abs(s-r-(u-x))>.01?12:1
      const low=(f:number)=>p(x+(u-x)*f,y+(z-y)*f,a+(b-a)*f)
      const high=(f:number)=>p(r+(s-r)*f,hi+(end-hi)*f,a+(b-a)*f)
      for(let k=0;k<slices;k++){
        const f=k/slices,g=(k+1)/slices
        m.quad(low(f),low(g),high(g),high(f),enamel,'plaster')
      }
      m.quad(p(r,hi,a),p(s,end,b),p(s+dx,end,b),p(r+dx,hi,a),enamel,'metal')
      m.quad(p(r+dx,hi,a),p(s+dx,end,b),p(s+dx,z,b),p(r+dx,y,a),concrete,'plaster')
      if(i===1)m.quad(p(r,y,a),p(r,hi,a),p(r+dx,hi,a),p(r+dx,y,a),enamel,'metal')
    }
  }
}

function treads(m:Model,detail:boolean){
  const strip=(v:number,h:number,w:number,k:number,c:number)=>{
    const r=east-thickness
    m.quad(p(edge(v)+thickness,floor+h,v),p(edge(w)+thickness,floor+k,w),
      p(r,floor+k,w),p(r,floor+h,v),c,'stone')
  }
  for(const [i,run] of stairRuns.entries()){
    const {from,to,base,top,count}=run
    if(i)strip(stairRuns[i-1].to,base,from,base,0xc3c4b9)
    if(!detail){
      strip(from,base,to,top,0xcbc9be)
      continue
    }
    const rise=(top-base)/count,step=(to-from)/count
    for(let j=0;j<count;j++){
      const a=from+j*step,y=base+j*rise
      strip(a,y,a,y+rise,0xabaea7)
      strip(a,y+rise,a+.032,y+rise,0x989c98)
      strip(a+.032,y+rise,a+step,y+rise,0xd3d1c9)
    }
  }
}

// Inner cheek support inferred from the short inclined edge behind the
// planting bed. Keep the higher end of the last flight clear underneath.
function supports(m:Model){
  const corners=([x,u,a,b]:typeof stairToe,y:number)=>[p(x,y,a),p(u,y,a),p(u,y,b),p(x,y,b)]
  const root=corners(stairToe,floor),head=corners(stairHead,floor+2.772)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    m.quad(root[i],root[j],head[j],head[i],concrete,'plaster')
  }
  m.box(p(-37.32,floor+.434,-17.36),[1.28,.868,.34],concrete,swimYaw,'plaster')
}

function guards(m:Model,detail:boolean){
  // The last glass guard overlaps the existing long west rail by a post.
  for(const left of [true,false]){
    const x=(v:number)=>left?edge(v)+.09:east-.09
    for(let i=1;i<stairRail.length;i++){
      const [a,h]=stairRail[i-1],[b,k]=stairRail[i]
      const start=p(x(a),floor+h,a),end=p(x(b),floor+k,b)
      m.beam(start,end,.058,.057,steel)
      if(i===1||i>=6)m.quad(p(x(a),at(stairWall,a),a),p(x(b),at(stairWall,b),b),end,start,glass,'skylight')
      const count=detail?Math.ceil((b-a)/1.25):1
      for(let j=0;j<count;j++){
        const v=a+(b-a)*j/count
        m.beam(p(x(v),at(stairWall,v),v),p(x(v),at(stairRail,v),v),.045,.045,steel)
      }
    }
    const v=stairDeck
    m.beam(p(x(v),terrace.deck,v),p(x(v),floor+7.35,v),.059,.061,steel)
  }
  // Guard the cut in the return deck behind the stair.
  const x=east+.061,from=-terrace.v+.75,to=stairDeck
  const y=terrace.deck,h=y+1.03
  m.quad(p(x,y,from),p(x,y,to),p(x,h,to),p(x,h,from),glass,'skylight')
  m.beam(p(x,h,from),p(x,h,to),.079,.068,steel)
  m.beam(p(x,h,to),p(east-.09,h,to),.069,.061,steel)
  const count=detail?Math.ceil((to-from)/1.2):1
  for(let j=0;j<=count;j++){
    const v=from+(to-from)*j/count
    m.beam(p(x,y,v),p(x,h,v),.057,.05,steel)
  }
}

export function westStair(m:Model,detail:boolean){
  shell(m)
  treads(m,detail)
  supports(m)
  guards(m,detail)
}
