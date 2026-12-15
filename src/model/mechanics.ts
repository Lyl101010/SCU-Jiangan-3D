import type { Building, Point, Polygon } from '../core/types'
import { frame, type Model, type Surface } from './api'

const civil='w599652567',mechanicsLab='w337931367',annex='w599652561'
const white=0xebeae2,aluminium=0xc7cdcc,iron=0x48575b,foam=0xa7b9b6
const sides=[-1,1]
export function isMechanics(b:Building){
  return b.id===civil||b.id===mechanicsLab||b.id===annex
}

function edge(a:Point,b:Point) {
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,width:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
type Axis=ReturnType<typeof edge>
function wall(m:Model,a:Point,b:Point,detail:boolean) {
  const f=edge(a,b),{p,yaw}=f
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const face=(x:number,w:number,y0:number,y1:number,z:number,c:number,s:Surface='metal')=>{
    const i=x-w/2,j=x+w/2
    m.quad(p(i,y0,z),p(j,y0,z),p(j,y1,z),p(i,y1,z),c,s)
  }
  const base=()=>face(f.width/2,f.width,.024,.532,.012,0xa3a6a2,'plaster')
  // The recessed side returns and sill are visible on oblique approaches.
  // The repeated interior glazing bars share the metal surface batch.
  const glass=(x:number,w:number,lo:number,hi:number,nx:number,ny:number,c:number,
    frameColor=0x98a4a5,s:Surface='darkGlass')=>{
    face(x,w,lo,hi,.041,c,s)
    if(!detail)return
    for(let i=0;i<=nx;i++){
      const u=x+w*(i/nx-.5),jamb=i===0||i===nx
      face(u,jamb ? .087 : .052,lo,hi,.078,frameColor)
      if(jamb){
        const side=u+(i===0?-.0435:.0435)
        m.quad(p(side,lo,-.009),p(side,lo,.078),p(side,hi,.078),p(side,hi,-.009),iron,'metal')
      }
    }
    for(let i=1;i<ny;i++){
      const y=lo+(hi-lo)*i/ny
      face(x,w,y-.026,y+.026,.094,frameColor)
    }
    box(x,lo,.068,w+.14,.076,.165,aluminium)
    face(x,w+.066,hi-.048,hi+.061,.11,iron)
  }
  return {...f,box,face,base,glass,detail,m}
}
type Wall=ReturnType<typeof wall>

function entry(f:Wall,x:number,w:number,h:number) {
  const {box,face,glass,detail}=f
  glass(x,w,.102,h,2,1,0x385661,0x7c8a8d,'glass')
  if(!detail)return
  // At eye height keep handles and door frames within the wall capsule
  // allowance, including the camera's 13 cm near clipping distance.
  face(x,w-.057,1.12,1.18,.095,0xa6bcbe)
  box(x,2.45,.102,w+.064,.139,.111,0x8e9a9d)
  for(const d of sides){
    box(x+d*(w/2+.086),h/2,.076,.153,h,.156,iron)
    box(x+d*.15,1.35,.136,.043,.77,.052,0xe4dfd2)
    for(const y of [1.04,1.66])box(x+d*.15,y,.089,.04,.043,.12,0xa4a6a4)
  }
}

function suspendedCanopy(f:Wall,x:number,w:number,h:number,run:number){
  const {box,m,p}=f
  box(x,h,run/2,w,.183,run+.07,0x8b9899)
  if(!f.detail)return
  box(x,h-.016,run+.033,w+.03,.085,.074,aluminium)
  for(const side of sides){
    const u=x+side*(w/2-.34)
    m.beam(p(u,h+1.34,.118),p(u,h+.091,run-.13),.053,.054,0x636d6c)
    box(u,h+1.34,.089,.163,.18,.123,iron)
    box(x+side*w*.224,h-.109,run/2,.54,.047,.108,0xf1e6cd,'lit')
  }
}

/** Each side uses the corresponding pair of footprint vertices, retaining
 * the slight shear in the mapped buildings. The narrow west wing is flat. */
function foldedRoof(m:Model,front:Axis,rear:Axis,H:number,tint:number,detail:boolean){
  const at=(x:number,t:number,y:number):[number,number,number]=>{
    const a=front.q(front.width*x,0),b=rear.q(rear.width*(1-x),0)
    return [a[0]+(b[0]-a[0])*t,y,a[1]+(b[1]-a[1])*t]
  }
  const eave=H-.688,top=H-.098
  for(const t of [0,1]){
    const a=t,c=1-t
    m.quad(at(a,t,eave),at(c,t,eave),at(c,.5,top),at(a,.5,top),tint,'metal')
    if(!detail)continue
    const count=Math.round(front.width/1.36)
    for(let i=1;i<count;i++){
      const x=i/count,d=.018/front.width
      const l=t?x+d:x-d,r=t?x-d:x+d
      m.quad(at(l,t,eave+.019),at(r,t,eave+.019),at(r,.5,top+.019),at(l,.5,top+.019),
        0x8499a9,'metal')
    }
  }
  m.beam(at(0,.5,H-.072),at(1,.5,H-.072),.62,.144,0xabb8bd)
}

// The low roofs end against taller walls. Mitre only their three or four
// exposed edges, leaving the ends open and the party wall unobstructed.
function coping(m:Model,path:Point[],base:number,h:number,width:number,c:number) {
  const normals=path.slice(1).map((b,i)=>{
    const yaw=edge(path[i],b).yaw
    return [Math.sin(yaw),Math.cos(yaw)]
  })
  const offset=(d:number)=>path.map(([x,z],i):Point=>{
    const a=normals[i-1]??normals[0],b=normals[i]??a
    const k=d/(1+a[0]*b[0]+a[1]*b[1])
    return [x+k*(a[0]+b[0]),z+k*(a[1]+b[1])]
  })
  m.prism([[...offset(width/2-.049),...offset(-width/2-.049).reverse()]],base,h,c,'metal')
}

function eaves(f:Wall,H:number,short=false) {
  const {width:w,box,face}=f
  const top=H-(short ? .071 : .5)
  box(w/2,top-.375,-.046,w+.155,.75,.396,0xd3d8d6)
  if(!f.detail)return
  box(w/2,top-.018,-.041,w+.172,.087,.431,0xaeb9b8)
  face(w/2,w,top-.779,top-.721,.166,0x808b8d)
  const n=Math.round(w/1.17)
  for(let j=1;j<n;j++)face(w*j/n,.025,top-.692,top-.088,.163,0xbcc7c5)
}

// Small tilted panes give the long ribbons a few changes in reflection.
// Keep the blade and frame entirely above head height.
function tiltPane(f:Wall,u:number,w:number,lo:number,hi:number) {
  const {m,p}=f,l=u-w/2,r=u+w/2
  m.quad(p(l,lo,.251),p(r,lo,.251),p(r,hi,.08),p(l,hi,.08),0x405458,'darkGlass')
  for(const x of [l,r])m.beam(p(x,lo,.251),p(x,hi,.08),.043,.047,0x8e9a9b)
  f.face(u,w+.044,lo-.02,lo+.043,.264,iron)
}

function twoLevels(f:Wall,x0:number,x1:number,n:number,H:number,green=false){
  const {glass,box,face,detail}=f,pitch=(x1-x0)/n
  const upper=H-(green?1.426:.99)
  for(let i=0;i<n;i++){
    const u=x0+pitch*(i+.5),w=pitch-(green ? .86 : .66),frames=Math.max(2,Math.round(w/1.36))
    glass(u,w,.96,H*.405,frames,2,i%3?0x43565b:0x526b70)
    glass(u,w,H*.56,upper,frames,2,green?0x537379:0x536878,0x9dabad,'glass')
    if(!detail)continue
    if(i%6===2&&n>=4)tiltPane(f,u+w*(1.5/frames-.5),w/frames-.049,(H*.56+upper)/2+.022,upper-.044)
    const gap=H*.48
    face(u,w+.076,gap-.19,gap+.19,.028,green?0xa8bab6:0xd0cfca)
    if(i%2===1)box(x0+pitch*i,H*.445,.088,.106,H*.885,.13,0xb6bdba)
  }
}

function civilFront(f:Wall,H:number,main:boolean){
  const {width:w,face,box,glass,detail}=f
  const gate=8.47,l=main?gate+2.07:.81
  if(main){
    // The narrow vertical break in the south-facing ribbon is the
    // estimated pedestrian entrance. The delivery bay is on the east end.
    entry(f,gate,3.06,3.24)
    glass(gate,3.06,3.61,H-1.57,3,5,0x506978,0x8c9b9e,'glass')
    for(const d of sides)box(gate+d*1.787,(H-1.18)/2,.065,.258,H-1.18,.194,0xd2d5d0)
    suspendedCanopy(f,gate,4.42,3.407,1.63)
  }
  const run=(from:number,to:number,n:number)=>{
    const pitch=(to-from)/n
    for(let i=0;i<n;i++){
      const x=from+(i+.5)*pitch,width=pitch-(i%4===3 ? .77 : .237)
      glass(x,width,.98,4.056,4,3,i%4===2?0x597479:0x465a5e)
      glass(x,width,5.36,9.39,4,3,i%2?0x4f6672:0x607685)
      if(!detail)continue
      if(i%4===1)tiltPane(f,x+width*.125,width*.25-.057,8.08,9.347)
      if(i%2===0)box(x-pitch/2,5.54,.069,.129,11.042,.168,0xb6c0bd)
      for(let j=0;j<5;j++){
        const u=x+pitch*(j/5-.5)
        face(u,.021,4.19,5.231,.023,0xc3c9c6)
        face(u,.027,9.48,H-1.33,.024,0xc3c9c6)
      }
    }
  }
  if(main)run(.31,gate-2.094,1)
  run(l,w-.88,main?8:10)
}

function civilEnd(f:Wall,H:number){
  const {width:w,glass,box,face,detail}=f,x=w/2
  face(x,5.85,.08,4.42,.051,0x7d8789)
  glass(x,5.8,4.86,H-1.429,4,4,0x698389,0x516164,'glass')
  for(const d of sides){
    glass(x+d*w*.281,2.83,1.12,H-1.428,2,7,0x516975,0x829193,'glass')
    box(x+d*2.957,2.256,.069,.174,4.51,.19,iron)
  }
  box(x,4.551,.319,6.63,.346,.689,aluminium)
  if(!detail)return
  for(let j=1;j<=21;j++)face(x,5.737,j*.198,j*.198+.029,.091,0x566163)
  for(let j=1;j<=36;j++)face(w*j/37,.023,.62,H-.9,.019,0xc1c9c8)
}

function structures(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],H=b.height
  const front=edge(r[4],r[5]),join=front.q(front.local(r[1])[0],0)
  const hall=[join,r[5],r[0],r[1]],wing=[r[4],join,r[1],r[2],r[3]]
  const low=H-2.73
  // A 60 x 24 m high bay and local second floor in the west return
  // account for the published floor area without stacking four more floors.
  m.prism([hall],0,H-.73,0xe6e8e2,'plaster')
  m.prism([wing],0,low-.155,white,'plaster')
  m.prism([wing],low-.155,.035,0xa5aeaf,'roof')
  coping(m,[r[1],r[2],r[3],r[4],join],low-.244,.244,.215,aluminium)
  foldedRoof(m,edge(hall[0],hall[1]),edge(hall[2],hall[3]),H,0x4666a3,detail)
  for(let i=0;i<3;i++){
    const f=wall(m,hall[i],hall[i+1],detail)
    f.base()
    eaves(f,H,i===1)
    if(i===1)civilEnd(f,H)
    else civilFront(f,H,i===0)
  }
  // Only the wall above the lower roof and the short return are exposed.
  eaves(wall(m,r[1],join,detail),H,true)
  for(const i of [0,2,3,4]){
    const f=wall(m,wing[i],wing[(i+1)%wing.length],detail),w=f.width
    f.base()
    twoLevels(f,.18,w-.18,i===4?6:i===2?1:2,low)
  }
}

function foundation(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height
  m.prism(b.plan,0,H-.73,0xe4e6df,'plaster')
  foldedRoof(m,edge(r[0],r[1]),edge(r[2],r[3]),H,0x829c9e,detail)
  for(let i=0;i<4;i++){
    const f=wall(m,r[i],r[(i+1)%4],detail),{width:w,face,glass,box}=f
    const x=w/2
    f.base()
    eaves(f,H,i%2===1)
    if(i===0){
      twoLevels(f,.34,x-3.12,4,H,true)
      twoLevels(f,x+3.12,w-.34,4,H,true)
      face(x,5.77,.075,H-1.26,.024,0x728587)
      glass(x,4.774,3.48,H-1.455,4,4,0x47696e,0x91a09f,'glass')
      entry(f,x,2.82,3.12)
      for(const d of sides){
        glass(x+d*2.024,.706,.174,3.12,1,2,0x4a6869,aluminium,'glass')
        box(x+d*2.544,4.036,.066,.253,7.91,.20,foam)
      }
      suspendedCanopy(f,x,5.95,3.291,1.85)
    }else twoLevels(f,.32,w-.32,i===2?9:4,H,true)
    if(!detail)continue
    for(const d of sides){
      const u=x+d*(x-.437)
      box(u,4.035,.065,.108,8.05,.159,0x96a6a4)
      for(const y of [.56,3.06,5.56])box(u,y,.07,.156,.071,.166,iron)
    }
  }
}

// Only the two free-standing canopy legs need additional collision.
// The passage next to the wall and its kerb remain free at ground level.
function posts(f:Axis) {
  return sides.map(d=>({x:f.width/2+d*2.9,z:2.34,r:.153}))
}
export function mechanicsBarriers(buildings:Building[]):Polygon[]{
  const b=buildings.find(b=>b.id===annex)
  if(!b)return []
  const r=b.plan[0],f=edge(r[1],r[2])
  return posts(f).map(({x,z,r})=>[[
    f.q(x-r,z-r),f.q(x+r,z-r),f.q(x+r,z+r),f.q(x-r,z+r)
  ]])
}
function yardPorch(f:Wall){
  const {width:w,box,face,glass,detail}=f,x=w/2
  entry(f,x,2.97,3.09)
  for(const d of sides)glass(x+2.164*d,1.017,.307,3.09,1,2,0x62797e)
  glass(x,5.243,4.45,7.022,4,2,0x516570,iron,'glass')
  for(const leg of posts(f)){
    const {x,z,r}=leg
    box(x,1.68,z,.211,3.27,.211,aluminium)
    box(x,.246,z,r*2,.492,r*2,0x8e8f89,'stone')
    box(x,3.268,1.252,.227,.246,2.585,0x788084)
  }
  box(x,3.489,1.342,6.536,.232,2.726,white)
  if(!detail)return
  face(x,6.506,3.456,3.524,2.738,0x838a85)
  for(const side of sides)box(x+side*1.93,3.367,.972,.674,.048,.09,0xffe9d2,'lit')
}

function courtyard(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,deck=H-.981
  // The north end coincides with the neighbouring hall along its entire
  // short side. No projecting cap, gates or windows on that party wall.
  m.prism(b.plan,0,deck,0xe5e1d3,'plaster')
  m.prism(b.plan,deck,.051,0xc3bba7,'roof')
  const rim=[r[1],r[2],r[3],r[0]]
  coping(m,rim,deck-.216,.46,.205,0xd9d6cc)
  if(detail)coping(m,rim,deck+.226,.048,.281,0xb5b6ae)
  for(let i=1;i<=3;i++){
    const f=wall(m,r[i],r[(i+1)%4],detail),{width:w,box,face}=f
    f.base()
    if(detail)face(w/2,w,deck-.365,deck-.262,.091,0xb9b9ab)
    if(i===1){
      const x=w/2
      twoLevels(f,.33,x-3,5,deck)
      twoLevels(f,x+3,w-.33,5,deck)
      yardPorch(f)
      // A small raised frame is visible near the courtyard side in the
      // university's oblique map. Its form and size are schematic.
      const u=w*.32
      box(u,H-.085,-2.66,6.04,.17,3.651,aluminium)
      for(const d of sides)box(u+d*2.81,deck+.44,-2.66,.189,.83,3.426,0xd9d5ca)
      if(detail){
        box(u,deck+.43,-3.91,5.59,.796,.149,0x758182)
        for(let j=0;j<6;j++){
          const y=deck+.151+j*.109
          face(u,5.49,y,y+.048,-3.809,0xb1b8b5)
        }
      }
    }else twoLevels(f,.24,w-.24,i===2?3:11,deck)
  }
}

export function mechanics(m:Model,b:Building,detail:boolean){
  if(b.id===civil)structures(m,b,detail)
  else if(b.id===mechanicsLab)foundation(m,b,detail)
  else if(b.id===annex)courtyard(m,b,detail)
}
