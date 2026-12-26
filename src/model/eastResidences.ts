import type { Building, Point, Polygon, Ring } from '../core/types'
import { frame, type Model, type Surface } from './api'
import {courtBays,courtGate,eastSixGate,frontScale,headroom,renderEastRoof} from './eastTowerPlan'
import {residenceDoor} from './residencePlan'
import {towerFace} from './eastTowerFace'
import {elevation,foyer} from './residenceFace'
import {eightStakes} from './eastStakes'
import {sixVestibule} from './eastSix'
import {thirdId as third,thirdPlan,thirdRoof,thirdShade} from '../core/eastThirdPlan'
import {thirdWing} from './eastThirdWing'

// East 4, 5 and 6 remain in residence.ts. The two similar west-facing
// entrances of 6 and 8 have their own local frames and approach paths.
const first='w573626727',second='w573626705'
const sixth='w956998276',seventh='w956998275',eighth='w956998274'
const halls=[first,second,third,seventh,eighth]
export function isEastResidence(b:Building){return halls.includes(b.id)}
const isTower=(id:string)=>id===seventh||id===eighth

const ivory=0xeee7d9, taupe=0xb49d90, clay=0xdb856d, basalt=0x434749
const iron=0x495157, zinc=0xb3b8b6, shade=0x263439, sky=0x618090
const glass=[0x496273,0x526e78,0x3c596b,0x65818b,0x6b878e,0x405762]
const sides=[-1,1]
function axis(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
function wall(m:Model,r:Ring,i:number){
  const f=axis(r[i],r[(i+1)%r.length]),{p,yaw}=f
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='plaster')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const panel=(x:number,y:number,z:number,w:number,h:number,c:number,s:Surface='plaster')=>{
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2
    m.quad(p(a,l,z),p(b,l,z),p(b,t,z),p(a,t,z),c,s)
  }
  const ledge=(a:number,b:number,y:number,z:number,c:number)=>
    m.quad(p(a,y,z),p(b,y,z),p(b,y,0),p(a,y,0),c,'plaster')
  const reveal=(x:number,l:number,h:number,z:number,c:number)=>
    m.quad(p(x,l,0),p(x,l,z),p(x,h,z),p(x,h,0),c,'plaster')
  return {...f,box,panel,ledge,reveal}
}
type Wall=ReturnType<typeof wall>

function entrance(b:Building){
  const r=b.plan[0],id=b.id
  const edge=id===first?2:id===second?0:id===eighth?3:4
  const {w,q}=axis(r[edge],r[(edge+1)%r.length])
  const x=w*(id===first?.714:id===third?.70:.5)
  return {edge,x,width:isTower(id)?courtGate.width:id===third?4.15:4.68,d:isTower(id)?courtGate.d:.55,q}
}

export function eastResidenceBarriers(blocks:Building[]):Polygon[]{
  const result:Polygon[]=[]
  for(const b of blocks){
    if(isEastResidence(b)){
      const {x,width,d,q}=entrance(b),l=x-width/2,r=x+width/2
      result.push([[q(l,0),q(l,d),q(r,d),q(r,0)]])
    }
    if(b.id===sixth||b.id===eighth)result.push(residenceDoor(b)!.surround!)
  }
  return result
}

const porchSteps=[
  {y:.065,h:.143,d:1.62,extra:.14,tint:0xae9e8e},
  {y:.157,h:.066,d:1.24,extra:.10,tint:0xcbbfb1}
]

// East Seven walks up the same two treads that the porch renders.
export function eastSevenSteps(blocks:Building[]){
  const b=blocks.find(b=>b.id===seventh)
  if(!b)return []
  const {x,width,q}=entrance(b)
  return porchSteps.map(({y,h,d,extra})=>{
    const a=(width+extra)/2
    const plan:Polygon=[[q(x-a,0),q(x+a,0),q(x+a,d),q(x-a,d)]]
    return {plan,top:y+h/2}
  })
}

function porch(m:Model,b:Building,detail:boolean){
  const {edge,x,width,d}=entrance(b)
  const f=wall(m,b.plan[0],edge),{box,panel,p,yaw}=f
  const tall=isTower(b.id),cap=tall?courtGate.cap:3.21,piers=tall?.59:.33
  const gap=width-2*piers,head=tall?.62:.43,metal=tall?basalt:0x76645a
  panel(x,cap/2,.104,gap,cap,0x405e69,'darkGlass')
  box(x,cap-head/2,d*.5,width,head,d,metal,'stone')
  for(const s of sides)box(x+s*(width-piers)/2,(cap-head)*.5,d*.5,piers,cap-head,d,metal,'stone')
  const y=tall?courtGate.y:2.72
  box(x,y,1.06,width+.38,.105,2.18,zinc,'metal')
  // Both entrance treads fit below the pedestrian controller's 20 cm step.
  for(const t of porchSteps)box(x,t.y,t.d/2,width+t.extra,t.h,t.d,t.tint,'stone')
  if(!detail)return
  box(x,y+.076,1.15,width+.16,.049,1.89,0x557d8b,'glass')
  for(let k=1;k<6;k++){
    const u=x+gap*(k/6-.5)
    panel(u,(cap-head)/2,.144,.069,cap-head,zinc,'metal')
    if(k%2)box(u,y-.076,1.14,.064,.086,2.11,iron,'metal')
  }
  for(const s of sides){
    panel(x+s*gap*.25,1.19,.158,gap*.47,.076,0x8faab4)
    box(x+s*.17,1.27,.209,.046,.622,.054,zinc,'metal')
    box(x+s*width*.32,y-.074,.95,.63,.056,.18,0xffeec4,'lit')
  }
  for(const yy of tall?[2.58,3.36,4.91]:[2.42])panel(x,yy,.173,gap,.083,zinc,'metal')
  if(tall)m.sign(b.name,p(x,cap-head*.5,d+.021),2.75,.48,yaw,0xffedc8)
  else{
    // A short canopy hides the lintel when walking up to the doors.
    box(x,y+.05,2.155,2.74,.441,.106,metal,'metal')
    m.sign(b.name,p(x,y+.05,2.23),2.19,.34,yaw,0xffedc8)
  }
}

// Flush room windows and inset stairwell glazing. All window components
// use one-sided geometry with the shared double-sided scene materials.
function rooms(f:Wall,detail:boolean,R:number,N:number,n:number,offset:number,door?:number,narrow=false){
  const {w,panel}=f,pitch=w/n
  const span=n===1?1.14:Math.min(narrow?1.74:2.12,pitch*.59)
  for(let k=0;k<n;k++){
    const center=(k+.5)*pitch
    if(door!==undefined&&Math.abs(center-door)<2.45)continue
    const x=door===undefined?center:door+Math.sign(center-door)*Math.max(3.74,Math.abs(center-door))
    if(detail&&n>4&&k%4===1){
      const u=x-pitch*.434
      f.box(u,N*R/2,.083,.098,N*R,.127,0x968c83,'metal')
    }
    for(let j=0;j<N;j++){
      const y=R*(j+.554),tone=offset+k*5+j*3
      const h=n===1?1.49:1.75
      panel(x,y,.049,span,h,glass[tone%6],detail&&tone%11===0?'lit':'darkGlass')
      if(!detail)continue
      panel(x,y,.076,.065,h,zinc,'metal')
      panel(x,y+.421,.079,span,.054,zinc,'metal')
      panel(x,y-h*.5,.096,span+.145,.119,ivory)
      if(j>0&&n>4&&tone%7===1){
        const u=x+span*.25
        f.box(u,y-h*.5-.25,.231,.81,.441,.41,0xd5d0c6,'metal')
        for(let t=-1;t<=1;t++)panel(u,y-h*.5-.25+.085*t,.45,.559,.046,0x828481,'metal')
      }
    }
  }
  if(door!==undefined){
    panel(door,(N+1)*R/2,.133,4.08,(N-1)*R,basalt,'stone')
    for(let j=1;j<N;j++){
      const y=(j+.477)*R
      panel(door,y,.151,3.33,2.38,sky,'glass')
      if(detail){
        for(const s of sides)panel(door+s*.55,y,.187,.056,2.38,iron,'metal')
        panel(door,y+.391,.193,3.33,.063,zinc,'metal')
      }
    }
  }
}

const galleryDepth=.914,galleryStairs=[4,10]
/** Low shop awning and roof rail, plus the pre-existing balcony bands,
 * two stair rooms and porch on the high bar. Leave the walk open below. */
export function eastThirdOverhangs(b:Building,add:(plan:Polygon,lower:number,upper:number)=>void){
  if(b.id!==third)return
  const {main,strip}=thirdPlan(b.plan[0])
  const {start,end,lower,upper,depth}=thirdShade
  add([strip(start,end,0,depth)],lower,upper)
  add([strip(thirdRoof.start,thirdRoof.end,-.33,-.14)],thirdRoof.high,thirdRoof.high+.56)
  const side=axis(main[1],main[2]),street=axis(main[2],main[3])
  const band=(f:typeof side,a:number,c:number,z:number,t:number,base:number,top:number)=>
    add([[f.q(a,z),f.q(c,z),f.q(c,t),f.q(a,t)]],base,top)
  const H=b.height,R=(H-.82)/b.floors,g=galleryDepth
  band(side,0,side.w,0,g+.022,R,H+.03)
  band(street,-g,street.w,0,g+.022,R,H+.03)
  for(const k of galleryStairs){
    const u=(k+.5)*street.w/15
    band(street,u-2.205,u+2.205,-7.305,-2.035,H-.035,H+2.048)
  }
  const {x,width,d}=entrance(b)
  band(street,x-width/2,x+width/2,0,d,0,3.21)
  band(street,x-width/2-.19,x+width/2+.19,0,2.23,2.55,3)
}

/** East 2 and 3 have six continuous light balcony bands. The aerial
 * view shows the railings wrapping the short ends facing the stream. */
function gallery(f:Wall,b:Building,detail:boolean,end:boolean,R:number){
  const {w,panel,ledge,reveal}=f,n=end?4:15,pitch=w/n,H=b.height
  const pale=b.id===third,d=galleryDepth
  const l=end?0:-d,r=end?w+d:w
  const entry=pale&&!end?entrance(b):undefined
  for(let j=0;j<b.floors;j++){
    const y=j*R,z=j?d:.165
    const a=j?l:0,c=j?r:w
    panel(w/2,y+R*.54,.043,w-.095,R*.84,shade,'darkGlass')
    // Leave an actual opening through the lower balustrade at East 3.
    const spans=j===0&&entry?[[a,entry.x-entry.width/2],[entry.x+entry.width/2,c]]:[[a,c]]
    for(const [left,right] of spans){
      const x=(left+right)/2
      panel(x,y+.531,z,right-left,1.008,ivory)
      if(!detail)continue
      ledge(left,Math.min(right,w),y+.137,z,0xe2ddcd)
      panel(x,y+1.096,z+.022,right-left,.061,zinc,'metal')
      panel(x,y+1.203,z+.022,right-left,.047,iron,'metal')
    }
    if(!detail)continue
    for(let k=0;k<n;k++){
      const u=(k+.5)*pitch,tone=k*5+j*3
      if(j===0&&entry&&Math.abs(u-entry.x)<entry.width/2)continue
      panel(u,y+R*.61,.065,pitch*.665,R*.55,glass[tone%6],tone%9===3?'lit':'darkGlass')
      panel(u,y+R*.61,.087,.06,R*.55,zinc,'metal')
      panel(u,y+R*.74,.102,pitch*.67,.064,zinc,'metal')
      for(const sign of sides)panel(u+sign*pitch*.24,y+1.107,z+.021,.053,.22,zinc,'metal')
    }
  }
  ledge(l,end?w:r,H-.36,d,ivory)
  panel((l+r)/2,H-.167,d,r-l,.392,0xbca699)
  for(let k=0;k<=n;k++){
    const u=k*pitch
    if(detail||k===(end?0:n))reveal(u,R,H,d,0xc2afa1)
    if(k<n||!end)panel(u,(R+H)/2,d+.016,.158,H-R,0xb8a091)
  }
  if(end)return
  // Two deep stair strips have different finishes on the two long bars.
  for(const k of galleryStairs){
    const u=(k+.5)*pitch,lo=R,sw=pitch*.93
    const col=pale?taupe:0x403735
    panel(u,(H+lo)/2,d+.075,sw,H-lo,col,pale?'mosaic':'stone')
    if(detail)for(const s of sides)reveal(u+s*sw/2,lo,H,d+.079,col)
    for(let j=1;j<b.floors;j++){
      const y=(j+.56)*R
      panel(u,y,d+.102,pale?1.41:sw*.71,pale?1.12:2.48,pale?sky:0x345262,'darkGlass')
      if(detail)panel(u,y,d+.129,.057,pale?1.12:2.48,zinc,'metal')
    }
    headroom(f,u,H,detail)
  }
}

function lowRise(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,R=(H-.82)/b.floors
  const one=b.id===first,two=b.id===second,base=one?0xb7aaa0:0xb6a193
  const door=entrance(b)
  let top=r
  if(!one&&!two){
    const wing=thirdPlan(r)
    top=wing.main
    thirdWing(m,wing,detail)
  }
  m.prism([top],0,H,base,'mosaic')
  m.prism([top],H,.079,0xa7a199,'roof')
  for(let i=0;i<top.length;i++){
    const f=wall(m,top,i),{w,panel,box}=f
    if(detail){
      box(w/2,H+.12,-.055,w,.235,.196,0xd7cbbb)
      if(w>12)panel(w/2,.267,.029,w,.528,0x82786d,'stone')
    }
    if(one){
      if(i===1)rooms(f,detail,R,b.floors,1,i)
      else if(i===2){
        rooms(f,detail,R,b.floors,15,i,door.x,true)
        headroom(f,door.x,H,detail)
      }else if(i===0)rooms(f,detail,R,b.floors,14,i)
      else if(i===3)rooms(f,detail,R,b.floors,2,i)
    }else if(i===1||i===2)gallery(f,b,detail,i===1,R)
    else if(i===0)rooms(f,detail,R,b.floors,17,i,two?door.x:undefined)
    else if(two)rooms(f,false,R,b.floors,2,i)
    else for(let j=3;j<b.floors;j++)
      panel(w/2,(j+.61)*R,.06,1.01,1.67,sky,'darkGlass')
  }
  porch(m,b,detail)
}

// Recessed pairs of windows behind continuous white cheeks. The thin
// sections extend up the entire shaft, with just the sills split by floor.
function towerBays(f:Wall,b:Building,detail:boolean,front:boolean,R:number){
  const {w,panel,ledge,reveal}=f,H=b.height,B=R*2
  // The campus axonometric shows four pairs facing the courtyard.
  // Keep the stair band on the longer, outward-facing elevation.
  const low=B+.19,mid=(low+H)*.5,height=H-low
  for(const {k,pitch,stair,x,sw} of courtBays(w,front)){
    const inner=front&&(k===1||k===2)
    const u=inner?x+Math.sign(x-w/2)*pitch*.28:x
    const span=pitch*(inner?.323:.62)
    for(const j of [0,1]){
      panel(u,(j+.55)*R,.089,span,2.05,0x395863,'darkGlass')
      if(detail)for(const s of sides)
        panel(u+s*span*.18,(j+.55)*R,.116,.072,2.05,zinc,'metal')
    }
    if(k===stair){
      panel(x,mid,.058,sw,height,0x984f41)
      for(let j=2;j<b.floors;j++){
        const y=j*R
        panel(x-sw*.112,y+R*.617,.102,sw*.677,R*.594,0x324754,'darkGlass')
        panel(x+sw*.375,y+R*.54,.096,sw*.182,R*.44,sky,'glass')
        if(detail){
          panel(x-sw*.112,y+.895,.198,sw*.701,.325,clay)
          panel(x-sw*.112,y+1.18,.226,sw*.705,.075,zinc,'metal')
        }
      }
    }else{
      panel(x,mid,.052,sw,height,0xc8c4b6)
      for(const s of sides){
        const edge=x+s*sw*.5
        panel(edge-s*.143,mid,.94,.287,height,ivory)
        reveal(edge,low,H,.94,ivory)
        if(detail)reveal(x+s*sw*.091,low,H,.94,ivory)
      }
      panel(x,mid,.952,sw*.183,height,ivory)
      if(detail)for(const s of sides)panel(x+s*.105,mid,.984,.054,height,zinc,'metal')
      for(let j=2;j<b.floors;j++){
        const y=j*R
        panel(x,y+.51,.927,sw,.942,ivory)
        if(!detail){panel(x,y+R*.57,.089,sw*.88,R*.74,0x42616a,'darkGlass');continue}
        ledge(x-sw/2,x+sw/2,y+.211,.96,ivory)
        for(const h of [1.07,1.186])panel(x,y+h,.961,sw,.057,zinc,'metal')
        for(const s of sides){
          const u=x+s*sw*.265,idx=k*5+j*3+s+1
          panel(u,y+R*.547,.129,sw*.359,R*.762,glass[idx%6],idx%9===1?'lit':'darkGlass')
          panel(u,y+R*.547,.142,.061,R*.76,iron,'metal')
          panel(u,y+R*.722,.168,sw*.35,.072,iron,'metal')
          panel(u,y+1.081,.974,.042,.243,zinc,'metal')
        }
      }
      ledge(x-sw/2,x+sw/2,H-.19,.95,ivory)
      panel(x,H-.189,.946,sw,.47,ivory)
    }
  }
}

function tower(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,R=(H-.64)/b.floors,B=2*R
  // East 8 has two extra returns near the rear corner. Each elevation
  // follows its own outline, including the short stepped wing.
  const north=b.id===eighth,outer=north?0:1,front=north?3:4
  const ends=north?[1,4,5,9]:[0,2,5]
  m.prism(b.plan,0,B,north?0x84949c:basalt,'stone')
  m.prism(b.plan,B,H-B,north?0xeca38f:clay,north&&detail?'residenceTile':'mosaic')
  m.prism(b.plan,H,.104,0x968d84,'roof')
  renderEastRoof(m,b,detail)
  r.forEach((_,i)=>{
    const f=wall(m,r,i),{w,box,panel}=f
    if(north&&i===outer){
      // The two tall frontages have slightly different lengths. Keep the
      // opposite courtyard, porch, stepped return and roof room independent.
      const g=elevation(m,r[i],r[i+1],frontScale(w))
      const {plinth,x,width,pier,top,head,glass}=eastSixGate
      g.face(g.w*.5,(B+plinth)*.5,.016,g.w,plinth-B,0x84949c,'stone')
      g.box(g.w*.5,plinth,.19,g.w+.06,.158,.67,0x84949c,'metal')
      if(detail)g.face(g.w*.5,plinth-.22,.02,g.w,.22,0x3f4748,'stone')
      sixVestibule(m,g,detail,b.name)
      if(detail)eightStakes(m)
      foyer(m,g,x,width-2*pier,top-head,glass,b.id)
      towerFace(m,b,g,i,detail,true)
      return
    }
    if(i===outer||i===front)towerBays(f,b,detail,i===front,R)
    else{
      const end=ends.includes(i),court=i===front-1
      const count=end?1:court?8:Math.max(2,Math.round(w/4.4)),pitch=w/count
      for(let k=0;k<count;k++){
        const x=(k+.5)*pitch,span=end?1.18:pitch*.495
        if(court){
          panel(x,(B+H)/2,.037,pitch*.87,H-B,ivory)
          if(detail)for(const s of sides)
            panel(x+s*pitch*.39,(B+H)/2,.121,.074,H-B,0xadaba1,'metal')
        }
        for(let j=0;j<b.floors;j++){
          const y=(j+.562)*R,idx=i+j*3+k
          panel(x,y,.079,span,1.602,glass[idx%6],detail&&idx%9===0?'lit':'darkGlass')
          if(detail){
            panel(x,y,.106,.06,1.602,iron,'metal')
            panel(x,y-.813,.124,span+.173,.12,ivory)
          }
        }
      }
    }
    box(w/2,B,.107,w,.144,.354,basalt,'metal')
  })
  porch(m,b,detail)
}

export function eastResidence(m:Model,b:Building,detail:boolean){
  if(isTower(b.id))tower(m,b,detail)
  else if(isEastResidence(b))lowRise(m,b,detail)
}
