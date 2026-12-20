import spec from '../../data/east-entrance.json'
import type {Polygon} from '../core/types'
import type {Surface} from './api'
import {gateYaw,eastGateCenter} from './axialPlan'
import {at,type Pass,type Site} from './placeFrame'
import {entryGarden} from './entryGarden'
import {stoneBall} from './stoneBall'

const {wall:w,panel,stones,paving}=spec
const steel=0x454a4a,ink=0x272b2c,alloy=0xabaca5
const stone=0xefe1c9,lower=0xc6b49b

// Both wings use unsigned dimensions measured out from the avenue.
// Emit the same physical surfaces for walking and for the orbit camera.
function wing(pass:Pass,f:Site,side:number){
  const box=(l:number,r:number,b:number,t:number,a:number,z:number,c:number,s:Surface='metal',solid=false)=>
    f.box(side*(l+r)/2,(b+t)/2,(a+z)/2,r-l,t-b,z-a,c,s,solid)
  const above=(l:number,r:number,b:number,t:number,a:number,z:number)=>{
    f.volume(side*(l+r)/2,(a+z)/2,r-l,z-a,b,t)
  }
  const p=(u:number,y:number,v:number)=>f.p(u*side,y,v)
  const solid=(l:number,r:number,a:number,z:number,t:number)=>f.barrier(side*(l+r)/2,(a+z)/2,r-l,z-a,t)
  return {box,above,solid,p,side,...pass}
}
type Wing=ReturnType<typeof wing>

function shelter(g:Wing,d:(typeof spec.pavilions)[number]){
  const {box,above,p,side,m,detail}=g
  const {axis:x,near:a,far:z,height:t}=d
  const {post:r,outer:y}=panel
  const i=x+r,o=y-r
  const front=z-r,back=a+r
  // Flat zinc fascia with the ribs stopping just short of the drip.
  box(x,y,t-.098,t,a,z,steel)
  above(x,y,t-.2,t,a,z)
  const tubes=[back,front]
  for(const u of [i,o])for(const v of tubes)
    box(u-r/2,u+r/2,paving,t-.097,v-r/2,v+r/2,steel,'metal',true)

  const step=x-1.19
  box(step,i-.057,paving-.04,.229,a-.4,z+.47,0x878687,'stone',true)
  // Keep the virtual walk-through open, including the two side passages.
  // Narrow dividers and their glass infill stop short of either end.
  const mid=(front+back)*.5
  for(const u of [i+panel.inset,(i+o)*.5,o-panel.inset]){
    const lo=mid-1.3,hi=mid+1.24
    box(u-.113,u+.113,.079,.23,lo,hi,steel)
    for(const v of [lo+.117,hi-.117])
      box(u-.11,u+.11,.068,1.18,v-.117,v+.117,alloy)
    box(u-.111,u+.111,1.031,1.107,lo+.22,hi-.22,alloy)
    box(u-.077,u+.077,.224,1.04,lo+.233,hi-.233,0x769194,'skylight')
    if(detail)for(const v of [lo+.117,hi-.117])
      box(u-.116,u+.116,1.179,1.216,v-.121,v+.121,ink)
    g.solid(u-.114,u+.114,lo,hi,1.22)
  }

  // High transoms are transparent even in the far model.
  const sill=2.085
  above(i-.035,i+.035,sill,t,back,front)
  for(const s of [-1,1]){
    const u=step+.57,v=s>0?z-1.49:a+1.49,l=s>0?z-.36:a+.36
    above(u-.275,u+.275,.229,1.633,v-.326,v+.326)
    above(i+.255,i+1.605,3.265,3.879,l-.042,l+.042)
  }
  if(!m)return
  m.quad(p(i,sill,back),p(i,sill,front),p(i,t-.118,front),p(i,t-.118,back),0x5d878e,'skylight')
  for(const h of [sill,t-.161])box(i-.042,i+.042,h-.041,h+.041,back,front,steel)
  for(let j=0;j<=6;j++){
    const v=back+(front-back)*j/6
    if(j>0&&j<6)box(i-.034,i+.034,sill,t-.116,v-.029,v+.029,steel)
    box(i,o,t-.199,t-.085,v-.044,v+.044,ink)
  }
  for(let j=1;j<=2;j++){
    const u=x+(y-x)*j/3
    box(u-.04,u+.04,t-.173,t-.091,back,front,steel)
    if(detail)for(const v of [mid-1.49,mid+1.49])
      box(u-.14,u+.14,t-.122,t-.097,v-.357,v+.357,0xd5d9c9,'opal')
  }
  for(const s of [-1,1]){
    const sign=i+.93,v=s>0?z-.36:a+.36,b=3.265,h=3.879
    box(sign-.675,sign+.675,b,h,v-.042,v+.042,0x0f2d7d)
    const u=step+.57,k=s>0?z-1.49:a+1.49
    box(u-.255,u+.255,.23,1.56,k-.3,k+.3,0xed9808)
    box(u-.275,u+.275,1.56,1.633,k-.326,k+.326,steel)
    if(!detail)continue
    for(const dir of [-1,1]){
      const rod=sign+dir*.393
      box(rod-.012,rod+.012,h,t-.084,v-.012,v+.012,alloy)
    }
    m.sign(side>0?'出校通道':'进校通道',p(sign,(b+h)*.5,v+s*.05),
      1.16,.355,gateYaw+(s>0?0:Math.PI),0xf1f6ff,'sans-serif',0,.67)
    const row=s>0?z+.23:a-.16
    for(const j of [-1,0,1]){
      const post=u+j*.394
      m.cylinder(p(post,.547,row),.079,.642,ink,'metal',.079,9)
      for(const cy of [.367,.679])
        m.cylinder(p(post,cy,row),.081,.128,0xe6bc32,'metal',.081,9)
    }
  }
}

function flank(g:Wing){
  const {box,above,detail,p,m}=g
  const {edge,turn,front,rear,height:h,end,lip,base,back,tail,face,crown,bed,border}=w
  // The return projects beyond the wall with the medallion.
  box(edge,turn,-.036,h,rear,front,stone,'gateAshlar',true)
  box(turn,end,-.034,h,rear+.001,lip,stone,'gateAshlar',true)
  box(end,tail,-.035,base,back,face+.41,lower,'gateAshlar',true)
  if(m){
    // Two narrow glazed returns separated by a recessed fluted panel.
    const a=panel.stoneA,b=panel.stoneB,z=panel.window
    for(const [l,r] of [[rear,a],[z,front]]){
      box(edge-.057,edge,.42,4.05,l,r,0x60848a,'darkGlass')
      for(const u of [l+.028,r-.028,(l+r)/2])
        box(edge-.113,edge,.414,4.06,u-.028,u+.028,steel)
      for(const y of [.424,1.61,2.84,4.012])box(edge-.122,edge,y-.034,y+.034,l,r,steel)
      box(edge-.094,edge,-.026,.396,l,r,lower,'gateAshlar')
    }
    box(edge-.046,edge,.077,4.036,a,b,0x373837)
    for(const v of [a+.055,b-.055])box(edge-.14,edge,.068,4.046,v-.055,v+.055,lower,'metal')
    for(const y of [.426,1.186,2.952,4.013])box(edge-.137,edge,y-.049,y+.049,a,b,alloy)
    if(detail)for(let j=1;j<=20;j++){
      const v=a+.066+(b-a-.132)*j/21
      box(edge-.124,edge-.046,.27,4.039,v-.021,v+.021,0x989489)
    }
  }
  // Recesses are real, with separately projecting lintels and jambs.
  let previous=end
  for(const [l,r] of [...w.bays,[tail,tail]]){
    box(previous,l,base,bed,back,face-.08,lower,'gateAshlar',true)
    box(previous,l,bed,crown-.92,back,back+.41,stone,'gateAshlar',true)
    if(l===tail)break
    const depth=face-w.recess
    box(l,r,base,crown,back,depth,0xdfcdb1,'gateAshlar',true)
    for(const u of [l,r-border])box(u,u+border,base,crown,depth,face,stone,'gateAshlar',true)
    box(l+border,r-border,crown-border,crown,depth,face,stone,'gateAshlar')
    above(l+border,r-border,crown-border,crown,depth,face)
    if(detail&&m){
      box(l+border,r-border,base,base+.46,depth,depth+.034,lower,'gateAshlar')
      box(l+border,r-border,crown-border-.032,crown-border,depth,face-.024,0xdac9b3,'stone')
    }
    previous=r
  }
  if(!m)return
  box(edge,turn,.04,.456,front,front+.028,lower,'gateAshlar')
  box(edge-.008,end+.008,h,h+.027,rear-.015,front+.019,0xe4d7be,'stone')
  // Two plain raised concentric rings stand in for the unseen relief.
  const at=(a:number,r:number,d:number)=>p(11.31+r*Math.cos(a),3.55+r*Math.sin(a),front+d)
  const n=detail?40:12
  const rings=detail?[[.001,.293,.097,.097],[.293,.326,.097,.125],[.326,.354,.125,.098],
    [.354,.469,.098,.098],[.469,.487,.098,.141],[.487,.508,.141,.128],[.508,.508,.128,.003]]:
    [[.001,.501,.096,.096],[.501,.501,.096,.004]]
  for(const [r0,r1,d0,d1] of rings)for(let j=0;j<n;j++){
    const a=Math.PI*2*j/n,b=Math.PI*2*(j+1)/n
    m.quad(at(a,r0,d0),at(a,r1,d1),at(b,r1,d1),at(b,r0,d0),r0>.46||d1>.1?0x958059:0x615440,'metal')
  }
}

export function eastEntry(pass:Pass){
  const f=at(pass,eastGateCenter,gateYaw)
  for(const d of spec.pavilions){
    const g=wing(pass,f,d.side)
    shelter(g,d)
    flank(g)
  }
  entryGarden(pass,f)
  const y=paving+stones.lift
  for(const [u,v] of [...stones.left,...stones.right]){
    if(pass.m){
      pass.m.cylinder(f.p(u,paving+stones.lift/2,v),.362,stones.lift,lower,'stone',.338,12)
      stoneBall(pass.m,f.p(u,y,v),pass.detail)
    }
    if(pass.volume||pass.obstacles){
      const shape:Polygon=[Array.from({length:12},(_,i)=>f.q(u+.362*Math.cos(Math.PI*i/6),v+.362*Math.sin(Math.PI*i/6)))]
      pass.obstacles?.push(shape)
      pass.volume?.(shape,0,y+.615)
    }
  }
}
export function entryBarriers(){
  const obstacles:Polygon[]=[]
  eastEntry({detail:false,obstacles})
  return obstacles
}
