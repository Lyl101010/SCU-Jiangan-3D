import type {Campus,Vec} from '../core/types'
import {at,type Pass,type Site} from './placeFrame'
import {whiteWalks,whiteOrigin,whiteYaw,whiteLength as length,whitePlan as plan,whiteSpan as span,whitePost} from './whitePlan'

const stone=0xf4ede7,under=0xd7cabc,handrail=0xfaf3ec
const steel=0x9da6a7,dark=0x373d41,lit=0xffebc3

/** A triangular frame seen above the road, with three, two and one
 * luminaires hanging from the crossbars. Heights include the frame. */
function bridgeLamp(pass:Pass,f:Site,[u,v,ground,top]:number[]){
  const {p,barrier,beam,box}=f,{m,detail}=pass
  barrier(u,v,.38,.38)
  if(!m)return
  const side=Math.sign(v)
  const apex:Vec=[u,top-1.76,v]
  const tip=(t:number):Vec=>[u+.293*t,top,v-side*(.791+t*1.013)]
  m.cylinder(p(u,(ground+top)/2,v),.124,top-ground,steel,'metal',.069,detail?10:6)
  beam(apex,tip(-1),.083,steel)
  beam(apex,tip(1),.083,steel)
  beam(tip(-1),tip(1),.089,steel)
  m.cylinder(p(u,ground+.246,v),.17,.492,0x777e7d,'metal',.137,8)
  if(!detail){
    box(u,top-.268,v-.68*side,.451,.196,1.32,dark,'metal')
    box(u,top-.39,v-.68*side,.415,.05,1.23,lit,'lit')
    return
  }
  beam([u,top+.29,v],apex,.058,steel)
  for(let j=0;j<3;j++){
    const t=.86-j*.233,y=top-1.76*(1-t),dz=v-side*.791*t
    beam([u-.293*t,y,dz+1.013*t*side],[u+.293*t,y,dz-1.013*t*side],.046,steel)
    for(let i=j-2;i<=2-j;i+=2){
      const a=u+i*.063,z=dz-side*i*.223
      box(a,y-.054,z,.448,.152,.359,dark,'metal')
      box(a,y-.144,z,.411,.04,.319,lit,'lit')
    }
  }
}

function pavement({m,detail}:Pass,f:Site){
  if(!m)return
  const {p}=f
  for(const [side,path] of whiteWalks.entries()){
    const left=side?plan.kerb[1]:plan.rail[0],right=side?plan.rail[1]:plan.kerb[0]
    const {lane,redWidth,stripeGap}=plan
    const {length:n}=path
    const a=lane-redWidth/2,b=lane+redWidth/2
    // Disjoint strips instead of successive coplanar coats of paint.
    // Narrow all of them together when meeting the old curb at each end.
    const strips=side?[
      [left,0x656569],[left+.216,0xd3c7af],[a,0xbf6353],[a+.179,0xb45258],
      [lane-stripeGap/2-.042,0xfff9ed],[lane-stripeGap/2+.042,0xb45258],
      [lane+stripeGap/2-.042,0xfff9ed],[lane+stripeGap/2+.042,0xb45258],
      [b-.179,0xbf6353],[b,0xd3c7af],[right,0]
    ]:[[left,0xd3c7af],[right-.216,0x656569],[right,0]]
    for(let k=1;k<n;k++){
      const [x,l0,r0,h0]=path[k-1],[u,l1,r1,h1]=path[k]
      const across=(v:number,l:number,r:number)=>l+(v-left)/(right-left)*(r-l)
      for(let i=1;i<strips.length;i++){
        const [c,color]=strips[i-1],d=strips[i][0]
        m.quad(p(x,h0,across(d,l0,r0)),p(u,h1,across(d,l1,r1)),
          p(u,h1,across(c,l1,r1)),p(x,h0,across(c,l0,r0)),color,'plaster',[x,d,u,c])
      }
      // The side trim also closes the bent approaches over grass.
      for(const [v,w] of [[l0,l1],[r0,r1]]){
        m.quad(p(x,.008,v),p(u,.008,w),p(u,h1,w),p(x,h0,v),0x756e61,'plaster')
      }
    }
  }
  if(detail)for(const edge of plan.kerb)for(let j=0;j<11;j++){
    const x=5.43+j*(length-10.86)/10
    f.box(x,.242,edge+Math.sign(edge)*.077,.57,.046,.107,dark,'metal')
    f.box(x,.269,edge+Math.sign(edge)*.072,.511,.014,.066,lit,'lit')
  }
}

function parapet({m,detail}:Pass,f:Site,z:number){
  const {box,barrier,p}=f
  const mid=length/2,s=Math.sign(z),run=length-2*plan.inset
  barrier(mid,z,length,.574,1.417)
  if(!m)return
  box(mid,(.125+plan.coping)/2,z,length,plan.coping-.125,.574,stone,'plaster')
  box(mid,.748,z,run,.634,.144,stone,'plaster')
  box(mid,1.316,z,run,.163,.192,handrail,'plaster')
  if(detail){
    box(mid,.465,z,run,.068,.269,under,'plaster')
    box(mid,.514,z,run,.041,.214,handrail,'plaster')
    box(mid,1.046,z,run,.057,.18,handrail,'plaster')
    box(mid,1.231,z,run,.038,.205,under,'plaster')
  }
  // The far railing drops in steps before the approach walkway turns.
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const w=plan.inset/4,u=(j+.5)*w,h=.144+.208*j
    const x=side<0?u:length-u
    box(x,plan.coping+h/2,z,w,h,.212,stone,'plaster')
    if(detail)box(x,plan.coping+h+.028,z,w,.056,.248,handrail,'plaster')
  }
  for(let i=0;i<=plan.posts;i++){
    const x=whitePost(i)
    box(x,.921,z,.206,.98,.223,handrail,'plaster')
    if(detail){
      box(x,.492,z,.241,.119,.264,stone,'plaster')
      box(x,1.398,z,.246,.074,.262,stone,'plaster')
      m.cylinder(p(x,1.575,z),.102,.28,stone,'plaster',.101,12)
      m.cylinder(p(x,plan.top-.009,z),.103,.018,handrail,'plaster',.093,12)
    }else box(x,(plan.top+1.411)/2,z,.192,plan.top-1.411,.194,stone,'plaster')
    if(i===plan.posts)continue
    const c=x+span/2
    for(const off of [-.54,0,.54]){
      // Scalloped shoulders visible through the gap in the stonework.
      box(c+off,1.148,z,.115,.19,.119,stone,'plaster')
      if(detail){
        box(c+off,1.191,z,.174,.079,.146,handrail,'plaster')
        box(c+off,1.144,z,.15,.054,.132,stone,'plaster')
      }
    }
    if(!detail)continue
    box(c,.778,z-s*.076,span-.25,.442,.021,under,'plaster')
    box(c,.778,z-s*.089,span-.288,.403,.012,stone,'plaster')
  }
}

export function white(pass:Pass,data:Campus){
  if(!data.ways.some(w=>w.id===plan.way))return
  const f=at(pass,whiteOrigin,whiteYaw)
  pavement(pass,f)
  for(const z of plan.rail)parapet(pass,f,z)
  for(const lamp of plan.lamps)bridgeLamp(pass,f,lamp)
}
