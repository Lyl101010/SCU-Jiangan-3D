import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// Letter suffixes describe map shapes, not dorm numbers. See SOUTH_LIVING.md.
const dining='e-south-canteen'
const dorms=new Set(['e-south-dorm-b','e-south-dorm-c','e-south-dorm-d'])
export function isSouthLiving(b:Building){return b.id===dining||dorms.has(b.id)}

const sides=[-1,1], cream=0xe9d4a4, sandstone=0xd9c59d, dark=0x323a3d, zinc=0xbcc1bc
const panes=[0x75919a,0x89a0a7,0x789098,0x8299a2,0x65818e,0x75959e,0x68858f]

// Use the actual segments of the supplied perimeter. A wall's origin is at
// its midpoint, positive depth is outside. Merge collinear survey vertices
// so projecting stair and centre bays keep their own corners.
function faces(ring:Ring){
  const area=ring.reduce((a,[x,z],i)=>{
    const [e,n]=ring[(i+1)%ring.length]
    return a+x*n-z*e
  },0)
  const points=(area<0?ring:ring.slice().reverse()).filter(([x,z],i,list)=>{
    const [x0,z0]=list[(i+list.length-1)%list.length], [x1,z1]=list[(i+1)%list.length]
    return Math.abs((x-x0)*(z1-z)-(z-z0)*(x1-x))>.025*Math.hypot(x1-x0,z1-z0)
  })
  return points.map(([x,z],i)=>{
    const [e,n]=points[(i+1)%points.length]
    const yaw=Math.atan2(z-n,e-x)
    return {...frame([(x+e)*.5,(z+n)*.5],yaw),w:Math.hypot(e-x,n-z),yaw}
  })
}
type Axis=ReturnType<typeof faces>[number]
function wall(m:Model,f:Axis) {
  const {p,yaw}=f
  const panel=(x:number,y:number,z:number,w:number,h:number,c:number,s:Surface='metal')=>{
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2
    m.quad(p(a,l,z),p(b,l,z),p(b,t,z),p(a,t,z),c,s)
  }
  const slab=(x:number,y:number,back:number,front:number,w:number,c:number,s:Surface='metal')=>{
    const a=x-w/2,b=x+w/2
    m.quad(p(a,y,front),p(b,y,front),p(b,y,back),p(a,y,back),c,s)
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const bar=(a:Vec,b:Vec,w:number,c:number,h=w)=>m.beam(p(...a),p(...b),w,h,c)
  return {...f,panel,slab,box,bar}
}
type Front=ReturnType<typeof wall>

// A row of matte metal mullions is visible against the shinier glass.
// One pane per door remains legible in the more distant model.
function doors(f:Front,x:number,w:number,h:number,count:number,detail:boolean){
  const {panel,box}=f
  const step=w/count, split=h-.49
  panel(x,h/2,.061,w+.25,h,dark)
  for(let i=0;i<count;i++){
    const u=x-w/2+step*(i+.5)
    panel(u,h/2,.082,step-.081,h-.12,i%2?0x52707a:0x486169,'darkGlass')
    if(!detail)continue
    const offset=i%2?-1:1
    box(u+offset*(step/2-.18),1.14,.157,.038,.68,.055,zinc)
    panel(u,.15,.132,step-.085,.135,0x828c89)
    panel(u,1.03,.124,step-.085,.055,0xd7d2bd)
  }
  panel(x,split,.126,w,.092,dark)
  if(detail){
    for(let i=0;i<=count;i++)box(x-w/2+i*step,h/2,.088,.07,h,.139,dark)
    box(x,.091,.24,w+.27,.072,.53,0xd1c8b9,'stone')
  }
}

// A cantilevered canopy keeps the route in front of the building clear.
// Model the main entrance only, without inferring numbers or business names.
function porch(m:Model,f:Front,x:number,food:boolean,detail:boolean){
  const {box,p,yaw,bar,panel}=f
  const w=food?12.6:8.1,h=food?3.38:2.91,d=food?3.32:2.51
  doors(f,x,w-.82,h,food?10:6,detail)
  box(x,h+.105,d/2-.015,w+.35,.19,d+.03,0x424e52)
  box(x,h+(food?.29:.27),d,w+.39,food?.61:.37,.195,food?0x805445:0x565554)
  for(const side of sides){
    box(x+side*(w/2-.145),h/2,.141,.36,h,.34,sandstone,'stone')
    if(detail){
      const u=x+side*(w/2-.55)
      bar([u,h+.84,.1],[u,h+.19,d-.086],.053,0x84837b)
      box(x+side*(w/2+.113),h+.21,d/2,.112,.22,d,0x686a66)
    }
  }
  if(detail){
    for(let i=-2;i<=2;i++){
      box(x+i*w/5,h-.065,d/2,.073,.154,d-.13,0x636d70)
      panel(x+i*w/5,h+.33,d+.102,.116,.044,0xbeb4a1)
    }
    for(const z of [.59,d-.55])box(x,h+.002,z,w-.14,.043,.079,0xdfca92,'lit')
  }
  if(food){
    m.sign('南区食堂',p(x,h+.29,d+.129),2.04,.404,yaw,0xffedbe)
  }
}

/** The courtside photograph shows two broad casements meeting at a
 * screened service bay, plus two smaller top-hung lights to the sides.
 * Avoid a continuous balcony on these elevations. */
function pair(m:Model,f:Front,x:number,w:number,bottom:number,rise:number,seed:number,detail:boolean){
  const {panel,p}=f
  const lo=bottom+.11,hi=bottom+rise-.61,h=hi-lo,cy=(lo+hi)/2
  const center=w*.143,main=w*.216,vent=w*.088
  if(!detail){
    panel(x,cy,.06,main*2+center,h,panes[seed%7],seed%6?'glass':'lit')
    panel(x,cy,.091,center,h,0x56595b)
    // Read the two narrow sashes between bays as one distant opening.
    if(x+w*.56<f.w/2)panel(x+w/2,hi-.306*rise,.067,2*vent,.55*rise,0x627882,'darkGlass')
    return
  }
  panel(x,cy,.075,center,h,0x353f44)
  panel(x,cy+.32,.086,center*.89,.69,0x929b99)
  panel(x,cy+.32,.102,center*.56,.51,0x4d5557)
  // Slender bars stand proud of the recess. Extra bars on the lower
  // storeys keep the ground-level view detailed at a modest cost.
  const bars=bottom<15?6:4
  for(let j=0;j<bars;j++)
    panel(x+center*((j+.5)/bars-.5),cy,.157,.036,h,0xb3b4ad)
  for(const side of sides){
    const u=x+side*(center+main)/2,y=lo+.36*h
    const style=(seed+(side+1)*4)%31
    panel(u,cy,.031,main+.025,h,dark)
    panel(u,cy,.061,main-.108,h-.103,panes[style%7],style%6?'glass':'lit')
    panel(u,lo+h*.168,.082,main-.105,.292*h,0x94a6a6,'plaster')
    panel(u,lo+h*.32,.092,main,.068,dark)
    panel(u-.03*side,y+.31*h,.093,.064,.65*h,dark)
    const a=x+side*w*.357,hh=.55*rise,top=hi-.025*rise,low=top-hh
    panel(a,top-hh/2,.035,vent+.052,hh,dark)
    const open=style%5===0||style%7===2
    const depth=open?.29:.069
    const l=a-vent/2+.033,r=a+vent/2-.033
    const sill=low+(open?.14:.052)
    m.quad(p(l,sill,depth),p(r,sill,depth),p(r,top-.12,.071),p(l,top-.12,.071),
      open?0x92a7ad:0x789098,'glass')
    if(open){
      panel(a,sill,depth+.004,vent,.062,dark)
      for(const xx of [l,r])m.quad(p(xx-.022,sill,depth),p(xx+.022,sill,depth),
        p(xx+.022,top-.12,.074),p(xx-.022,top-.12,.074),dark,'metal')
    }
  }
}

// A folded cream fascia casts a real shadow onto the windows. The
// near mesh adds the top edge and the narrow drip moulding.
function belt(f:Front,y:number,left:number,right:number,detail:boolean,depth=.293,h=.56){
  const {panel,slab}=f,x=(left+right)/2,w=right-left
  panel(x,y-h/2,depth,w,h,cream,'plaster')
  slab(x,y-h,0,depth,w,0x8e8679)
  if(!detail)return
  slab(x,y,.002,depth,w,0xcbc4ad)
  panel(x,y-.036,depth+.012,w,.052,0xe1ded1)
}

function lobbyFloor(f:Front,lo:number,hi:number,h:number,detail:boolean,seed:number){
  const w=hi-lo
  if(w<1.6)return
  const {panel,box}=f,count=Math.max(1,Math.round(w/3.44)),step=w/count
  for(let i=0;i<count;i++){
    const x=lo+(i+.5)*step,span=step-.55
    panel(x,h*.495,.049,span,h*.76,0x455862,'darkGlass')
    if(!detail)continue
    panel(x,h*.68,.087,span,.071,dark)
    panel(x,h*.499,.086,.078,h*.768,dark)
    if((seed+i)%3===1)panel(x,h*.747,.063,span-.13,h*.095,0x6d868c,'lit')
    box(x,h*.114,.115,span+.152,.117,.234,0x9f998e)
  }
}

function residential(m:Model,b:Building,detail:boolean){
  const wings=b.id.endsWith('-d'),edges=faces(b.plan[0])
  const H=b.height,base=3.53,rise=(H-.69-base)/(b.floors-1)
  const body=b.id.endsWith('-b')?0xa59792:0xa29692
  m.prism(b.plan,0,H-.34,body,'plaster')
  m.prism(b.plan,H-.34,.34,0xe6e1ce,'roof')
  const north=edges.filter(f=>Math.cos(f.yaw)<-.74&&f.w>22)
  const entry=north.reduce((a,b)=>a.w>b.w?a:b)
  const seedBase=wings?23:b.id.endsWith('-c')?11:4
  for(const [i,edge] of edges.entries()){
    const f=wall(m,edge)
    const {box,panel,w}=f,l=-w/2,r=w/2
    const seed=seedBase+i*53
    if(detail){
      panel(0,.216,.039,w,.4,0x706d69,'stone')
      box(0,H+.117,-.077,w,.257,.169,0xdbd5c1,'plaster')
    }
    if(w<5)continue
    const end=w>=16&&w<=21,stair=w<10
    if(end||stair){
      // One narrow strip of cool blue glazing and a deep pale corner
      // wall. The near gable breaks off the bands by the stair.
      const glass=stair?Math.min(w*.51,4.1):Math.min(w*.38,6.14)
      const lip=stair?1.1:1.86
      const run=w-lip-glass
      const center=r-lip-glass/2
      panel(center,H*.5,.07,glass,H-.43,0x668897,'glass')
      panel(r-lip/2,H*.5,.095,lip,H-.18,cream,'plaster')
      if(detail){
        const n=Math.ceil(glass/1.42)
        for(let k=0;k<=n;k++)panel(r-lip-glass+k*glass/n,H/2,.105,.057,H-.42,dark)
      }
      for(let j=1;j<b.floors;j++){
        const y=base+(j-1)*rise
        belt(f,y,l,l+run,detail,.255,.47)
        panel(center,y,.102,glass,detail?.083:.151,0x384b55)
        if(detail){
          panel(center+glass*.22,y+rise*.65,.129,.79,.68,0x293540,'darkGlass')
          panel(l+run*.28,y+rise*.48,.052,.72,1.36,0x5a747e,'glass')
        }
      }
      lobbyFloor(f,l,l+run,base-.59,detail,seed)
      continue
    }
    const entrance=edge===entry
    if(entrance){
      const x=wings?21.51-r:0
      lobbyFloor(f,l,x-4.43,base-.55,detail,seed)
      lobbyFloor(f,x+4.43,r,base-.55,detail,seed+3)
      porch(m,f,x,false,detail)
    }else lobbyFloor(f,l,r,base-.55,detail,seed)
    const count=Math.max(1,Math.round(w/6.89)),unit=(w-.43)/count
    for(let j=1;j<b.floors;j++){
      const y=base+(j-1)*rise
      belt(f,y+.071,l,r,detail)
      for(let k=0;k<count;k++)
        pair(m,f,(k+.5-count/2)*unit,unit,y,rise,seed+k*31+j*47+j*k*11,detail)
    }
    belt(f,H-.28,l,r,detail,.31,1.03)
    if(detail){
      for(const side of sides)box(side*(r-.068),H*.5,.108,.121,H-.42,.245,0xadac9f)
      if(w>32){
        // Stop the vertical trim at the canopy above the entrance.
        const bottom=entrance?3.02:.32,top=H-.32
        box((Math.floor(count/2)-count/2)*unit,(bottom+top)/2,.183,.136,top-bottom,.179,0xcbc6b8)
      }
    }
  }
  // Short, stepped roof upstands over the circulation cores. Their heights
  // are estimates. Preserve the L-shaped roof and the lane on its inner side.
  for(const edge of edges.filter(f=>f.w>=16&&f.w<=21)){
    const {box}=wall(m,edge)
    box(0,H+.58,-5.75,6.4,1.18,5.63,0xc5bdb0,'plaster')
    box(0,H+1.2,-5.75,6.67,.126,5.92,0xe7e2d3,'roof')
    if(detail){
      for(let k=-1;k<=1;k++)box(k*1.41,H+.58,-2.88,1.22,.69,.148,0x778184)
    }
  }
}

// The slot is cut from the terrain and plaza in prepare.py. Its opening,
// the two short flights, the walking height and the rails use the same axes.
const yaw=32*Math.PI/180
const sunken=frame([922.692,270.103],yaw)
const half=13.5, end=6, stair=4.18, run=3.1, landing=1.14, drop=3.24, lip=.07
const foot=-end+2*run+landing, floor=lip-drop
const ramp=(v:number)=>lip-drop*.5*(
  Math.min(1,Math.max(0,(v+end)/run))+
  Math.min(1,Math.max(0,(v+end-run-landing)/run)))

/** Called after wall, guard and water checks. Undefined leaves terrain as is. */
export function southLivingHeight(x:number,z:number){
  if(Math.abs(x-922.692)>16||Math.abs(z-270.103)>13)return
  const [u,v]=sunken.local([x,z])
  if(Math.abs(u)>half||Math.abs(v)>end+.015)return
  return Math.abs(u)<stair&&v<foot?ramp(v):floor
}
type Segment=[number,number,number,number]
function rim():Segment[]{
  return [[-half,-end,-stair,-end],[stair,-end,half,-end],
    [-half,-end,-half,end],[half,-end,half,end],[-half,end,half,end]]
}

// The orientation points from the tree towards the sitter's knees. The six
// tree centres match landscape.py. Only low planting fits under the lamps on
// the two side walls of the lower court. All dimensions here are estimates.
const seat=.46
function bed(u:number,v:number,facing:number,lower=false){
  const angle=yaw+facing*Math.PI/2
  return {...frame(sunken.q(u,v),angle),angle,y:lower?floor:lip,
    a:lower?2.55:1.81,b:lower?.36:.93,lower}
}
const beds=sides.flatMap(s=>[
  bed(s*22.5,-11,-s),bed(s*22.5,.6,-s),bed(s*9.5,-15.5,0),
  bed(s*12.93,-1.16,-s,true)
])

/** Full campus building polygons are handled by Ground itself. */
export function southLivingBarriers(buildings:Building[]):Polygon[]{
  if(!buildings.some(b=>b.id===dining))return []
  const bars=rim()
  for(const side of sides)bars.push([side*stair,-end,side*stair,foot])
  const shapes=bars.map(([x0,z0,x1,z1]):Polygon=>{
    const a=x0-.122,b=x1+.122,c=z0-.122,d=z1+.122
    return [[sunken.q(a,c),sunken.q(b,c),sunken.q(b,d),sunken.q(a,d)]]
  })
  for(const {q,a,b} of beds)
    shapes.push([[q(-a,-b),q(a,-b),q(a,b+seat),q(-a,b+seat)]])
  return shapes
}

/** Flush bands like the grey, pale and red stone at Youth Square. The joints
 * are cut in-plane. No part of the upper inlay spans the hole in the terrain. */
function courses(m:Model,detail:boolean){
  const {p}=sunken
  const sand=0xe3d7bc,slate=0x686968,rose=0xb9806d,ash=0x948c84
  const at=(y:number)=>(x0:number,x1:number,z0:number,z1:number,c:number)=>{
    const a=Math.min(x0,x1),b=Math.max(x0,x1)
    m.quad(p(a,y,z1),p(b,y,z1),p(b,y,z0),p(a,y,z0),c,'tile')
  }
  const upper=at(lip+.005),lower=at(floor+.014)
  // Follow the rim on three sides. Turn the fourth band outwards along
  // the entrance instead of drawing a stripe across the top step.
  const surround=(i:number,j:number,tint:number)=>{
    upper(-half-j,half+j,end+i,end+j,tint)
    for(const s of sides){
      upper(s*(half+i),s*(half+j),-end-i,end+i,tint)
      upper(s*(stair+j),s*(half+j),-end-j,-end-i,tint)
      upper(s*(stair+i),s*(stair+j),-20.46,-end-i,tint)
    }
  }
  surround(.10,.27,slate)
  surround(.27,.53,sand)
  surround(.53,1.06,rose)
  surround(1.06,1.23,sand)
  // Dusty red approach and light transverse joints, with a different
  // stone at the stair lip. Leave the full width of the landing clear.
  const shades=[0xbc9583,0xc39b88,0xbf9382]
  for(let i=0;i<4;i++){
    const v=-20.46+3.45*i
    upper(-stair-.1,stair+.1,v,v+.109,sand)
    upper(-stair-.1,stair+.1,v+.109,v+3.45,shades[i%3])
  }
  upper(-stair-.1,stair+.1,-6.66,-6.47,slate)
  upper(-stair-.1,stair+.1,-6.47,-end-.01,sand)
  // The north-east corner of the plaza is clipped by the college parcel.
  // Keep both rows of trees and their bands in the uninterrupted part.
  for(const s of sides){
    for(const [a,b,c] of [[20.45,20.68,sand],[20.68,23.77,0xb28d7d],[23.77,24,sand]]){
      for(const v of [-11,.6])upper(s*a,s*b,v-2.55,v+2.55,c)
    }
    upper(s*6.95,s*12.05,-16.95,-16.72,sand)
    upper(s*6.95,s*12.05,-16.72,-13.63,0xb28d7d)
    upper(s*6.95,s*12.05,-13.63,-13.4,sand)
    // The lines below finish short of the five glass storefronts.
    lower(s*4.26,s*4.51,-5.74,1.85,slate)
    lower(s*4.51,s*4.76,-5.74,1.85,sand)
    lower(s*4.76,s*11.14,1.49,1.65,ash)
    lower(s*4.76,s*11.14,1.65,1.85,sand)
    lower(s*11.14,s*11.36,-5.74,4.86,sand)
    lower(s*11.36,s*13.41,-5.74,4.86,0x96857b)
  }
  lower(-13.41,13.41,4.86,5.02,slate)
  lower(-13.41,13.41,5.02,5.81,0xab8f82)
  // A grated channel at the foot of the last flight. The small ribs
  // and the intervening slots share a single plane, even at close range.
  const count=detail?58:1
  for(let k=0;k<count;k++){
    const x=-3.98+k*7.96/count,t=x+7.96/count
    lower(x,detail?t-.025:t,foot+.18,foot+.39,0x535855)
    if(detail)lower(t-.025,t,foot+.18,foot+.39,0xa4a29c)
  }
}

/** Low clipped planting. The irregular profile is closed at both ends so a
 * view from below the rail also works when the close leaf clusters unload. */
function foliage(m:Model,{a,b,p,y,lower}:ReturnType<typeof bed>,detail:boolean){
  const length=a-.16,depth=b-.145
  const count=detail?Math.ceil(length*4):3
  const greens=lower?[0x587347,0x668548,0x63824e]:[0x788f42,0x8f9d49,0x82924a]
  const section=(i:number)=>{
    const t=2*i/count-1,x=length*t
    const h=y+(lower?.61:.65)+Math.sin(i*6.84+x)*.047
    return [p(x,y+.39,depth),p(x-.09*t,h,.71*depth),
      p(x-.09*t,h+.049*Math.cos(i*3.55),-.71*depth),p(x,y+.39,-depth)]
  }
  let left=section(0)
  m.quad(left[0],left[1],left[2],left[3],0x52662f,'plaster')
  for(let i=1;i<=count;i++){
    const right=section(i)
    for(let k=0;k<3;k++){
      const color=k===1?greens[i%3]:[0x536c39,0x60733a][(i+k)%2]
      m.quad(left[k],right[k],right[k+1],left[k+1],color,'plaster')
    }
    left=right
  }
  m.quad(left[3],left[2],left[1],left[0],0x566b36,'plaster')
  if(!detail)return
  // Small fans along the two upper edges of the hedge. Neither the stone
  // outline nor the centre occupied by the trunk depends on leaf detail.
  for(let i=0;i<2*count;i++){
    const x=(length-.21)*((i+.5)/count-1)
    const z=depth*(i%2?.61:-.61)
    for(let j=0;j<6;j++){
      const phase=3.13*j+2.39*i+.25*j*j,dx=Math.cos(phase),dz=Math.sin(phase)
      const l=.104+.067*Math.sin(i+3.78*j)
      const h=y+(lower?.703:.749)+.067*Math.cos(i*5.27+j)
      const u=x+dx*l,v=z+dz*l
      m.quad(p(x-.052*dz,h-.24,z+.052*dx),p(x+.052*dz,h-.24,z-.052*dx),
        p(u+.008*dz,h,v-.008*dx),p(u-.008*dz,h,v+.008*dx),greens[(i+j)%3],'plaster')
    }
  }
}

function seats(m:Model,detail:boolean){
  for(const row of beds){
    const {a,b,angle,p,y}=row
    const box=(x:number,h:number,z:number,w:number,rise:number,d:number,c:number,s:Surface='stone')=>
      m.box(p(x,y+h,z),[w,rise,d],c,angle,s)
    box(0,.18,0,a*2-.10,.44,b*2-.10,0x9b8f81)
    // A pale capstone, with a shallow reveal beneath the timber seat.
    for(const s of sides){
      box(0,.401,s*(b-.068),2*a,.084,.136,0xddd0b9)
      box(s*(a-.068),.401,0,.136,.084,2*b-.272,0xd3c8b3)
    }
    box(0,.381,b+seat/2,a*2-.16,.046,seat-.062,0x423e36,'metal')
    const strips=detail?5:1,step=seat/strips
    for(let k=0;k<strips;k++)
      box(0,.426,b+(k+.5)*step,a*2-.024,.052,step-.009,[0x995e39,0xb1794f,0xad6c42][k%3],'wood')
    if(detail){
      box(0,.059,0,a*2-.06,.083,b*2-.06,0x605d57)
      for(const x of [.36-a,0,a-.36]){
        box(x,.34,b+.183,.065,.042,.462,dark,'metal')
        m.beam(p(x,y+.105,b-.05),p(x,y+.323,b+.325),.048,.064,dark)
      }
    }
    foliage(m,row,detail)
  }
}

// Keep the well bottom, lining, every step and rail even at low quality.
// The visible opening in the otherwise flat campus must never depend on
// the presence of the streamed, high-detail building mesh.
function plaza(m:Model,detail:boolean){
  const {p,q}=sunken
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='stone')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const column=(x:number,y:number,z:number,height:number)=>
    box(x,y+height/2,z,.058,height,.058,dark,'metal')
  const beam=(x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,w:number,color:number)=>
    m.beam(p(x0,y0,z0),p(x1,y1,z1),w,w,color)
  const rise=drop/20,tread=run/10
  box(0,floor-.09,0,2*half+.33,.18,end*2+.36,0xc1b4a5,'tile')
  courses(m,detail)
  seats(m,detail)
  for(const [x0,z0,x1,z1] of rim()){
    const w=x1-x0,d=z1-z0,n=Math.ceil((w+d)/1.59)
    box((x0+x1)/2,floor+drop/2,(z0+z1)/2,w+.141,drop,d+.141,0xb6ac9c)
    box((x0+x1)/2,lip+.055,(z0+z1)/2,w+.241,.141,d+.241,0xd9cfc1)
    for(let i=0;i<=n;i++){
      if(d>0&&(i===0||i===n))continue
      column(x0+w*i/n,lip+.117,z0+d*i/n,1.002)
    }
    for(const h of detail?[.24,.54,.83,1.119]:[.36,1.119])
      beam(x0,lip+h,z0,x1,lip+h,z1,h>1?.073:.031,h>1?dark:0x717974)
  }
  for(let j=0;j<2;j++){
    const first=-end+j*(run+landing),top=lip-j*.5*drop
    for(let k=0;k<10;k++){
      const h=top-(k+.5)*rise-floor
      const z=first+(k+.5)*tread
      // Underlap the centimetre-grid terrain seam at the top of the flight.
      const lap=!j&&!k?.049:0
      box(0,floor+h/2-.017,z-lap/2,2*stair,h+.034,tread+lap,0xb7b2a8)
      if(detail)box(0,floor+h+.004,z+tread/2-.029,2*stair-.13,.014,.047,0xded4bc)
    }
  }
  box(0,floor+.25*drop,-end+run+landing/2,2*stair,.5*drop,landing,0xc4bcab)
  for(const side of sides){
    const x=stair*side
    for(const [z0,z1] of [[-end,-end+run],[-end+run,-end+run+landing],[-end+run+landing,foot]]){
      const y0=ramp(z0),y1=ramp(z1)
      for(const u of [x-.08,x+.08]){
        m.quad(p(u,floor-.03,z0),p(u,floor-.03,z1),p(u,y1+.15,z1),p(u,y0+.15,z0),0xb3ab9c,'stone')
      }
      beam(x,y0+.138,z0,x,y1+.138,z1,.167,0xc5bcae)
      for(const h of [.31,1.119])beam(x,y0+h,z0,x,y1+h,z1,h>.5?.071:.039,dark)
      if(z0>-end)column(x,y0+.12,z0,1.0)
      if(z1-z0>2)column(x,(y0+y1)/2+.12,(z0+z1)/2,.998)
    }
    column(x,floor+.12,foot,1.0)
    box(x,floor+.07,foot,.161,.141,.094,0xb0ab9a)
    if(detail){
      const x=side*(half-.11)
      box(x,floor+.14,0,.079,.28,end*2-.14,0x74706b)
      for(const z of [-3.9,-1.4,1.1,3.6])
        box(x,floor+1.06,z,.109,.109,.51,0xf5d6a5,'lit')
    }
  }
  // Shopfronts below the four-metre walkway. Use the anonymous shop bays
  // documented by the facilities department, without suggesting tenants.
  const face=wall(m,{...frame(q(0,end-.081),yaw+Math.PI),w:2*half,yaw:yaw+Math.PI})
  const width=(2*half-1.62)/5
  for(let i=-2;i<=2;i++){
    const x=width*i
    face.panel(x,floor+1.39,.021,width-.235,2.63,dark)
    for(let j=0;j<4;j++){
      const u=x+width*((j+.5)/4-.5)
      face.panel(u,floor+1.34,.048,width*.25-.12,2.42,0x638690,j===1?'lit':'darkGlass')
      if(detail){
        face.panel(u,floor+2.18,.077,width*.25-.1,.059,dark)
        if(j===1||j===2)face.box(u+(j===1?.44:-.44),floor+1.08,.093,.037,.56,.059,zinc)
      }
    }
    face.panel(x,floor+2.83,.061,width-.17,.257,0x776660)
  }
}

function hall(m:Model,b:Building,detail:boolean){
  const H=b.height,edges=faces(b.plan[0])
  const front=edges.reduce((a,c)=>Math.cos(a.yaw)>Math.cos(c.yaw)?c:a)
  const roof=frame(b.center,yaw)
  m.prism(b.plan,0,H-.34,0xd5c2a7,'stone')
  m.prism(b.plan,H-.34,.34,0xc7c7bd,'roof')
  for(const [i,edge] of edges.entries()){
    const f=wall(m,edge)
    const {box,panel,w}=f,main=edge===front
    const span=w-1.52,L=span/2
    const tier=(H-.52)/b.floors
    for(let j=0;j<b.floors;j++){
      const y=tier*j,h=j?tier-1.06:tier-.7
      const cy=y+(j?.49:.16)+h/2
      const wing=(l:number,r:number)=>{
        const count=Math.max(1,Math.round((r-l)/(j?3.13:2.39)))
        const step=(r-l)/count
        for(let k=0;k<count;k++){
          const x=l+(k+.5)*step,code=i*67+j*37+k*17+k*j
          // Repeated dark-framed windows and a high transom in the views
          // from the first-floor dining room.
          const kitchen=!main&&j>0&&k%7<2
          const width=step-(kitchen?.89:j?.33:.113)
          const ht=kitchen?h*.66:h
          const mid=cy+(kitchen?h*.16:0)
          panel(x,mid,.046,width,ht,panes[code%7],code%5===2?'lit':'glass')
          if(!detail)continue
          panel(x,mid+.229*ht,.084,width,.086,dark)
          for(const side of sides)panel(x+side*(width-.052)/2,mid,.094,.062,ht,dark)
          panel(x,mid-ht*.119,.098,.058,ht*.71,dark)
          if(kitchen){
            for(let k=0;k<4;k++)panel(x,mid+(.04*k-.43)*ht,.124,width,.05,zinc)
          }else{
            box(x,mid-ht/2,.098,width+.084,.082,.211,0x62625d)
          }
          if(j===0&&k>0&&k%3===0){
            m.cylinder(f.p(x-step/2,tier/2,.007),.213,tier-.08,0xd7bf9f,'stone',.213,10)
          }
        }
      }
      if(!j&&main){
        wing(-L,-6.82)
        wing(6.82,L)
        porch(m,f,0,true,detail)
      }else wing(-L,L)
      belt(f,(j+1)*tier-.036,-w/2,w/2,detail,.394,.512)
      if(detail){
        panel(0,y+tier-.623,.122,w-.15,.116,0x615e56)
        if(j>0)for(const side of sides)box(side*(L+.25),cy,.093,.359,h,.236,0xdfc9a6,'stone')
      }
    }
    box(0,H-.216,-.046,w,.582,.525,0xe7dfc9,'stone')
    if(detail)box(0,H+.161,-.124,w,.277,.256,0xdad7c8,'roof')
  }
  // The two stereo pairs resolve a blue centre, not individual equipment.
  // Render a shallow standing-seam cover set back from the lighter rim.
  const {p}=roof
  m.box(p(0,H+.136,0),[42.8,.306,20.6],0x577b9b,yaw,'metal')
  if(detail){
    for(let i=-15;i<=15;i++)
      m.box(p(i*1.357,H+.304,0),[.061,.041,20.66],0x7897ac,yaw,'metal')
    for(const dir of sides)
      m.box(p(0,H+.31,dir*10.29),[42.83,.117,.138],0x73899a,yaw,'metal')
  }
  plaza(m,detail)
}

export function southLiving(m:Model,b:Building,detail:boolean){
  if(b.id===dining)hall(m,b,detail)
  else if(dorms.has(b.id))residential(m,b,detail)
}
