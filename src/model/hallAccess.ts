import type {Point,Polygon} from '../core/types'
import {hallBay} from './auditoriumPlan'
import type {Guard,Pavement} from './wingLanding'
import type {Model} from './api'
import {wall} from './wingFrame'

const {p,q,local,sill}=hallBay
const left=10.32,right=14.91,depth=2.14,run=.406,n=5,end=depth+run*(n-1)
const start=15.34,foot=23.78,back=.205,inner=.446
const shrub=17.08
const rim=0xc4c4b9,steel=0xb4c0c2,joint=0x819092
const rect=(a:number,b:number,d:number,e:number):Polygon=>[[q(a,d),q(b,d),q(b,e),q(a,e)]]

/** The hall has its own threshold, above an already graded court. Blend
 * the five risers towards the actual foot of the stair at EACH end. */
export function hallAccess(grade:(a:Point)=>number){
  const tread=(x:number,i:number)=>sill+(grade(q(x,end))-sill)*(i/n)
  const low=grade(q(foot,depth)),high=grade(q(foot,back))
  // Exactly the same diagonal as the two rendered ramp triangles.
  const ramp=(x:number,d:number)=>{
    const t=(x-start)/(foot-start),v=(depth-d)/(depth-back)
    return sill+(low-sill)*t+(high-low)*Math.min(t,v)
  }
  const walks:Pavement[]=[
    {shape:rect(left,start,-.03,depth),at:()=>sill},
    {shape:rect(start,foot,back,depth),at:a=>ramp(...local(a))}
  ]
  for(let i=1;i<n;i++)walks.push({
    shape:rect(left,right,depth+(i-1)*run,depth+i*run),at:a=>tread(local(a)[0],i)
  })
  const guards:Guard[]=[]
  const rail=(a:number,b:number,d:number,e:number,top=sill+.964)=>{
    guards.push({shape:rect(a-.048,b+.048,d-.048,e+.048),top})
  }
  rail(left,left,.139,end+.037)
  rail(right,right,depth,end+.037)
  rail(right,foot,depth,depth)
  rail(start,foot,inner,inner)
  rail(8.31,left,end,end,1.43)
  guards.push({shape:rect(right+.05,shrub,depth+.054,end-.022),top:1.28})
  return {walks,guards,ramp,tread}
}

type Access=ReturnType<typeof hallAccess>
function landing(m:Model,{tread,ramp}:Access,detail:boolean){
  const f=wall(m,q(0,0),q(1,0))
  f.box(left,start,.03,sill,-.03,depth,0xb6b4ac,'paving')
  const row=(i:number,d:number,offset=0)=>{
    const at=(x:number)=>p(x,tread(x,i)+offset,d)
    return [at(left),at(right)]
  }
  for(let i=0;i<n;i++){
    const d=depth+i*run
    const [a,b]=row(i,d),[c,e]=row(i+1,d)
    m.quad(c,e,b,a,0x97958b,'stone')
    if(i){
      const [l,r]=row(i,d-run)
      m.quad(a,b,r,l,0xb7b3ab,'paving')
      for(const x of [left,right]){
        const y=tread(x,i)
        m.quad(p(x,.022,d-run),p(x,.022,d),p(x,y,d),p(x,y,d-run),0xaaa69d,'stone')
      }
    }
    if(!detail)continue
    const [l,r]=row(i,d+.004,-.043),[u,v]=row(i,d+.004,.004)
    const [g,h]=row(i,d-.069,.004)
    m.quad(l,r,v,u,rim,'stone')
    m.quad(u,v,h,g,rim,'stone')
    const [s,t]=row(i,d+.006,-.071)
    m.quad(s,t,r,l,0x625f59,'metal')
  }
  const edge=(x:number,d:number)=>p(x,ramp(x,d),d)
  const a=edge(start,depth),b=edge(foot,depth),c=edge(foot,back),d=edge(start,back)
  m.quad(a,b,c,d,0xc1c0b9,'paving')
  m.quad(p(start,.042,depth),p(foot,.042,depth),b,a,0xaaa797,'stone')
  m.quad(p(foot,.042,back),p(start,.042,back),d,c,0x9c978e,'stone')
  if(detail){
    for(let i=0;i<8;i++){
      const x=start+.41+i
      const mark=(t:number,z:number)=>p(t,ramp(t,z)+.003,z)
      m.quad(mark(x,depth),mark(x+.009,depth),mark(x+.009,back),mark(x,back),0x84817a,'stone')
    }
  }
}

/** A raised bed fits in the return between the two routes. The silver
 * rails follow both edges of the ramp and wrap the near end of the stair. */
export function buildHallAccess(m:Model,access:Access,detail:boolean){
  const {tread,ramp}=access
  landing(m,access,detail)
  type Post=[number,number,number] // x, y at foot, distance from wall
  const tubes=(path:Post[],skipFirst=false)=>{
    for(let i=0;i<path.length;i++){
      if(!i&&skipFirst)continue
      const [x,y,d]=path[i]
      const offset=y<.9?.037:.011
      m.cylinder(p(x,y+(.945-offset)*.5,d),.035,.945+offset,steel,'metal',.035,detail?8:5)
      if(detail)m.cylinder(p(x,y+.018,d),.074,.036,joint,'metal',.074,8)
      if(!i)continue
      const [a,b,e]=path[i-1]
      for(const h of detail?[.31,.602,.94]:[.52,.94]){
        const size=h>.8?.062:.033
        m.beam(p(a,b+h,e),p(x,y+h,d),size,size,steel)
      }
    }
  }
  for(const x of [left,right]){
    const side:Post[]=x===left?[[x,sill,.164]]:[]
    side.push([x,sill,depth],[x,tread(x,2),depth+run*2-.04],[x,tread(x,n),end+.034])
    if(x===left)side.push([8.31,.07,end+.034])
    tubes(side)
  }
  for(const d of [inner,depth]){
    const path:Post[]=d===depth?[[right,sill,depth]]:[]
    for(let i=0;i<=6;i++){
      const x=start+(foot-start)*i/6
      path.push([x,ramp(x,d),d])
    }
    tubes(path,d===depth)
  }
  const f=wall(m,q(0,0),q(1,0))
  const a=right+.07,b=shrub,c=depth+.066,e=end-.028
  f.box(a,b,.112,.559,c,e,0x898476)
  f.box(a-.009,b+.01,.558,.614,c-.008,e+.008,0xc5baac)
  f.box(a+.07,b-.07,.614,.623,c+.07,e-.07,0x514734)
  for(let i=0;i<6;i++){
    const x=a+.373+(i%3)*.664,d=c+.39+Math.floor(i/3)*.653
    m.cylinder(p(x,.82,d),.435,.404,i%2?0x435927:0x405c28,'foliage',.364,detail?8:5)
    if(detail)for(const s of [-1,1]){
      const shade=[0x5c7128,0x72843b,0x4d672a,0x677e37][(i*3+(s+1))%4]
      m.cylinder(p(x+.182*s,1.026+(i%3)*.028,d+.133*s),.24,.278,shade,'foliage',.158,6)
    }
  }
}
