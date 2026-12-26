import type {Model} from './api'
import type {Face} from './residence'
import {doorOrder,oldEast,entranceStep,entryLamps,fourDoor,fourStair} from './residencePlan'

// BWC 1971, photo 5 identifies East 4. No independent view of East 5.
// The lower openings occupy a different grid from the slats above.
const windows=[
  [12.08,12.49,.94,2.88],[13.06,13.45,.94,2.88],[14.22,14.61,.94,2.88],
  [20.75,23.20,.82,3.04]
]
const steel=0x42494e,edge=0x717a7c,stone=0xb3afaa

/** Cut the lower tile strips wherever they cross a window. Reuse the
 * same absolute UVs and end points as the upper floors and the reveals. */
export function fourTiles(l:number,r:number,lo:number,hi:number,
  emit:(a:number,b:number,y:number,h:number)=>void){
  for(const [a,b,sill,head] of windows){
    if(b<=l||a>=r||sill>=hi||head<=lo)continue
    if(a>l)emit(l,a,lo,hi)
    const x=Math.max(l,a),z=Math.min(r,b)
    if(lo<sill)emit(x,z,lo,sill)
    if(hi>head)emit(x,z,head,hi)
    l=z
  }
  if(r>l)emit(l,r,lo,hi)
}

function lowerWindows(m:Model,f:Face,detail:boolean){
  const {p,face,shelf,returnWall}=f
  for(const [i,[a,b,sill,head]] of windows.entries()){
    const wide=i===3,x=(a+b)/2,w=b-a,h=head-sill,y=(head+sill)/2
    if(!detail){face(x,y,.035,w,h,0x41434b,'darkGlass');continue}
    const d=-.124
    m.quad(p(a,sill,d),p(b,sill,d),p(b,head,d),p(a,head,d),0x45454c,'eastGlass',[i*4,2,i*4+1,3])
    returnWall(a,sill,head,0,d,edge)
    returnWall(b,sill,head,d,0,edge)
    shelf(x,sill,w,d,0,stone)
    shelf(x,head,w,0,d,edge)
    if(wide){
      for(const k of [1,2])face(a+k*w/3,y,d+.03,.054,h,steel,'metal')
      face(x,head-.38,d+.031,w,.042,steel,'metal')
    }else{
      for(const u of [a+.017,b-.017])face(u,y,d+.023,.034,h,steel,'metal')
      for(const v of [1.78,2.48])face(x,v,d+.027,w,.069,steel,'metal')
    }
  }
}

/** Closed double doors under the stair glazing. Keep a sill on the
 * existing two walkable treads. No pass-through into the simulated hall. */
export function eastPairDoor(m:Model,f:Face,detail:boolean){
  const {p,box,face,yaw}=f
  const {x,width,sill,head,clear,glass,shade,span,reach}=fourDoor
  const half=clear/2,l=x-half,r=x+half,code=8*doorOrder.indexOf(oldEast[0])+half
  lowerWindows(m,f,detail)
  sideRails(m,f,detail)
  for(const t of entranceStep)box(x,t.y,t.z,width+t.extra,t.h,t.d,stone,'stone')
  m.quad(p(l,sill,glass),p(r,sill,glass),p(r,head,glass),p(l,head,glass),
    0x40666b,'foyerGlass',[-half,code,half,code])
  if(detail){
    for(const u of [l,r])box(u,(head+sill)/2,.211,.074,head-sill,.422,steel,'metal')
    box(x,head,.211,clear+.08,.064,.422,steel,'metal')
  }else{
    for(const u of [l,r]){
      face(u,(head+sill)/2,.422,.074,head-sill,steel,'metal')
      f.returnWall(u,sill,head,0,.422,steel)
    }
    face(x,head,.422,clear+.08,.064,steel,'metal')
    f.shelf(x,head,clear,0,.422,steel)
  }
  face(x,2.181,.418,clear,.061,steel,'metal')
  face(x,1.198,.418,.052,1.974,steel,'metal')
  // Five cantilevers meet two lateral purlins. The shallow pane and
  // all five arms are present in both distance bands.
  box(shade,3.279,reach*.5,span,.042,reach,0x789093,'glass')
  for(let i=-2;i<=2;i++)box(shade+i*.793,3.193,reach*.5,.092,.13,reach,steel,'metal')
  const sign=20.30
  if(!detail){
    face(sign,1.883,.05,.672,.35,0xf3eee8)
    face(sign,1.62,.05,.672,.176,0xb63728,'plaster')
    return
  }
  box(sign,1.883,.025,.672,.35,.05,0xf3eee8)
  box(sign,1.62,.025,.672,.176,.05,0xb63728,'plaster')
  for(const v of [.38,1.858])box(shade,3.172,v,3.304,.073,.074,edge,'metal')
  for(const u of [l+.092,r-.092])face(u,1.215,.417,.041,1.89,steel,'metal')
  for(const u of [x-.109,x+.109]){
    box(u,1.314,.54,.034,.655,.052,0x858080,'metal')
    for(const y of [1.057,1.571])box(u,y,.461,.031,.034,.15,edge,'metal')
  }
  for(const u of [x-.765,x+.765])box(u,2.104,.459,.433,.036,.071,edge,'metal')
  for(const offset of entryLamps(width)){
    box(x+offset,3.096,1.601,.53,.068,.149,steel,'metal')
    face(x+offset,3.081,1.679,.413,.036,0xffe4b2,'opal')
  }
  m.sign('东园四舍',p(sign,1.883,.058),.611,.181,yaw,0xae4534,'serif',0,.54)
  m.sign('邮政编码 610207',p(sign,1.62,.059),.592,.067,yaw,0xffefe0,'sans-serif',0,.45)
}

// The right reveal is visible in photo 5. Its depth and the continuation
// of the stairwell beyond the photographed landing are inferred.
export function stairWall(m:Model,f:Face,lo:number,hi:number,k:number,detail:boolean,last:boolean){
  const {x,width,depth:d}=fourStair,l=x-width/2,r=x+width/2
  const {p,face}=f
  if(!detail){face(x,(lo+hi)/2,.035,width,hi-lo,0x594949,'darkGlass');return}
  const u=(k%9)*2
  m.quad(p(l,lo,d),p(r,lo,d),p(r,hi,d),p(l,hi,d),0x685e61,'eastGlass',[u,34,u+1,35])
  for(const [a,b,v] of [[0,d,l],[d,0,r]]){
    m.quad(p(v,lo,a),p(v,lo,b),p(v,hi,b),p(v,hi,a),0xd68e81,'residenceTile',[a,lo,b,hi])
  }
  if(k===1)f.shelf(x,lo,width,d,0,stone)
  if(last)f.shelf(x,hi,width,0,d,stone)
  // Three intersections are visible beyond the nearer left edge.
  for(const i of [-1.39,-.49,.41,1.31])face(x+i,(lo+hi)*.5,d+.03,.032,hi-lo,steel,'metal')
  for(const y of [.67,1.345,2.12,2.87])face(x,lo+y,d+.035,width,.033,steel,'metal')
}

// Photos 5 and 10 show a thin guard on the wall. Its full depth is
// inside the existing 39 cm facade clearance. Only the door has a canopy.
function sideRails(m:Model,f:Face,detail:boolean){
  const {face,p}=f
  for(const [l,r] of [[.24,16.75],[20.74,f.w-.24]]){
    face((l+r)*.5,3.365,.31,r-l,.043,edge,'metal')
    m.quad(p(l,3.387,.31),p(r,3.387,.31),p(r,3.387,0),p(l,3.387,0),edge,'metal')
    if(!detail)continue
    face((l+r)*.5,3.182,.17,r-l,.016,steel,'metal')
    const count=Math.ceil((r-l)/.426),step=(r-l)/count
    for(let i=0;i<count;i++){
      const low=l+(i+.5)*step
      for(const side of [-1,1]){
        const top=low+.41*step*side
        m.quad(p(low-.005,3.175,.17),p(low+.005,3.175,.17),
          p(top+.005,3.36,.30),p(top-.005,3.36,.30),edge,'metal')
      }
    }
  }
}
