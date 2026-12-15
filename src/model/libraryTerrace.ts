/** The lakeside stair below the two stands of trees, distinct from the
 * stepped lawn at the south corner. Positions are in the library frame. */
import spec from '../../data/library-terrace.json'
import type {BankProfile,Polygon,Vec} from '../core/types'
import {frame,type Model} from './api'

const [e,n,s,c]=spec.axis
export const terraceYaw=Math.atan2(s,c)
export const terraceFrame=frame([e,n],terraceYaw)
const {local,p,q}=terraceFrame
export const {front,left,right,top,rise,runs,hedge,benches}=spec
const mid=(left+right)/2,width=left-right
export const stairs=runs.map((run,i)=>{
  const v=front+runs.slice(0,i).reduce((a,b)=>a+b,0)
  return {v,run,y:top-(runs.length-1-i)*rise}
})
export const last=stairs.at(-1)!.v+stairs.at(-1)!.run
const landing=stairs[2],benchV=landing.v+landing.run*.61
type Quad=[Vec,Vec,Vec,Vec]

/** The existing shore and high bank remain fixed. Lower only the soil
 * under the stone, inside the cut that scripts/geo/banks.py reserves.
 * Vertices 3..6 are across the same four local Z lines on each section. */
export function gradeTerrace(profile:BankProfile,i:number,row:Vec[]){
  if(profile.seed!==spec.bank||i<spec.rows[0]||i>spec.rows[1])return
  const [x,z,u,v,,,span]=profile.rows[i]
  const a=local([x,z]),b=local([u,v])
  const back=a[1]+(b[1]-a[1])*span/Math.hypot(u-x,v-z)
  if(Math.abs(last-back)>.008)throw Error('Unmatched terrace profile')
  const at=(depth:number,y:number)=>p(a[0]+(b[0]-a[0])*(depth-a[1])/(b[1]-a[1]),y,depth)
  row[2]=at((a[1]+front)*.5,-1.842)
  row[3]=at(front,stairs[0].y-.201)
  row[4]=at(landing.v+landing.run,landing.y-.169)
  row[5]=at(last-.48,top-.395)
}

export function inStair(x:number,z:number,pad=0){
  if(x< -238||x> -172||z< -23||z>48)return false
  const [u,v]=local([x,z])
  return u>=right-pad&&u<=left+pad&&v>=front-pad&&v<=last+pad
}

export function stairWalk(register:(a:Quad)=>void,obstacle:(o:Polygon)=>void){
  // Smooth the 18 cm rise across adjacent treads and keep both benches
  // level. Restrict the exception for below-grade walking to this stair.
  const ramp=(a:number,k:number,b:number,h:number)=>
    register([p(right,k,a),p(left,k,a),p(left,h,b),p(right,h,b)])
  for(const [i,{v,run,y}] of stairs.entries()){
    const first=i===0,end=i===stairs.length-1
    const r=.132
    if(!first)ramp(v,y-rise*.5,v+r,y)
    ramp(first?v:v+r,y,end?v+run:v+run-r,y)
    if(!end)ramp(v+run-r,y,v+run,y+rise*.5)
  }
  const block=(a:number,b:number,v:number,d:number)=>
    obstacle([[q(a,v-d),q(b,v-d),q(b,v+d),q(a,v+d)]])
  const [a,b,v,w]=hedge
  block(a,b,v,w*.5)
  for(const u of benches)block(u-.89,u+.89,benchV,.235)
}

function bench(m:Model,u:number,detail:boolean){
  const {y}=landing
  const box=(a:number,h:number,b:number,w:number,t:number,d:number,color:number,wood=false)=>
    m.box(p(u+a,y+h,benchV+b),[w,t,d],color,terraceYaw,wood?'wood':'metal')
  for(const a of [-.66,.66]){
    box(a,.045,0,.098,.082,.454,0x383734)
    box(a,.233,.023,.086,.374,.143,0x413f39)
    box(a,.408,0,.115,.056,.52,0x4c4640)
    if(detail){
      for(const side of [-1,1])m.beam(p(u+a,y+.155,benchV),p(u+a,y+.39,benchV+side*.179),.05,.052,0x393631,'metal')
    }
  }
  if(detail){
    for(let j=-2;j<=2;j++)
      box(0,.454,j*.106,1.824,.055,.095,j%2?0x936343:0xa77045,true)
    box(0,.194,.049,1.38,.062,.055,0x52453b)
  }else box(0,.454,0,1.824,.055,.513,0x926340,true)
}

export function libraryStair(m:Model,detail:boolean){
  for(const [i,{v,run,y}] of stairs.entries()){
    const color=i%2===0?0x917666:0x9b8370
    // Solid risers extend into the continuous bank. Keep the front and
    // side faces closed, even at the deepest part of the landing.
    const bottom=i<4?-1.77:-1.37
    m.box(p(mid,(y+bottom)*.5,v+(run+.022)*.5),[width,y-bottom,run-.022],color,terraceYaw,'stone')
    m.box(p(mid,y-.025,v+.017),[width,.055,.034],0xb9a28d,terraceYaw,'stone')
    if(!detail)continue
    m.box(p(mid,y-.071,v+.018),[width,.019,.011],0x594b41,terraceYaw,'stone')
    for(let a=right+.77+(i%2)*.647;a<left-.15;a+=1.298){
      m.box(p(a,y+.002,v+run/2),[.012,.006,run-.015],0x594e47,terraceYaw,'stone')
      m.box(p(a,y-.122,v+.018),[.012,.109,.009],0x6e5f53,terraceYaw,'stone')
    }
  }
  for(const u of benches)bench(m,u,detail)
  const [a,b,v,w]=hedge
  // A single connected, darker interior stays in the distant image and
  // in the reflection. Near shoots soften the top and both faces.
  const core=(h:number,y:number,d:number,color:number)=>
    m.box(p((a+b)/2,y,v),[b-a,h,d],color,terraceYaw,'foliage')
  core(.667,.272,w-.04,0x345021)
  core(.193,.696,w-.096,0x48682b)
  if(detail)core(.125,.087,w+.005,0x283f21)
}
