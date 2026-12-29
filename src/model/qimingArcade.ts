import { frame } from './api'
import { classroomEnd,hallBay,hallFrame,hallYaw,northEnd,returnWall,waterLobby } from './auditoriumPlan'
import type { Site } from './teaching'
import type { Point, Polygon } from '../core/types'

/** The yellow return, narrow first window, then 37 full-width openings.
 * Shared by the arcade masonry, street camera and walking clearance. */
export const qimingYaw=hallYaw
export const qimingFrame=hallFrame
export const qimingStorey=4.2
export const backAt=(u:number)=>-23.13-(u-9.08)*.01925
export const start=5.65, end=classroomEnd, bay=(end-start)/37.5
export const rearScale=Math.hypot(1,.01925)
export const fromA=(u:number)=>(end-u)*rearScale
export const rearYaw=hallYaw+Math.PI+Math.atan(.01925)
export const backFrame=frame(hallFrame.q(end,backAt(end)),rearYaw)
export const grid=(i:number)=>start+i*bay
export const slotL=grid(6.5), slotR=grid(10.5)
// SCU 40421. Apparent openings across the lake include both the jambs
// and some of the returns. Share the dimensions with library reflections.
export const classroomPier=1.272
// SCU 40421 and 34851. The panels alternate around one continuous
// light rib. Only the regular grey bays have this stagger. Dimensions
// are apparent estimates in the facade plane, not a structural survey.
export const classroomShift=1.04
export const classroomRib={width:.20,face:.115}
// Heights from the next bright slab in both halves of SCU 40421.
export const classroomRails=[1.19,2.74]
export const steppedFloors=[2,4] // zero-based h/4.2, storeys 3 and 5
export const clayBays={left:grid(17.5),right:grid(36),count:19,blind:17,first:.753,wide:1.34,narrow:.558,grille:74}
export const clayPitch=(clayBays.right-clayBays.left)/clayBays.count
export const cornerDepth=-1.38, notchFraction=.42, notchHeight=15.89
// Angled end of the yellow wing, in teaching coordinates. Share the
// axis and recess between the solid skin and its projected courses.
const u=9.08, v=-23.13, depth=cornerDepth-v
export const goldEnd={u,v,span:Math.hypot(u,depth),yaw:Math.atan2(-depth,-u),face:.047}
export const midDoor=grid(3)
const posts=Array.from({length:7},(_,i)=>grid(i+.5))
const landing=.44, width=.46, front=-.15, rear=front-3*width
const left=6.2, right=slotL-.33, wall=-3.02
const nosing=.024, sideMargin=.33
const stairs=Array.from({length:3},(_,i)=>({
  v:front-i*width,y:.2+i*.12
}))
// Shared by the steps, door leaves and the porch lighting.
export const porch={left,right,rear,front,wall,soffit:3.92,lip:.32,landing,grip:.206}
const iron=0x394447, steel=0xb3b4ad, shadow=0x4c514e

/** No floor slab at the outside of the colonnade. Each post is solid,
 * but it is possible to walk all the way along the glazed lobby. */
export function qimingBarriers():Polygon[]{
  const {q}=qimingFrame
  const {inner,outer,side:rearEdge,face,join}=returnWall
  const body:Point[]=[
    q(0,cornerDepth+.1),q(start,cornerDepth+.1),q(start,wall+.17),q(slotL,wall+.17),
    q(slotL,.15),q(end,.15),q(end,waterLobby.face+waterLobby.trim),q(inner,waterLobby.face+waterLobby.trim),q(inner,face),q(outer,face),
    q(outer,rearEdge),hallBay.q(join,.126),hallBay.q(hallBay.windowStart,.126),q(178.36,-27.24),q(127.52,-25.41),q(9.08,-23.13)
  ]
  const parts:Polygon[]=[[body],[[q(start-.12,cornerDepth-.08),q(start+.03,cornerDepth-.08),
    q(start+.03,.047),q(start-.12,.047)]]]
  const {q:side,length:l,windowStart:left,turn,returnFace:{q:rear}}=hallBay
  parts.push([[side(left,-.064),side(left,.252),side(l,.252),rear(0,.252),
    rear(turn,.252),rear(turn,-.064),rear(.085,-.064)]])
  for(const x of [7.82,9.21])parts.push([[rear(x-.374,-.08),rear(x+.374,-.08),
    rear(x+.374,.458),rear(x-.374,.458)]])
  for(const x of posts)parts.push([[q(x-.33,-1.18),q(x+.33,-1.18),q(x+.33,-.51),q(x-.33,-.51)]])
  return parts
}

export function qimingHeight(x:number,z:number){
  if(x< -87||x> -61||z<northEnd[1]-1||z>northEnd[1]+22)return 0
  const [u,v]=qimingFrame.local([x,z])
  if(u>=0&&u<left&&v>=cornerDepth-.04&&v<=.166)return .069
  if(u>=start&&u<left&&v>=wall&&v<cornerDepth-.04)return .069
  if(u<left||u>right||v<wall||v>.166)return 0
  // The eye follows a short eased rise centred on each leading edge.
  // Keep a flat patch underfoot between adjacent steps.
  let floor=.069
  for(const step of stairs){
    const t=.5+(step.v+nosing-v)/.388
    if(t<=0)return floor
    if(t<1)return floor+(step.y-floor)*t*t*(3-2*t)
    floor=step.y
  }
  return landing
}

export function qimingArcade(s:Site,detail:boolean){
  const {box,quad,m,p,yaw}=s
  box(start,slotL,porch.soffit,4.26,-3.25,porch.lip,0xaeada4)
  box(start,slotL,3.867,3.94,-3.19,.14,0x555e5c,'metal')
  box(start,slotL,3.87,4.12,.315,.381,0x919390,'metal')
  box(start,slotL,.04,3.96,wall-.21,wall,0x3c5660,'glass')
  box(left,right,.01,landing,wall-.24,rear,0xbcb7aa)
  // The yellow reveal and the curtain wall are set back inside the OSM
  // envelope. Connect the glazing to the first column and the plaza.
  box(0,left,-.012,.069,cornerDepth-.04,.166,0xb2a594,'paving')
  box(start,left,-.012,.069,wall-.04,cornerDepth-.04,0xb2a594,'paving')
  // The polygon of the plaza starts at v=0.12. Cover the intervening
  // strip with a narrow stone sill up to the first tread.
  box(left,right,-.012,.069,front-.028,.166,0xb2a594,'paving')
  for(const {v,y} of stairs){
    box(left,right,.01,y,v-width,v,0xb2aeaa)
    if(detail){
      box(left-.004,right+.004,y-.042,y+.003,v-.052,v+nosing,0xc9c4ba)
      box(left,right,y-.068,y-.042,v-.016,v+.005,0x706d65)
    }else{
      const z=v+nosing
      quad([left,y-.042,z],[right,y-.042,z],[right,y+.003,z],[left,y+.003,z],0xc9c4ba)
      quad([left,y+.003,z],[right,y+.003,z],[right,y+.003,v],[left,y+.003,v],0xc9c4ba)
    }
    for(let j=1;j<18;j++){
      const x=left+(right-left)*j/18
      quad([x,y+.005,v+.02],[x+.012,y+.005,v+.02],[x+.012,y+.005,v-width],[x,y+.005,v-width],0x797b78)
    }
  }
  for(const x of posts){
    box(x-.269,x+.269,.013,3.98,-1.12,-.58,0xbbbcb5)
    box(x-sideMargin,x+sideMargin,.01,.538,-1.18,-.51,0x656762)
    if(detail){
      box(x-.296,x+.296,.53,.581,-1.14,-.562,0x969792,'metal')
      box(x-.284,x+.284,3.62,3.889,-1.13,-.567,0xd3d1c7)
      box(x-.297,x+.297,3.83,3.89,-2.97,.13,0x686f6c,'metal')
    }
  }
  const signCenter=midDoor
  box(signCenter-2.77,signCenter+2.77,2.971,3.793,-.094,.126,0x1b303d,'metal')
  box(signCenter-2.81,signCenter+2.81,2.936,2.977,-.117,.151,0x99855a,'metal')
  for(const x of [signCenter-2.42,signCenter+2.42])
    box(x-.037,x+.037,3.754,3.92,-.022,.061,iron,'metal')
  for(const y of [.486,2.73,3.63])box(start,slotL,y-.042,y+.042,wall-.02,wall+.085,steel,'metal')
  m.sign('启明楼  A座',p(signCenter,3.381,.147),3.89,.565,yaw,0xf3d891,undefined,0,.46,false,true)
  // Preserve the glass plane and frame depths in motion, omitting the
  // five other faces where a door meets an opaque backing.
  const panel=(x:number,r:number,base:number,top:number,back:number,depth:number,c:number,glass=false)=>{
    const z=wall+depth
    if(detail)box(x-r,x+r,base,top,wall+back,z,c,glass?'darkGlass':'metal')
    else quad([x-r,base,z],[x+r,base,z],[x+r,top,z],[x-r,top,z],c,glass?'glass':'metal')
  }
  // The covered forecourt has three paired doors between the middle piers.
  for(let i=0;i<6;i++){
    const x=grid(i+1), radius=bay/2
    const doors=i>0&&i<4
    for(const d of [-radius,0,radius*.802,-radius*.802]){
      if(!detail&&d!==-radius)continue
      if(!doors&&d!==0&&d!==-radius)continue
      panel(x+d,.043,.42,3.876,-.022,.091,iron)
    }
    if(detail){
      box(x-.41,x+.41,3.783,3.876,-1.84,-1.27,shadow,'metal')
      box(x-.365,x+.365,3.758,3.79,-1.786,-1.32,0xe9e1c8,'opal')
    }
    if(!doors){
      if(detail)for(const y of [.73,1.27])box(x-radius,x+radius,y-.033,y+.033,wall+.06,wall+.088,steel,'metal')
      continue
    }
    panel(x,radius*.802,.45,2.716,.019,.106,0x39545f,true)
    for(const off of [-.802,0,.802])panel(x+off*radius,.031,.452,2.73,.098,.133,steel)
    for(const y of [.506,1.443,2.674])
      panel(x,radius*.802,y-.037,y+.037,.107,.126,y===1.443?0x98b2aa:steel)
    for(const u of [x-.116,x+.116]){
      if(!detail){
        panel(u,.019,1.039,1.963,porch.grip,porch.grip+.015,0xe6d0a0)
        continue
      }
      m.cylinder(p(u,1.501,wall+porch.grip),.019,.924,0xe6d0a0,'metal',.019,8)
      for(const y of [1.117,1.892])box(u-.018,u+.018,y-.016,y+.016,wall+.109,wall+.222,steel,'metal')
    }
    box(x-1.12,x+1.12,landing+.003,landing+.017,wall+.157,wall+.937,0x434848)
  }
}
