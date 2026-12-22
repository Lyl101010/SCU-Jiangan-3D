import type { Building } from '../core/types'
import { frame,type Model,type Surface } from './api'
import { floor,lower,terrace,roof,entry,entranceTop,piers,pierWidth,pierEdge,
  swimFrame,swimYaw,sideStair } from './swimPlan'
import {sportsMast,sportsMasts} from './sportsLamp'
import { swimGarden } from './swimGarden'

const pearl=0xf1f1eb, chalk=0xdfe3e0, blue=0x739bad, steel=0xb5c3c3, vent=0x46575d
const oxide=[0x955c50,0x975749,0x975b4e,0x955446,0x904f45,0x9c5b50]
const {p,q}=swimFrame
const {base,deck}=terrace
const rail=deck+1.03

function elevation(m:Model,side:number) {
  const yaw=swimYaw+side*Math.PI/2
  const {p}=frame([507.2,-178.39],yaw)
  const panel=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  return {p,panel,yaw}
}

// Unfold the four sides with x going right and z towards the visitor.
// The lower return is interrupted by the open stair in the west corner.
function mouldings(m:Model,side:number,h:number,detail:boolean){
  const {p,panel}=elevation(m,side)
  const [w,d]=side%2?[roof.z,roof.x]:[roof.x,roof.z]
  const [rw,rd]=side%2?[roof.v,roof.u]:[roof.u,roof.v]
  const [tw,td]=side%2?[terrace.v,terrace.u]:[terrace.u,terrace.v]
  const start=side===3?sideStair[3]:-tw,end=side===2?-sideStair[1]:tw
  const sections=detail?8:3
  type Curve=(t:number)=>[number,number,number,number]
  const sweep=(profile:Curve,spacing:number)=>{
    const [first,last]=profile(Math.PI/4)
    const n=Math.round((last-first)/spacing)
    for(let i=0;i<sections;i++){
      const [a,b,y,z]=profile(i*Math.PI*.5/sections)
      const [c,e,v,f]=profile((i+1)*Math.PI*.5/sections)
      m.quad(p(a,y,z),p(b,y,z),p(e,v,f),p(c,v,f),pearl,'metal')
      if(detail){
        for(let j=1;j<n;j++){
          // Keep fixed panel seams on each strip of the curved cladding.
          const t=j/n
          const x=a+(b-a)*t,u=c+(e-c)*t
          m.quad(p(x-.012,y-.008,z+.012),p(x+.012,y-.008,z+.012),
            p(u+.012,v-.008,f+.012),p(u-.012,v-.008,f+.012),0xb2bcb9,'metal')
        }
      }
    }
  }
  sweep(t=>{
    const co=Math.cos(t),si=Math.sin(t)
    const a=w+(rw-w)*si
    return [-a,a,h-.092-1.668*co,d+(rd-d)*si]
  },2.22)
  panel(0,h-.055,rd,2*rw,.109,.08,chalk)
  sweep(t=>{
    const a=.66*(1-Math.cos(t))
    return [start+(side===3?0:a),end-(side===2?0:a),base+(deck-base)*Math.sin(t),td-a]
  },1.56)
  const x=(end+start)/2,span=end-start
  panel(x,base-.042,td,span,.086,.078,0x9ba5a4)
  panel(x,base-.112,td-.12,span,.068,.065,chalk)
  // Smooth the departure of the stair-side rail from the long return.
  const a=side===3?start:start+.75,b=side===2?end:end-.75
  const line=td-.75
  m.quad(p(a,deck,line),p(b,deck,line),p(b,rail,line),p(a,rail,line),0x99bcc3,'skylight')
  panel((a+b)/2,rail,td-.75,b-a+.07,.069,.097,steel)
  if(detail){
    const n=Math.round((b-a)/1.16)
    for(let i=0;i<n;i++){
      const u=a+i*(b-a)/n
      panel(u,deck+.51,td-.75,.055,1.035,.088,pearl)
      panel(u,deck+.34,td-.699,.099,.62,.059,steel)
    }
  }
}

// Heights read at intervals in the rectified facade. The recesses climb
// towards the end walls. Only the front and west elevations are in view.
const frontSlots=[
  [[10.46,9.68,9.61,10.12,11.56,13.73,15.40,15.68],[.32,.41,.49,.39,.32,.12,0,0]],
  [[12.85,13.11,14.03,15.05,15.5,15.68,15.68,15.68],[.33,.44,.45,.39,.19,0,0,0]]
]
const sideSlots=[
  [[10.42,9.48,8.86,8.81,9.19,9.36,9.95,11.37],[.37,.28,.14,.11,.06,.08,.20,.34]],
  [[12.95,11.84,11.37,11.32,11.85,13.32,14.83,15.60],[.38,.31,.21,.14,.11,.15,.16,0]]
]
function interpolate(values:number[],t:number){
  const u=t*(values.length-1),i=Math.min(values.length-2,Math.floor(u))
  return values[i]+(values[i+1]-values[i])*(u-i)
}
function blades(m:Model,side:number,h:number,detail:boolean){
  const {panel,p}=elevation(m,side)
  const [w,d]=side%2?[roof.z,roof.x]:[roof.x,roof.z]
  const n=side%2?60:80,spacing=2*w/n
  const eave=h-1.76,top=eave-.8
  const slots=side%2?sideSlots:frontSlots
  const piece=(x:number,start:number,end:number,depth:number,c:number,width=.147)=>{
    if(end-start>.025)panel(x,(start+end)/2,d+depth/2,width,end-start,depth,c)
  }
  // Horizontal joints remain visible behind the gaps in the near mesh.
  if(detail){
    for(const y of [8.06,9.96,11.82,13.5,15.46])
      panel(0,y,d+.03,2*w,.041,.066,0x3a535e)
    panel(0,eave-.06,d+.03,2*w,.126,.1,0x213843)
  }
  for(let i=0;i<n;i++){
    const x=-w+spacing*(i+.65),t=side===3?1-i/(n-1):i/(n-1)
    const color=oxide[(i+side)%oxide.length]
    if(!detail){
      piece(x,deck,top,.67,color,.168)
      continue
    }
    let bottom=deck
    for(const [centres,spans] of slots){
      const at=interpolate(centres,t),span=interpolate(spans,t)
      if(span<.035||at-span>=top)continue
      const low=Math.min(top,Math.max(bottom,at-span)),high=Math.min(top,at+span)
      piece(x,bottom,low,.81,color)
      piece(x,low,high,.285,color)
      bottom=high
    }
    piece(x,bottom,top,.81,color)
    piece(x,top,eave,.165,pearl,.069)
    panel(x,(eave+deck)/2,d+.012,.068,eave-deck,.055,0x293c46)
    // Tilted transom windows behind the screen. Frame and projecting
    // pane share their hinge line. Leave the return corners clear.
    if((side===0&&[4,5,29,30,31,32,33,34,35].includes(i))||(side===3&&i===19)){
      const a=x+.08,b=x+spacing-.08
      const corners=[p(a,11.31,d+.633),p(b,11.31,d+.633),
        p(b,11.91,d+.06),p(a,11.91,d+.06)]
      m.quad(corners[0],corners[1],corners[2],corners[3],0x315969,'glass')
      for(let j=0;j<4;j++)m.beam(corners[j],corners[(j+1)%4],.038,.05,steel)
    }
    if(i%11===8)panel(x-spacing/2,(deck+11.82)/2,d+.004,spacing-.14,11.78-deck,.018,0x86a6b6,'lit')
  }
}

function groundFloor(m:Model,side:number,detail:boolean) {
  const {left,right,front,rear}=lower
  const {panel,p,yaw}=elevation(m,side)
  const [a,b,d,n]=[[left,right,front,14],[-front,-rear,right,12],
    [-right,-left,-rear,14],[rear,front,-left,12]][side]
  const w=b-a,cx=(a+b)/2,pitch=w/n
  const header=floor+3.56
  panel(cx,(base+header)/2,d+.049,w,base-header,.113,vent)
  panel(cx,.259,d+.083,w,.33,.187,0xbfc1bc,'stone')
  if(detail){
    for(let k=0;k<9;k++){
      const y=header+.057+k*.142
      panel(cx,y,d+.14,w,.087,.107,chalk)
    }
    panel(cx,header,d+.165,w,.088,.158,pearl)
  }
  for(let i=0;i<=n;i++){
    const x=a+i*pitch
    if(side===0&&i===7)continue
    const major=i%2===0,weight=major?.83:.51
    if(major||detail){
      panel(x,(base+floor)/2,d+.079,weight,base-floor,.504,pearl,'plaster')
      if(detail){
        for(let j=1;j<8;j++)panel(x,floor+j*.605,d+.333,weight,.013,.011,0xb2b9b7)
      }
    }
    if(i===n||(side===0&&i===6))continue
    const sideDoor=side===3&&i===10
    const middle=x+pitch/2
    if(!detail&&!sideDoor)continue
    if(sideDoor){
      panel(middle,1.84,d+.19,pitch-.56,3.485,.061,0x46667c,'lit')
      panel(middle,4.14,d+.205,1.23,.57,.067,0x324145)
      m.sign('B1',p(middle,4.14,d+.247),.78,.593,yaw,pearl,'sans-serif')
    }else if((i+3*side)%5===2){
      panel(middle,1.998,d+.02,pitch-.52,3.15,.048,0x789da9,'lit')
    }
    const height=sideDoor?3.53:3.214
    const face=sideDoor?d+.245:d+.119
    for(const y of (sideDoor?[2.793]:[1.07,2.793]))
      panel(middle,y,face,pitch,.076,.115,pearl)
    const panes=sideDoor?4:3
    for(let j=1;j<panes;j++){
      const sx=x+.32+(pitch-.64)*j/panes
      panel(sx,header-height/2,face,.075,height,.102,pearl)
    }
    if(sideDoor){
      for(const offset of [-.12,.12])
        panel(middle+offset,1.514,face+.18,.036,.682,.052,steel)
    }
  }
}

function swimDoors(m:Model,detail:boolean){
  const {panel}=elevation(m,0)
  const {x,half,foot,rise,run,count,rails}=entry
  const door=lower.front+.25,lintel=floor+3.63
  const arch=(u:number,z:number)=>p(x+12.17*u,floor+8.29-1.59*u*u,z)
  const parts=detail?28:10,plane=lower.front-1.1
  for(let i=0;i<parts;i++){
    const a=2*i/parts-1,b=2*(i+1)/parts-1
    const l=arch(a,plane),r=arch(b,plane)
    const bottom=p(x+12.17*a,deck,plane)
    m.beam(l,r,1.96,.178,pearl)
    m.quad(bottom,p(x+12.17*b,deck,plane),r,l,0x7e9ea9,'glass')
    if(detail)m.beam(bottom,l,.072,.068,pearl)
  }

  // The projecting canopy shades the actual entrance in the wall below.
  panel(x,(entranceTop+lintel)/2,door,8.16,lintel-entranceTop,.11,0x455f6e,'lit')
  panel(x,lintel,door+1.25,10.19,.134,2.91,pearl)
  panel(x,2.921,door+.09,8.21,.095,.108,pearl)
  panel(x,entranceTop+.075,door+.09,8.21,.14,.116,steel)
  for(let i=-4;i<=4;i++){
    const u=x+1.02*i
    panel(u,(lintel+entranceTop)/2,door+.08,.086,lintel-entranceTop,.143,pearl)
    if(detail&&i<4){
      panel(u+.51,1.988,door+.121,.216,.089,.023,0xe2d0bc)
      if(Math.abs(i)%2===1)for(const offset of [-.107,.107]){
        panel(u+offset,1.864,door+.201,.046,.649,.04,steel)
        for(const dy of [-.258,.258])panel(u+offset,1.864+dy,door+.155,.044,.039,.105,steel)
      }
    }
  }
  if(detail){
    for(const offset of [-4.1,-2.05,0,2.05,4.1]){
      panel(x+offset,lintel-.099,door+1.277,.077,.092,2.87,steel)
      panel(x+offset,lintel-.136,door+2.033,.565,.046,.18,0xffe7be,'lit')
    }
  }
  for(let i=0;i<count;i++){
    const edge=foot-i*run,height=floor+rise*(i+1),length=edge-lower.front
    panel(x,(height+.072)/2,edge-length/2,2*half,height-.072,length,0xd5d5cc,'stone')
    if(detail){
      panel(x,height-.019,edge+.015,2*half,.036,.036,0xadb0ab)
      for(let j=-3;j<=3;j++)
        panel(x+j*1.36,height+.002,edge-.14,.011,.006,.27,0x9b9f9b)
    }
  }
  for(const offset of rails){
    const u=x+offset, shoulder=foot-(count-1)*run
    const posts=[[door+.45,entranceTop],[shoulder,entranceTop],[foot,floor+rise]]
    for(const [z,level] of posts)
      panel(u,level+.445,z,.068,.896,.069,steel)
    for(const dy of detail?[.267,.47,.672,.896]:[.896]){
      for(let j=1;j<posts.length;j++){
        const [v1,b1]=posts[j-1],[v2,b2]=posts[j]
        m.beam(p(u,b1+dy,v1),p(u,b2+dy,v2),.054,.056,steel)
      }
    }
  }
}

function colonnade(m:Model,detail:boolean){
  const {panel}=elevation(m,0)
  for(const z of piers){
    const x=pierEdge+pierWidth/2,v=z-pierWidth/2
    panel(x,(base+floor)/2,v,pierWidth,base-floor,pierWidth,0xefefe8,'plaster')
    if(!detail)continue
    for(let j=1;j<8;j++){
      const y=floor+j*.605
      panel(x,y,v,pierWidth+.009,.015,pierWidth+.009,0xb4bcb7)
    }
    panel(-32.27,base-.093,v,7.61,.192,.396,chalk)
    for(const offset of [-1.45,1.45]){
      panel(-32.486,base-.036,v+offset,.368,.065,.34,0xb7b8ad)
      panel(-32.486,base-.077,v+offset,.255,.038,.272,0xffecc9,'lit')
    }
  }
  if(detail){
    for(let k=0;k<8;k++)panel(-38.76+k*1.31,base-.004,11.91,.016,.009,35.7,0xb9bcb4)
    for(let j=0;j<28;j++)panel(-34.21,base-.006,29.12-j*1.278,9.9,.012,.017,0xb9bcb4)
  }
  // Half-open end wall at the top of the west stair. The folds stop
  // short of the piers, leaving an uninterrupted walk on the east side.
  const [a,b,back,front]=sideStair
  const x=(a+b)/2,run=front-back,w=b-a
  const rise=deck-floor
  m.beam(p(x,floor,back),p(x,deck,front),w,.266,chalk)
  const heights=[floor+.78,deck+.817]
  for(const u of [a,b]){
    m.quad(p(u,floor,back),p(u,floor,front),p(u,heights[1],front),
      p(u,heights[0],back),pearl,'plaster')
    m.beam(p(u,heights[0],back),p(u,heights[1],front),.215,.36,pearl)
  }
  panel(x,(deck+floor)/2,front,w,rise,.17,chalk)
  if(detail)for(let j=0;j<42;j++){
    const v=back+run*(j+.5)/42
    panel(x,floor+rise*(j+.564)/42,v,w,.167,run/42+.018,pearl,'stone')
  }
}

export function aquatic(m:Model,b:Building,detail:boolean){
  const {panel}=elevation(m,0)
  const {left,right,front,rear}=lower
  const {u,v}=terrace
  const top=b.height,eave=top-1.76
  panel(0,.05,0,2*u+.26,.088,2*v+.26,0xc8c6bb,'paving')
  panel((left+right)/2,(base+floor)/2,(front+rear)/2,right-left,base-floor,front-rear,0x73939e,'glass')
  const ledge=(dx:number)=>[[q(-u+dx,v-dx),q(u-dx,v-dx),q(u-dx,-v+dx),
    q(sideStair[1],-v+dx),q(sideStair[1],sideStair[3]),q(-u+dx,sideStair[3])]]
  m.prism(ledge(.015),base,.122,chalk,'metal')
  m.prism(ledge(.652),base+.118,deck-base-.118,0xc7c8c1,'paving')
  panel(0,(deck+eave)/2,0,roof.x*2,eave-deck,roof.z*2,blue,'glass')
  panel(0,top-.046,0,roof.u*2,.092,roof.v*2,0xd3d8d4,'roof')
  for(let side=0;side<4;side++){
    mouldings(m,side,top,detail)
    blades(m,side,top,detail)
    groundFloor(m,side,detail)
  }

  // Solid ends frame the glass. Keep the corner above the west pillar clear.
  for(const sign of [-1,1]){
    panel(35.66,(eave+deck)/2,sign*24.28,3.31,eave-deck,5.54,pearl,'plaster')
    panel(sign*32.11,(eave+deck)/2,-27.87,5.4,eave-deck,3.23,pearl,'plaster')
  }
  if(detail)for(let k=-18;k<=18;k++)
    panel(k*1.977,top+.017,0,.042,.04,59.11,0xb4b9b5)

  colonnade(m,detail)
  swimDoors(m,detail)
  swimGarden(m,detail)
  sportsMast(m,sportsMasts.aquatic,detail)
  const yaw=swimYaw-Math.PI/2
  const sign=frame(q(-roof.x-.9,roof.z-6.5),yaw)
  for(const [text,y,h] of [['未来游泳馆',top-3.84,2.22],['FUTURE SWIMMING CENTER',top-5.072,.602]] as const){
    if(detail)m.box(sign.p(0,y,-.071),[8.75,.105,.112],0x4b332e,yaw,'metal')
    m.sign(text,sign.p(0,y,0),8.77,h,yaw,0xfffdf9,'sans-serif',0,.49)
  }
}
