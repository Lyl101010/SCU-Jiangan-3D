import type {Point,Polygon,Ring} from '../core/types'
import {frame,type Model} from './api'
import {wingFrame as axis,length,direction} from './wingFrame'
import {entranceSteps,entryLevel} from './wingEntry'
import type {Wing} from './wingRoof'

const stations={
  D:[11.56,19.0,26.72,34.49,42.36,50.21,58.11,66.04,73.96,81.9],
  C:[81.9,89.93,98.08,106.52,114.64,122.78,130.79,138.97,147.25],
  B:[147.25,154.34,161.96,169.41,178,186.63,189.30]
}
export const arcadeBounds=(k:Wing)=>[stations[k][0],stations[k].at(-1)!]
const postHead=5.704,pane=6.166,frameHeight=5.643,radius=.137
const outer=(u:number)=>-35.129-.00138*(u-172.79)+.023*Math.max(0,172.79-u)
const edge=(u:number)=>outer(u)+.288
const lip=(u:number)=>outer(u)+.207
const rail=(u:number)=>-41.222-.0173*(u-172.68)+.0052*Math.max(0,172.68-u)
const {q,p}=axis

/** Cut the back rail at each contact with the surveyed wing. Some
 * classroom returns are less than four metres from the front row. */
function section(ring:Ring,start:number,end:number){
  const vertices=ring.map(axis.local)
  const breaks=new Set([start,end])
  const add=(u:number)=>{if(u>start+.0001&&u<end-.0001)breaks.add(u)}
  const edges:((u:number)=>number)[]=[]
  for(let i=0;i<vertices.length;i++){
    const [x,v]=vertices[i],[y,w]=vertices[(i+1)%vertices.length]
    if(Math.max(v,w)<-44||Math.abs(x-y)<.0001)continue
    if(v>rail(x))add(x)
    if(w>rail(y))add(y)
    const slope=(w-v)/(y-x)
    const at=(u:number)=>v+(u-x)*slope
    // The small offset picks up the projecting jamb rather than
    // allowing the glass canopy to disappear inside a window.
    const delta=(u:number)=>at(u)-rail(u)+.052
    const a=Math.min(x,y),b=Math.max(x,y)
    for(const [s,t] of [[a,Math.min(172.68,b)],[Math.max(172.68,a),b]]){
      if(t<=s)continue
      if(delta(t)*delta(s)<0)add(s-delta(s)*(t-s)/(delta(t)-delta(s)))
    }
    edges.push(u=>u<a-.00001||u>b+.00001?-1e4:at(u)+.052)
  }
  const back=(u:number)=>Math.max(rail(u),...edges.map(at=>at(u)))
  // Turn the canopy around the end of a wall in 18 cm, before
  // meeting its projecting corner. Do not span the entire next bay.
  for(const x of [...breaks]){
    for(const s of [-1,1]){
      if(back(x)-back(x+s*.0001)>.02)add(x+s*.18)
    }
    if(Math.abs(x-172.68)<.01)breaks.delete(x)
  }
  add(172.68)
  add(172.79)
  const points=Array.from(breaks).sort((a,b)=>a-b)
  const values=points.map(back)
  const rear=(x:number)=>{
    const j=points.findIndex(u=>u>=x)
    if(j<=0)return values[j===0?0:values.length-1]
    return values[j-1]+(values[j]-values[j-1])*(x-points[j-1])/(points[j]-points[j-1])
  }
  return {points,rear}
}

type Pier={x:number,z:number,shape:Polygon}
type Tie={a:Point,b:Point,shape:Polygon}

export function galleryPlan(ring:Ring,k:Wing){
  const xs=stations[k],[first,end]=arcadeBounds(k)
  const start=k==='D'?first-.282:first
  const {points,rear}=section(ring,start,end)
  const inside=points.map(x=>q(x,rear(x)))
  const front=points.map(x=>q(x,edge(x)))
  const outline:Polygon=[[...inside,...front.reverse()]]
  const columns:Pier[]=[],braces:Tie[]=[]
  const pier=(x:number,z:number)=>{
    const r=radius+.02
    const shape:Polygon=[[q(x-r,z-r),q(x+r,z-r),q(x+r,z+r),q(x-r,z+r)]]
    columns.push({x,z,shape})
  }
  const tie=(a:Point,b:Point)=>{
    const axis=frame(a,direction(a,b)).q
    const x=length(a,b)
    braces.push({a,b,shape:[[axis(0,-.041),axis(x,-.041),axis(x,.041),axis(0,.041)]]})
  }
  for(const x of xs.slice(0,-1)){
    pier(x,outer(x))
    // Where the canopy hits a building, bear on the wall. The rear
    // post next to B is beside a mullion, not over the sliding door.
    if((rear(x)<rail(x)+.038||x===178||x===169.41)&&x!==186.63)
      pier(x,rear(x)+.211)
  }
  if(k==='B'){
    tie(q(169.41,outer(169.41)),q(178,outer(178)))
    tie(q(169.41,rear(169.41)+.211),q(178,rear(178)+.211))
  }
  const base=points.map(x=>q(x,rear(x)-.119))
  const line=points.map(x=>q(x,lip(x)))
  if(k==='B'){
    // The B entrance continues the raised pavement at a small angle.
    const [a,,,d]=entranceSteps(ring)[0].plan[0]
    base.splice(points.indexOf(172.68),points.length,a)
    line.splice(points.indexOf(172.79),points.length,d)
  }
  // A boundary can round to the outside of *both* polygons in a
  // ray-crossing test. Bridge only the shared walking seams, without
  // adding coplanar faces to the rendered pavement.
  const joint=(a:Point,b:Point):Polygon=>{
    const {q}=frame(a,direction(a,b))
    const d=length(a,b)
    return [[q(0,-.001),q(d,-.001),q(d,.001),q(0,.001)]]
  }
  const joints:Polygon[]=[]
  if(k!=='D')joints.push(joint(base[0],line[0]))
  if(k==='B')joints.push(joint(base.at(-1)!,line.at(-1)!))
  const floor:Polygon=[[...base,...line.reverse()]]
  const steps:Polygon[]=[]
  for(const [a,b] of k==='D'?[[13.13,17.97],[36.62,41.53],[43.02,47.29],[67.27,72.75]]:
      k==='C'?[[103.43,105.74],[107.2,113.86],[131.7,138.2]]:[[148.14,153.51]]){
    steps.push([[q(a,lip(a)),q(b,lip(b)),q(b,lip(b)+.359),q(a,lip(a)+.359)]])
  }
  return {k,xs,points,rear,columns,braces,outline,floor,steps,joints}
}

export type Gallery=ReturnType<typeof galleryPlan>
export function galleryBarriers({columns,braces}:Gallery){
  return [...columns,...braces].map(o=>o.shape)
}
export function galleryVolumes(g:Gallery,add:(shape:Polygon,y:number,top:number)=>void){
  add(g.outline,frameHeight-.06,pane+.068)
  add(g.floor,0,entryLevel)
  for(const step of g.steps)add(step,0,.15)
  for(const shape of galleryBarriers(g))add(shape,0,postHead)
}

const iron=0x38464c,railGrey=0x687477,aluminium=0xa5aeb0
const seam=0x767167,finish=0xc8bba5

function plinth(m:Model,g:Gallery,detail:boolean){
  m.prism(g.floor,.022,entryLevel-.022,0xb0a090,'paving')
  for(const step of g.steps)m.prism(step,.026,.124,finish,'paving')
  const [first,last]=arcadeBounds(g.k)
  const x0=g.k==='D'?first-.282:first
  const end=g.k==='B'?172.79:last
  m.beam(p(x0,entryLevel+.003,lip(x0)-.015),p(end,entryLevel+.003,lip(end)-.015),.028,.009,0xd7cbbf)
  if(!detail)return
  for(let i=0;i<g.xs.length-1;i++){
    const a=g.xs[i],b=Math.min(end,g.xs[i+1])
    if(a>=end)break
    const n=Math.round((b-a)/.89)
    m.beam(p(a,.304,lip(a)-.456),p(b,.304,lip(b)-.456),.013,.006,seam)
    for(let j=0;j<n;j++){
      const x=a+(b-a)*j/n
      const v=lip(x)
      m.beam(p(x,.035,v+.002),p(x,.301,v+.002),.012,.011,seam)
      m.beam(p(x,.305,v-.042),p(x,.305,v-.45),.012,.007,seam)
    }
  }
}

/** The corridor changes depth at the last classroom corner. Use one
 * continuous texture scale so there is no burst of small cells there. */
function awning(m:Model,g:Gallery,detail:boolean){
  const {xs,points,rear}=g
  if(g.k==='D'){
    const a=points[0],b=xs[0]
    m.beam(p(a,5.882,outer(a)),p(b,5.882,outer(b)),.12,.373,iron)
    m.beam(p(a,6.123,outer(a)),p(b,6.123,outer(b)),.063,.087,railGrey)
    m.beam(p(a,6.096,edge(a)),p(a,6.096,rear(a)),.073,.127,railGrey)
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],x=rear(a),y=rear(b)
    const u=a/1.08,v=b/1.08
    m.quad(p(a,pane,x),p(a,pane,edge(a)),p(b,pane,edge(b)),p(b,pane,y),0xaecec4,'skylight',
      [u,(edge(a)-x)/1.52,u,0,v,0,v,(edge(b)-y)/1.52])
    m.beam(p(a,5.91,x+.067),p(b,5.91,y+.067),.132,.321,railGrey)
    if(detail)m.beam(p(a,5.747,x+.067),p(b,5.747,y+.067),.18,.044,iron)
  }
  const girder=(x:number,joint:boolean)=>{
    const z=outer(x),d=rear(x)
    m.beam(p(x,5.876,z),p(x,5.876,d),joint?.129:.104,.35,iron)
    if(!detail)return
    for(const y of [5.703,6.06])
      m.beam(p(x,y,z+.041),p(x,y,d+.032),joint?.205:.173,.039,railGrey)
    m.beam(p(x,pane-.06,d),p(x,pane-.06,z+.289),.058,.122,railGrey)
  }
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i]
    const along=(y:number,offset:number,w:number,h:number,c:number)=>
      m.beam(p(a,y,outer(a)+offset),p(b,y,outer(b)+offset),w,h,c)
    along(5.882,0,.12,.373,iron)
    along(pane-.027,.267,.06,.072,railGrey)
    if(detail){
      along(5.694,0,.242,.037,railGrey)
      along(6.066,0,.192,.034,railGrey)
    }
    girder(a,true)
    const count=b-a>6?2:1
    const r=(b-a)/count
    if(count===2)girder((a+b)/2,false)
    if(!detail)continue
    for(let j=0;j<count;j++){
      const n=Math.max(4,Math.round(r/.409))
      for(let k=1;k<n;k++){
        const x=a+(j+k/n)*r
        m.beam(p(x,6.039,rear(x)+.08),p(x,6.039,outer(x)+.06),.118,.103,0xbfc1b3)
        if(k%3===0)m.beam(p(x,6.099,outer(x)),p(x,6.099,edge(x)),.045,.116,iron)
      }
    }
    if(count!==2)continue
    const mid=.5*(a+b),v=(outer(mid)+rear(mid))*.5
    m.cylinder(p(mid,5.624,v),.053,.166,iron,'metal',.048,8)
    m.cylinder(p(mid,5.49,v),.177,.158,aluminium,'metal',.069,12)
    m.cylinder(p(mid,5.401,v),.159,.026,0xeee8cf,'lit',.168,12)
  }
  if(g.k==='B')girder(xs.at(-1)!,true)
}

/** Flanged steel posts and X rods occupy the same line in the high
 * and low models. The diagonals do not cross an entrance or stair. */
export function drawGallery(m:Model,g:Gallery,detail:boolean){
  plinth(m,g,detail)
  awning(m,g,detail)
  const foot=entryLevel,top=postHead
  for(const {x,z} of g.columns){
    m.cylinder(p(x,(foot+top)*.5,z),radius,top-foot,0x9eacb3,'metal',radius,detail?12:7)
    if(!detail)continue
    for(const y of [foot+.025,top-.023])m.cylinder(p(x,y,z),.188,.049,railGrey,'metal',.188,10)
    for(const s of [-1,1]){
      m.beam(p(x+s*.199,foot+.019,z),p(x+s*.111,foot+.229,z),.041,.046,aluminium)
      m.beam(p(x+s*.119,top-.187,z),p(x+s*.22,top-.044,z),.043,.063,railGrey)
    }
  }
  for(const {a,b} of g.braces){
    const [x,z]=axis.local(a),[u,v]=axis.local(b)
    for(const side of [-1,1]){
      const raise=side===1?top-.082:foot+.139
      const lower=top+foot+.057-raise
      m.beam(p(x+.084,raise,z+side*.033),p(u-.09,lower,v+side*.033),.047,.049,aluminium)
    }
  }
}
