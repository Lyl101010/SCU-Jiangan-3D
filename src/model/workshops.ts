import type { Building, Point, Polygon } from '../core/types'
import { frame, type Model, type Surface } from './api'

const machining='w337931371',thermal='w337931369',manufacturing='w337931363'
const engineering='e-engineering',west='w599573414'
export function isWorkshop(b:Building) {
  return [machining,thermal,manufacturing,engineering,west].includes(b.id)
}

const ivory=0xe4e3da,trim=0xe0e2dc,silver=0xb8c1c0,graphite=0x344349,red=0x9d3838
const both=[-1,1]
function edge(a:Point,b:Point) {
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
type Edge=ReturnType<typeof edge>
function wall(m:Model,a:Point,b:Point) {
  const axis=edge(a,b),{p,yaw}=axis
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  // Thin metal grids share a single mesh with the flashing. Use solid boxes
  // only where there is actual depth, such as the returns of a recessed pane.
  const panel=(x:number,y:number,z:number,w:number,h:number,c:number,s:Surface='metal')=>{
    const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2
    m.quad(p(l,b,z),p(r,b,z),p(r,t,z),p(l,t,z),c,s)
  }
  return {...axis,box,panel,m}
}
type Wall=ReturnType<typeof wall>

function windowGrid(f:Wall,detail:boolean,x:number,w:number,lo:number,hi:number,nx:number,ny:number,
  tint:number,frameColor=0xa3aaa6,glass:Surface='darkGlass') {
  const h=hi-lo,y=(lo+hi)/2
  f.panel(x,y,.036,w,h,graphite)
  f.panel(x,y,.054,w-.14,h-.16,tint,glass)
  if(!detail)return
  for(let i=1;i<nx;i++)f.panel(x+w*(i/nx-.5),y,.082,.055,h,frameColor)
  for(let i=1;i<ny;i++)f.panel(x,lo+h*i/ny,.093,w,.047,frameColor)
  f.box(x,lo-.016,.076,w+.14,.076,.166,frameColor)
  f.box(x,hi+.022,.073,w+.12,.092,.16,0x8b918d)
}

function rollDoor(f:Wall,detail:boolean,x:number,w:number,h:number) {
  f.panel(x,h/2,.044,w,h,0x3d4648)
  f.panel(x,h/2,.072,w-.22,h-.13,0x979c9c)
  f.box(x,h+.15,.23,w+.57,.34,.5,0xc4c9c6)
  if(!detail)return
  for(const d of both)f.box(x+d*(w-.13)/2,h/2,.086,.14,h,.222,0x687376)
  for(let y=.28;y<h;y+=.182)f.panel(x,y,.09,w-.22,.022,0x656c6b)
  f.box(x,.19,.088,w-.2,.094,.061,0x505859)
}

// The visible ridge strip is lighter than the flanking blue sheets in
// the campus panorama. Its pitch and divisions are visual estimates.
function sheetRoof(m:Model,b:Building,H:number,detail:boolean,lanes:number,tint:number) {
  const r=b.plan[0],f=wall(m,r[1],r[2]),{local,p,box}=f
  const [width,v]=local(r[r.length-1]),span=-v/lanes
  const x0=.21,x1=width-.29,mid=(x0+x1)/2
  for(let lane=0;lane<lanes;lane++){
    const z=-span*(lane+.5),half=span/2
    for(const sign of both){
      const a=sign>0?x0:x1,c=sign>0?x1:x0
      m.quad(p(a,H-.82,z+sign*half),p(c,H-.82,z+sign*half),
        p(c,H-.34,z),p(a,H-.34,z),tint,'metal')
      if(!detail)continue
      const ribs=Math.round((x1-x0)/2.1)
      for(let i=1;i<ribs;i++){
        const x=x0+(x1-x0)*i/ribs
        m.beam(p(x,H-.803,z+sign*half),p(x,H-.323,z),.044,.04,0x8098ae)
      }
    }
    const strip=span*.115,length=(x1-x0)*.86
    box(mid,H-.264,z,length,.31,strip,0x8e9ba3)
    box(mid,H-(detail?.095:.071),z,length+.26,.142,strip+.17,0xb5cbd1)
    if(detail){
      const n=Math.round(length/3.1)
      for(let i=0;i<=n;i++)box(mid+length*(i/n-.5),H-.028,z,.074,.056,strip+.18,0x78888d)
    }
    if(lane)box(mid,H-.756,z+half,x1-x0,.17,.49,0x96a5ad)
  }
}

function hallEnd(f:Wall,H:number,n:number,detail:boolean) {
  // The 2021 photographs show a pair of tall glazed strips and a rolling
  // shutter below one strip. The number of far-end openings is estimated.
  if(detail){
    const count=Math.round(f.w/.53)
    for(let j=1;j<count;j++)f.panel(j*f.w/count,H/2-.42,.022,.023,H-2.19,0xc8cdc8)
    for(const d of both)f.box(f.w/2+d*(f.w/2-.5),(H-1.48)/2,.071,.153,H-1.49,.15,0xc1c6c0)
  }
  for(let i=0;i<n;i++){
    const x=f.w*(i+.5)/n,w=Math.min(5.03,f.w/n*.355)
    if(i%2===0){
      rollDoor(f,detail,x,w,3.29)
      if(detail)f.box(x,3.55,.43,w+.66,.155,.91,trim)
    }else windowGrid(f,detail,x,w-.06,.95,3.38,4,3,0x5c6b6d)
    windowGrid(f,detail,x,w-.06,3.7,H-1.68,4,6,0x75898e,0x606c6f,'glass')
  }
}

function hallSide(f:Wall,H:number,bays:number,detail:boolean,entry:boolean) {
  const pitch=(f.w-1.62)/bays,top=H-3.31
  for(let i=0;i<bays;i++){
    const x=.81+(i+.5)*pitch,portal=entry&&i===Math.floor(bays/2)
    const w=pitch-(portal?.82:.24)
    const tint=i%3===0?0x546567:0x4e6267
    if(portal){
      rollDoor(f,detail,x,w-.53,3.86)
      windowGrid(f,detail,x,w-.49,4.3,H-1.73,4,5,0x667c7d)
      f.box(x,4.146,.588,w+.41,.185,1.25,trim)
      if(detail)for(const d of both)f.box(x+d*w*.42,4.028,.61,.098,.094,1.16,graphite)
    }else{
      windowGrid(f,detail,x,w,.97,3.86,4,3,tint)
      windowGrid(f,detail,x,w,5.13,top,4,3,i%4===1?0x647883:0x53646e)
      if(detail&&i%4===1){
        // A small hopper sash breaks the line of the fixed upper panes.
        const u=x-w*.253,y=top-(top-5.13)/3
        const a=u-w*.119,c=u+w*.119
        const {m,p}=f
        m.quad(p(a,y,.275),p(c,y,.275),p(c,top,.085),p(a,top,.085),0x36474f,'darkGlass')
        f.box(u,y,.266,w*.243,.07,.058,0x4f6365)
        for(const j of [a,c])m.beam(p(j,y,.275),p(j,top,.085),.049,.055,0x798384)
      }
    }
    if(!detail)continue
    if(i&&i%2===0)f.box(x-pitch/2,H*.445,.117,.16,H*.89,.16,0xc1c7c2)
    for(let j=1;j<6;j++){
      const u=x+pitch*(j/6-.5),lo=portal?H-1.56:top+.12,hi=H-1.47
      if(hi-lo>.15)f.panel(u,(lo+hi)/2,.029,.025,hi-lo,0xbcc3c1)
      if(!portal)f.panel(u,4.48,.028,.026,1.02,0xc7cbc6)
    }
  }
}

function highBay(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],n=r.length,double=b.id===machining,attached=b.id===thermal
  const H=b.height
  m.prism(b.plan,0,H-.85,0xeaebe5,'plaster')
  sheetRoof(m,b,H,detail,double?2:1,double?0x486fae:0x4566a3)
  for(let i=0;i<n;i++){
    // The east portion of the south edge touches the existing w599652561.
    if(attached&&i===2)continue
    const f=wall(m,r[i],r[(i+1)%n])
    f.box(f.w/2,H-.836,-.045,f.w+.19,1.286,.53,0xdadfdc)
    f.panel(f.w/2,.33,.017,f.w,.65,0xacb1aa,'plaster')
    if(detail){
      f.box(f.w/2,H-.214,.004,f.w+.24,.085,.6,0xb8c1bd)
      f.box(f.w/2,H-1.471,.065,f.w+.04,.067,.33,0x808e91)
      const panels=Math.round(f.w/.91)
      for(let k=1;k<panels;k++)f.panel(k*f.w/panels,H-.837,.235,.025,1.127,0xb8c0bd)
    }
    // The smaller workshops face each other across the same courtyard.
    if(i===1||i===n-1)hallSide(f,H,double?13:attached&&i===1?9:11,detail,
      b.id===manufacturing?i===n-1:i===1)
    else if(i===0||i===n-2)hallEnd(f,H,double?4:2,detail)
  }
}

// The revealed end is the short southwest wall, with the machine hall on
// the viewer's left. Keep the visual and collision positions together.
function porchFeet(f:Edge) {
  return both.map(d=>({x:f.w/2+d*2.96,z:2.11,w:.33,d:.36}))
}
export function workshopBarriers(blocks:Building[]):Polygon[] {
  const b=blocks.find(b=>b.id===engineering)
  if(!b)return []
  const [a,c]=b.plan[0],f=edge(a,c)
  return porchFeet(f).map(({x,z,w,d})=>[[
    f.q(x-w/2,z-d/2),f.q(x+w/2,z-d/2),f.q(x+w/2,z+d/2),f.q(x-w/2,z+d/2)
  ]])
}

function doubleDoor(f:Wall,detail:boolean,x:number,width:number,h:number) {
  windowGrid(f,detail,x,width,.085,h,2,1,0x364c50,graphite,'glass')
  if(!detail)return
  f.panel(x,1.22,.102,width,.071,0xc0ccc8)
  f.box(x,2.53,.105,width,.12,.094,silver)
  for(const d of both){
    f.box(x+d*width*.48,h/2,.104,.079,h,.111,0x839092)
    f.box(x+d*.128,1.28,.185,.046,.71,.053,0xdfded3)
  }
}

function grayEnd(f:Wall,H:number,detail:boolean) {
  const {w,box,panel,p,yaw,m}=f,x=w/2,clad=0x555652
  panel(x,(H-.14)/2,.014,w,H-.14,clad,'stone')
  box(x,H-.59,-.107,w+.031,1.13,.29,clad)
  box(x,H-.057,-.032,w+.13,.1,.33,0x383b3b)
  if(detail){
    for(let i=1;i<9;i++)panel(x,H*i/9,.025,w,.027,0x424542)
    for(let i=1;i<13;i++)panel(i*w/13,H/2,.03,.03,H-.24,0x484846)
  }
  // The unveiling photograph shows four broad slots with a slender slit
  // between the left-hand pair and the field above the entrance.
  for(const [ratio,width] of [[.087,1.49],[.19,1.49],[.34,.61],[.826,1.27],[.916,1.24]]){
    windowGrid(f,detail,ratio*w,width,.45,H-3.02,1,6,0x668388,0x4b5251,'glass')
    if(detail)for(const d of both)box(ratio*w+d*(width+.06)/2,(H-2.57)/2,.074,.088,H-3.41,.183,0x454645)
  }
  for(const d of both)windowGrid(f,detail,x+d*2.26,1.45,.12,3.07,1,2,0x576e71,0x909e9a,'glass')
  windowGrid(f,detail,x,6.08,3.19,5.12,6,1,0x576e71,0x909e9a,'glass')
  doubleDoor(f,detail,x,2.88,3.07)
  box(x,3.51,1.39,7.17,.23,2.9,0x424847)
  for(const post of porchFeet(f)){
    box(post.x,1.76,post.z,post.w-.1,3.49,post.d-.12,0x676d6b)
    box(post.x,.22,post.z,post.w,.44,post.d,0x777975,'stone')
  }
  if(!detail)return
  // A single vertical text plane. No institution insignia or donor logos.
  m.sign([...'化学工程学院卓越工程师训练中心'].join('\n'),p(w-.79,H-7.77,.094),
    .65,9.7,yaw,0xffedc7,'"Noto Sans CJK SC","Microsoft YaHei",sans-serif')
  box(x,3.48,2.841,7.16,.063,.047,0xb4b8af)
  for(const d of both){
    box(x+d*1.98,3.382,1.17,.71,.048,.14,0xffedcf,'lit')
    box(x+d*(x-.48),H-1.75,.18,.154,.097,.43,0x3d4644)
  }
}

function centerSide(f:Wall,H:number,detail:boolean,reverse:boolean) {
  const {w,panel,box}=f
  const at=(x:number)=>reverse?w-x:x
  if(detail){
    for(let i=1;i<24;i++)panel(i*w/24,H/2,.019,.025,H-.18,0xb7b6ac)
    for(let i=1;i<11;i++)panel(w/2,i*H/11,.022,w,.024,0xc0bfb5)
  }
  // Five tall glazed bays with separate high lights, then pairs of narrow
  // vertical openings towards the southwest end of the building.
  for(let i=0;i<5;i++){
    const x=at(w*(.113+.127*i)),a=w*.09
    windowGrid(f,detail,x,a,.96,9.97,4,4,i%2?0x61838b:0x688386,0x485959,'glass')
    windowGrid(f,detail,x,a,11.54,12.22,3,1,0x435358)
    for(const d of both)f.box(x+d*(a/2+.075),5.46,.094,.152,9.13,.215,0xc4c5bc,'plaster')
    if(detail)box(x,10.07,.083,a+.3,.16,.238,0xb3b1a8)
  }
  for(let i=0;i<3;i++)for(const d of both){
    const x=at(w*(.719+.108*i)+d*1.514)
    windowGrid(f,detail,x,1.57,.46,12.21,1,6,0x5a747f,0x4b585b,'glass')
  }
}

function training(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],H=b.height
  m.prism(b.plan,0,H-.87,ivory,'plaster')
  sheetRoof(m,b,H,detail,1,0x748ca7)
  grayEnd(wall(m,r[0],r[1]),H,detail)
  for(const i of [1,2,3]){
    const f=wall(m,r[i],r[(i+1)%4]),{box,w,panel}=f
    box(w/2,H-.595,-.202,w,1.102,.411,ivory,'plaster')
    box(w/2,H-.064,-.029,w+.044,.121,.354,0x686962)
    panel(w/2,.197,.015,w,.39,0x787f7d)
    if(i!==2){centerSide(f,H,detail,i===1);continue}
    // The short eastern side is based on the 2016 proposal, constrained
    // to the more recent footprint. Its lower projecting frame is 10.2 m.
    const length=w*.703
    windowGrid(f,detail,length/2,length-.47,.38,9.88,12,4,0x567580,0x464f50,'glass')
    for(let j=0;j<=4;j++)box(.2+j*(length-.4)/4,5,.107,.38,10,.259,0x64645e)
    box(length/2,10.004,.274,length,.392,.63,0x6a6963)
    windowGrid(f,detail,length-2.32,4.68,11.7,12.32,3,1,0x475359)
    for(const d of both)windowGrid(f,detail,w-3.73+d*1.31,1.37,.52,12.36,1,6,0x536f78,graphite,'glass')
  }
}

// West campus, opposite the second dining hall. An entrance bay, five red
// spandrels and a separate glazed terrace appear together in the panorama.
function westFront(f:Wall,detail:boolean,H:number) {
  const {p,w,box,panel,m}=f,entry=w*.266,gate=entry/2
  const pitch=(w-entry-.49)/5
  windowGrid(f,detail,gate,entry-1.47,3.29,H-1.49,8,2,0x4c666e,graphite,'glass')
  doubleDoor(f,detail,gate,3.39,2.96)
  for(const d of both){
    windowGrid(f,detail,gate+d*3.91,3.85,.24,2.96,3,1,0x39534e,graphite,'glass')
    for(const u of [1.83,4.55])box(gate+d*u,3.83,.118,.2,7.26,.26,0x363f3f)
  }
  box(gate,3.118,1.06,entry-.8,.146,2.2,0x474a47)
  if(detail)for(const d of both)for(const delta of [2.16,5.56]){
    const x=gate+d*delta
    m.beam(p(x,4.18,.125),p(x,3.19,1.97),.052,.046,silver)
    box(x,3.03,1.06,.126,.04,.48,0xffeccb,'lit')
  }
  for(let i=0;i<5;i++){
    const x=entry+(i+.5)*pitch,a=pitch-1.136
    windowGrid(f,detail,x,a,.82,3.27,4,2,0x344949,0x363e3d)
    windowGrid(f,detail,x,a,4.64,H-1.51,4,2,i%2?0x4f6e7d:0x557381,0x343e3d,'glass')
    box(x,3.749,.073,a+.05,.82,.173,red)
    if(!detail)continue
    for(const d of both){
      box(x+d*(a+.103)/2,4.16,.067,.158,6.76,.19,ivory,'plaster')
      const u=x+d*1.18
      panel(u,H-.94,.056,.58,.53,0x9c9f9e)
      for(let j=-2;j<=2;j++)panel(u,H-.94+j*.093,.071,.578,.028,0xc3c6c1)
    }
  }
}

function terrace(f:Wall,upper:Wall,detail:boolean,deck:number,H:number,depth:number) {
  const {w,box,panel}=f,pitch=w/6
  box(w/2,deck-.432,.084,w+.21,.858,.217,0xa1a6a8)
  // Dark fascia at its observed position. The current use of this wing
  // is uncertain, so no name or commercial lettering has been inferred.
  box(w*.37,deck-.377,.245,w*.39,.52,.164,0x352e2f)
  for(let i=0;i<6;i++){
    const x=(i+.5)*pitch,a=pitch-.327
    if(i===1){
      doubleDoor(f,detail,x,2.74,3.08)
      windowGrid(f,detail,x,a,3.204,deck-.956,4,1,0x829992,graphite,'glass')
      for(const d of both)windowGrid(f,detail,x+d*2.158,a/2-1.567,.147,3.08,1,1,0x71968f,graphite,'glass')
    }else windowGrid(f,detail,x,a,.2,deck-.955,4,1,i%2?0x6d8c86:0x597570,0x889690,'glass')
    windowGrid(upper,detail,x,a-.41,deck+.2,H-.96,4,2,0x4b5d5b,graphite,'glass')
    box(x,deck+.315,-.093,pitch-.065,.585,.062,0x8ca6a2,'glass')
    box(x,H-1.168,-.674,pitch-.12,.996,.147,red)
    if(!detail)continue
    for(let k=1;k<=4;k++)panel(i*pitch+k*pitch/4,deck-.447,.214,.022,.81,0x7b8385)
    for(const d of both)box(x+d*pitch/4,H-.149,-(depth+.62)/2,.117,.17,depth-.53,ivory,'plaster')
  }
  box(w/2,deck+1.107,-.115,w,.077,.107,graphite)
  box(w/2,H-.158,-.683,w+.12,.309,.27,ivory,'plaster')
  for(let i=0;i<=6;i++){
    const x=i*pitch
    box(x,(deck-.825)/2,.063,.314,deck-.817,.239,0xa9acae)
    box(x,deck+.56,-.103,.066,1.12,.089,graphite)
    box(x,(H+deck)/2,-.681,.235,H-deck,.26,ivory,'plaster')
    box(x,H-.152,-(depth+.67)/2,.229,.279,depth-.51,ivory,'plaster')
    if(!detail)continue
    for(let j=1;j<5;j++)panel(x,j*.798,.2,.315,.018,0x828588)
    if(i===0||i===6)continue
    box(x,3.157,.24,.041,.105,.383,0x565f5e)
  }
  box(w,deck+1.107,-depth/2,.093,.077,depth,graphite)
  box(w,deck+.329,-depth/2,.064,.58,depth,0x8ca6a2,'glass')
}

function westBlock(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],H=b.height,deck=4.59,depth=3.94
  const front=wall(m,r[3],r[4]),upper=r.slice()
  // The ground floor follows the full stepped ring. Only the upper floor
  // retreats, preserving the recess in the back and the open terrace.
  upper[3]=front.q(0,-depth)
  upper[4]=front.q(front.w,-depth)
  m.prism(b.plan,0,deck,ivory,'plaster')
  m.prism([upper],deck,H-deck-.235,ivory,'plaster')
  m.prism([upper],H-.235,.057,0xa7a69c,'roof')
  westFront(wall(m,r[1],r[2]),detail,H)
  terrace(front,wall(m,upper[3],upper[4]),detail,deck,H,depth)
  for(let i=0;i<r.length;i++){
    const j=(i+1)%r.length,f=wall(m,upper[i],upper[j])
    f.box(f.w/2,H-.136,-.037,f.w+.086,.272,.171,ivory,'plaster')
    if(i===1||i===3)continue
    const low=wall(m,r[i],r[j])
    low.panel(low.w/2,.194,.018,low.w,.383,0xaea9a1,'plaster')
    for(const face of [low,f]){
      const ground=face===low
      if(face.w<5.4)continue
      const n=Math.max(1,Math.round(face.w/6.48)),step=face.w/n
      for(let k=0;k<n;k++){
        const x=step*(k+.5),width=Math.min(4.62,step-.97)
        if(ground&&i===5&&k===1){doubleDoor(face,detail,x,3.07,3.27);continue}
        windowGrid(face,detail,x,width,ground?1.04:deck+.49,ground?3.33:H-1.42,3,2,
          ground?0x435454:0x506575,graphite)
      }
    }
  }
}

/** Five exterior models. Retain the original ground footprint for picking,
 * walking and map alignment at both levels of detail. */
export function workshop(m:Model,b:Building,detail:boolean) {
  if(b.id===west)westBlock(m,b,detail)
  else if(b.id===engineering)training(m,b,detail)
  else if(isWorkshop(b))highBay(m,b,detail)
}
