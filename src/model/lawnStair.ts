/** The two offset corners below the library. The four flights meet along
 * mitres, with the same outer edge and height profile in both LODs. */
import raw from '../../data/lawn-steps.json'
import type {Point,Vec} from '../core/types'
import type {Model,Surface} from './api'

type Quad=[Vec,Vec,Vec,Vec]
type Patch=(corners:Quad,color:number,material:Surface)=>void
type Grade=(corners:Quad)=>void
const {width,run,rise,count,base,north,east,lawn,endE,endN}=raw
const outer=raw.outer as Point[]
const last=outer.length-1
const shift=([x,z]:Point,[a,b]:Point,d:number):Point=>[x+d*a,z+d*b]
const direction=outer.slice(1).map(([x,z],i):Point=>{
  const a=x-outer[i][0],b=z-outer[i][1],d=Math.hypot(a,b)
  return [a/d,b/d]
})
const normal=direction.map(([u,v]):Point=>[v,-u])
const cross=outer.map((_,i):Point=>{
  if(!i)return normal[0]
  if(i===last)return normal[i-1]
  const [x,z]=normal[i-1],[a,b]=normal[i]
  const span=1+x*a+z*b
  return [(x+a)/span,(z+b)/span]
})
const top=base+rise*count
const at=([x,z]:Point,y:number):Vec=>[x,y,z]
const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
function contour(d:number,start=north,end=east){
  const row=outer.map((v,i)=>shift(v,cross[i],d))
  row[0]=shift(row[0],direction[0],start)
  row[last]=shift(shift(outer[last-1],direction[last-1],end),cross[last],d)
  return row
}
const treads=Array.from({length:count+1},(_,i)=>contour(width+run*i))
const low=treads[0],high=treads[count]
// Include the wing seams on the approach too. No long edge relies
// on the rasterizer to hit a corner hiding in the middle of it.
function pavement(d:number,end:Point){
  const edge=contour(d)
  const front=contour(d,0)[0],back=contour(d,0,east+endE)[last]
  return [front,lerp(edge[0],front,.21),...edge,lerp(edge[last],back,.21),back,end]
}
const toe=pavement(0,outer[last])
const heel=pavement(width,raw.junction as Point)
const turf=contour(width+run*count+lawn,north-endN,east+endE)
const lip=high.map((a,i)=>lerp(a,turf[i],.21))
export const lawnPlan={toe,heel,low,high,treads,turf,lip}

function ribbon(a:Point[],y:number,b:Point[],z:number,i:number):Quad{
  return [at(a[i],y),at(a[i+1],y),at(b[i+1],z),at(b[i],z)]
}

export function lawnWalk(add:Patch,grade:Grade){
  for(let i=0;i+1<toe.length;i++)add(ribbon(toe,base,heel,base,i),0x8f8177,'paving')
  // The walking ramp starts half a tread before the first riser.
  // Match each visible stair at the middle of its horizontal face.
  const start=contour(width-.5*run)
  const finish=contour(width+run*(count-.5))
  for(let i=0;i<last;i++){
    grade(ribbon(start,base,finish,top,i))
    grade(ribbon(finish,top,high,top,i))
    add(ribbon(high,top,lip,top,i),0x87aa54,'grass')
    add(ribbon(lip,top,turf,.009,i),0x84a958,'grass')
  }
  // The lawn falls back onto the path beyond the last step. Preserve
  // the original connection to Knowledge Square and the hedge east of it.
  for(const [i,j,dir] of [[0,2,-1],[last,last+2,1]]){
    add([at(low[i],base),at(heel[j+dir],base),at(lip[i],top),at(high[i],top)],0x88aa57,'grass')
    add([at(heel[j+dir],base),at(heel[j+2*dir],base),at(turf[i],.009),at(lip[i],top)],0x83a754,'grass')
  }
}

export function lawnStone(m:Model,detail:boolean){
  const side=(a:Point,b:Point,y:number,h:number,c:number)=>
    m.quad(at(a,y),at(b,y),at(b,h),at(a,h),c,'stone')
  for(let i=0;i+1<toe.length;i++){
    side(toe[i],toe[i+1],-.01,base,0x706257)
    if(!detail)continue
    const a=lerp(toe[i],heel[i],.024),b=lerp(toe[i+1],heel[i+1],.024)
    m.beam(at(a,base+.003),at(b,base+.003),.098,.014,0xafa295,'stone')
  }
  side(heel[0],toe[0],-.01,base,0x706257)
  const j=heel.length-1
  side(heel[j],heel[j-1],-.01,base,0x706257)
  side(heel[j-1],heel[j-2],-.01,base,0x706257)
  side(heel[1],heel[0],-.01,base,0x706257)
  for(let k=0;k<count;k++){
    const y=base+rise*(k+1),a=treads[k],b=treads[k+1]
    // Cut a bevel into the tread. A separate strip centred on the
    // riser would overhang the entire width of the lower step.
    const nose=detail?a.map((pt,i)=>lerp(pt,b[i],.075)):a
    const face=detail?y-.013:y
    for(let i=0;i<last;i++){
      side(a[i],a[i+1],y-rise,face,0x77665c)
      if(detail)m.quad(...ribbon(a,face,nose,y,i),0xb6aa98,'stone')
      m.quad(...ribbon(nose,y,b,y,i),k%2?0x9c8d7c:0x958572,'stone')
      if(!detail)continue
      const along=(band:Point[],t:number)=>lerp(band[i],band[i+1],t)
      const d=Math.hypot(a[i+1][0]-a[i][0],a[i+1][1]-a[i][1])
      const slabs=Math.max(1,Math.round(d/2.53))
      for(let j=1;j<slabs;j++){
        const t=(j+.15*(k%2))/slabs
        const start=lerp(along(a,t),along(b,t),.086)
        const end=lerp(along(a,t),along(b,t),.982)
        m.beam(at(start,y+.003),at(end,y+.003),.014,.008,0x685d54,'stone')
      }
    }
    for(const i of [0,last])side(a[i],b[i],base,y,0x77665c)
  }
}
