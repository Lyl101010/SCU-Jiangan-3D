import type { Building } from '../core/types'
import { frame,type Model,type Surface } from './api'
import { floor,lower,terrace,roof,fins,entry,entrances,entranceTop,railStart,railHeight,piers,pierWidth,pierEdge,
  swimFrame,swimYaw,poolCycle,sideStair,terraceOutline,frontSlots,sideSlots } from './swimPlan'
import {parkedCycle} from './arenaCycles'
import {sportsMast,sportsMasts} from './sportsLamp'
import { westStair } from './swimStair'
import {westKerbs} from './swimDrive'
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
  const sweep=(profile:Curve,spacing:number,cap=false)=>{
    const [first,last]=profile(Math.PI/4)
    const n=Math.round((last-first)/spacing)
    for(let i=0;i<sections;i++){
      const [a,b,y,z]=profile(i*Math.PI*.5/sections)
      const [c,e,v,f]=profile((i+1)*Math.PI*.5/sections)
      m.quad(p(a,y,z),p(b,y,z),p(e,v,f),p(c,v,f),pearl,'metal')
      if(cap){
        // Close the curved end where it meets the upper flight. The
        // terminal strip is visible looking back along the upper terrace.
        m.quad(p(a,y,z),p(c,v,f),p(c,v,td-.68),p(a,y,td-.68),chalk,'metal')
      }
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
  },1.56,side===3)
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

function interpolate(values:number[],t:number){
  const u=t*(values.length-1),i=Math.min(values.length-2,Math.floor(u))
  return values[i]+(values[i+1]-values[i])*(u-i)
}
// Top-hung transoms in the SCU photograph. Only the two nearest
// openings are distinct. The six distant glints suggest a smaller swing.
function transom(m:Model,x:number,pitch:number,a:number){
  const h=floor+11.35,length=.9,base=h-length,z=roof.z+.055
  const y=h-length*Math.cos(a),out=z+length*Math.sin(a)
  const u=x+.098,v=x+pitch-.098,centre=(u+v)/2
  const width=v-u,frame=0xb4b8a9
  // Back of the dark opening and recessed fixed frame. Both stay
  // ahead of the continuous glazing and within the gap between blades.
  m.box(p(centre,(h+base)/2,z-.032),[width,length,.015],0x40504c,swimYaw,'metal')
  for(const edge of [u,v]){
    m.box(p(edge,(h+base)/2,z-.016),[.04,length+.04,.034],frame,swimYaw,'metal')
    m.beam(p(edge,base+.047,z),p(edge,y,out),.023,.028,0xd9d7c7)
  }
  for(const level of [base,h])
    m.box(p(centre,level,z-.017),[width,.037,.032],frame,swimYaw,'metal')
  const corners=[p(u,y,out),p(v,y,out),p(v,h,z),p(u,h,z)]
  m.quad(corners[0],corners[1],corners[2],corners[3],0x315969,'glass')
  for(let j=0;j<4;j++)m.beam(corners[j],corners[(j+1)%4],.036,.036,0xd4d7cc)
}

function blades(m:Model,side:number,h:number,detail:boolean){
  const {panel}=elevation(m,side)
  const [w,d]=side%2?[roof.z,roof.x]:[roof.x,roof.z]
  const n=side%2?fins.returnCount:fins.count,spacing=2*w/n
  const depth=side%2?fins.side:fins.front
  const eave=h-1.76,top=eave-.8
  const slots=side%2?sideSlots:frontSlots
  const piece=(x:number,start:number,end:number,depth:number,c:number,width=fins.width)=>{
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
      piece(x,deck,top,depth,color)
      continue
    }
    let bottom=deck
    for(const [centres,spans] of slots){
      const at=interpolate(centres,t),span=interpolate(spans,t)
      if(span<.035||at-span>=top)continue
      const low=Math.min(top,Math.max(bottom,at-span)),high=Math.min(top,at+span)
      piece(x,bottom,low,depth,color)
      piece(x,low,high,fins.notch,color)
      bottom=high
    }
    piece(x,bottom,top,depth,color)
    piece(x,top,eave,.165,pearl,.069)
    panel(x,(eave+deck)/2,d+.012,.068,eave-deck,.055,0x293c46)
    if(side===0){
      if(i===3||i===4)transom(m,x,spacing,.925)
      else if(i>=32&&i<=42&&i%2===0)transom(m,x,spacing,.353)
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
    if(side===0&&i>=7&&i%2)continue
    const major=i%2===0,weight=major?.83:.51
    if(major||detail){
      panel(x,(base+floor)/2,d+.079,weight,base-floor,.504,pearl,'plaster')
      if(detail){
        for(let j=1;j<8;j++)panel(x,floor+j*.605,d+.333,weight,.013,.011,0xb2b9b7)
      }
    }
    if(i===n||(side===0&&i>=6))continue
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
  const {x}=entry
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

  // Glass backing, then the four central leaves and their sidelights.
  // Bays behind the three garden gaps are largely obscured in both views.
  panel(x,lintel,door+1.25,10.19,.134,2.91,pearl)
  if(detail){
    for(const offset of [-4.1,-2.05,0,2.05,4.1]){
      panel(x+offset,lintel-.099,door+1.277,.077,.092,2.87,steel)
      panel(x+offset,lintel-.136,door+2.033,.565,.046,.18,0xffe7be,'lit')
    }
  }
  for(const flight of entrances){
    const {x,half,foot,rise,run,count,rails}=flight
    const main=flight===entry
    const pane=main?door:door-.088
    const width=main?8.16:8.09
    const top=main?lintel:floor+3.56
    const columns=main?4:2,span=main?1.081:1.168
    const edge=span*columns/2,y=2.853
    const head=(entranceTop+top)/2
    const frame=(u:number,h:number,w=.081)=>panel(x+u,entranceTop+h/2,pane+.086,w,h,.116,pearl)
    panel(x,head,pane,width,top-entranceTop,.11,main?0x455f6e:0x557285,'lit')
    panel(x,y,pane+.098,width,.092,.108,pearl)
    panel(x,entranceTop+.065,pane+.097,width,.13,.116,steel)
    for(const s of [-1,1]){
      // Set the main door jambs inside the wider pair of structural piers.
      const jamb=edge+(main?.621:.092),wing=width/2-jamb
      frame(s*edge,top-entranceTop)
      frame(s*jamb,top-entranceTop,.146)
      if(main){
        panel(x+s*(jamb+wing/2),(floor+top)/2,pane+.132,wing-.08,top-floor,.207,pearl,'plaster')
      }else{
        const mid=x+s*(jamb+wing/2)
        panel(mid,1.218,pane+.081,wing,.078,.094,pearl)
        panel(mid,entranceTop/2,pane+.081,wing,entranceTop,.145,0xbfc1bc,'stone')
        if(detail)for(const dir of [-1,1])frame(s*(jamb+wing*(.5+dir/6)),top-entranceTop,.066)
      }
    }
    for(let i=1;i<columns;i++)frame(i*span-edge,i%2?y-entranceTop:top-entranceTop)
    if(detail){
      for(let i=0;i<columns;i++){
        const u=x+(i+.5)*span-edge
        panel(u,1.985,pane+.127,.364,.198,.018,0xe0dbc6)
        const handle=u+(i%2?-1:1)*(span*.5-.143)
        panel(handle,1.821,pane+.222,.043,.649,.04,steel)
        for(const dy of [-.258,.258])panel(handle,1.821+dy,pane+.181,.044,.039,.111,steel)
      }
      if(main)for(const u of [-1,1])panel(x+u*edge/3,(top+y)/2,pane+.086,.069,top-y,.108,pearl)
    }

    for(let i=0;i<count;i++){
      const edge=foot-i*run,height=floor+rise*(i+1),length=edge-lower.front
      const bottom=i?height-rise:.058
      panel(x,(height+bottom)/2,edge-length/2,2*half,height-bottom,length,0xd5d5cc,'stone')
      if(detail){
        panel(x,height-.019,edge+.009,2*half,.036,.025,0xadb0ab)
        for(let j=-2;j<=2;j++)
          panel(x+j*half/3,height+.001,edge-run/2,.012,.004,run-.04,0xa0a59e)
        if(i===count-1){
          for(let j=-2;j<=2;j++)
            panel(x+(j+.5)*half/3,height+.001,edge-(length+run)/2,.012,.004,length-run,0x9b9f9b)
        }
      }
    }

    for(const offset of rails){
      const u=x+offset,shoulder=foot-(count-1)*run
      const posts=[[railStart,entranceTop],[shoulder,entranceTop],[foot,floor]]
      for(const [z,level] of posts)
        panel(u,level+railHeight/2,z,.054,railHeight,.054,steel)
      for(const dy of detail?[.218,.374,.53,.684,railHeight]:[.374,railHeight]){
        const w=dy===railHeight?.053:.028
        for(let j=1;j<posts.length;j++){
          const [v1,b1]=posts[j-1],[v2,b2]=posts[j]
          m.beam(p(u,b1+dy,v1),p(u,b2+dy,v2),w,w,dy===railHeight?pearl:steel)
        }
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
    panel(-31.97,base-.093,v,7.01,.192,.396,chalk)
    for(const offset of [-1.45,1.45]){
      panel(-32.486,base-.036,v+offset,.368,.065,.34,0xb7b8ad)
      panel(-32.486,base-.077,v+offset,.255,.038,.272,0xffecc9,'lit')
    }
  }
  if(detail){
    for(let k=0;k<8;k++)panel(-38.76+k*1.31,base-.004,11.91,.016,.009,35.7,0xb9bcb4)
    for(let j=0;j<28;j++)panel(-34.21,base-.006,29.12-j*1.278,9.9,.012,.017,0xb9bcb4)
  }
  westStair(m,detail)
}

export function aquatic(m:Model,b:Building,detail:boolean){
  const {panel}=elevation(m,0)
  const {left,right,front,rear}=lower
  const {u,v}=terrace
  const top=b.height,eave=top-1.76
  panel(0,.05,0,2*u+.26,.088,2*v+.26,0xc8c6bb,'paving')
  panel((left+right)/2,(base+floor)/2,(front+rear)/2,right-left,base-floor,front-rear,0x73939e,'glass')
  m.prism(terraceOutline(.015),base,.122,chalk,'metal')
  m.prism(terraceOutline(.652),base+.118,deck-base-.118,0xc7c8c1,'paving')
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
  westKerbs(m,detail)
  const {u:bx,v:bz,turn,color}=poolCycle
  parkedCycle(m,detail,q(bx,bz),entranceTop,swimYaw+turn,color)
  sportsMast(m,sportsMasts.aquatic,detail)
  const yaw=swimYaw-Math.PI/2
  const centre=roof.z-6.5,outset=.9
  const sign=frame(q(-roof.x-outset,centre),yaw)
  for(const [text,y,h] of [['未来游泳馆',top-3.84,2.22],['FUTURE SWIMMING CENTER',top-5.072,.602]] as const){
    // Each rail is held back to the west wall, through four blade axes.
    // Retain the support on the simplified mesh as well.
    m.box(sign.p(0,y,-.071),[8.78,.119,.14],0x4b332e,yaw,'metal')
    for(const i of [48,51,54,56]){
      const v=-roof.z+2*roof.z*(i+.65)/fins.returnCount
      m.box(sign.p(v-centre,y,-(outset+.09)/2),[.082,.093,outset-.09],0x453d39,yaw,'metal')
    }
    m.sign(text,sign.p(0,y,0),8.77,h,yaw,0xfffdf9,'sans-serif',0,.49)
  }
}
