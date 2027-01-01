import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import entry from '../../data/research-entry.json'
import { frame, type Model, type Surface } from './api'

// The lake-facing elevation is anchored to the existing georeferenced
// footprints. The tower and low west wing share one elevated glazed link.
const east='e-nw-research', west='w914372357'
const chalk=0xfff8fd, porcelain=0xf2eee4, granite=0xb7b6ad, concrete=0xa9a8a1
const plinth=0x424750, steel=0x545e68, edge=0x9ea9b2, dark=0x303b47
const sky=0x69899f, blue=0x547690, tint=0x415f78, slate=0x455566

export function isResearch(b:Building):boolean {
  return b.kind==='lab'&&(b.id===east||b.id===west)
}
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function axis(a:Point,b:Point) {
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),w:distance(a,b),yaw}
}
function gate(a:Point,b:Point,x:number,width:number,landing:number){
  return {...axis(a,b),a,b,x,width,landing}
}
const main=gate([-866.48,-391.7],[-820.87,-400.38],entry.centre,entry.halfSpan*2,entry.landing)
const side=gate([-877.73,-370.05],[-888.65,-425.93],28.46,5.6,1.64)
const rise=.14,run=.38
// Select an edge by position, independently of ring start or winding.
function corners(b:Building) {
  const e=b.id===east?main:side,r=b.plan[0]
  const start=r.reduce((j,p,i)=>distance(p,e.a)<distance(r[j],e.a)?i:j,0)
  const at=(i:number)=>r[(i+r.length)%r.length]
  const dir=distance(at(start+1),e.b)<distance(at(start-1),e.b)?1:-1
  return r.map((_,i)=>at(start+i*dir))
}
export function researchHeight(x:number,z:number):number {
  if(x< -889||x> -832||z< -406||z> -388)return 0
  for(const f of [main,side]){
    const [u,v]=f.local([x,z])
    if(Math.abs(u-f.x)<f.width/2&&v>=0&&v<=f.landing+3*run)
      return rise*(4-Math.max(0,Math.ceil((v-f.landing)/run)))
  }
  return 0
}
const columnBack=entry.glass+entry.offset-.787
type Register=(shape:Polygon,base:number,top:number)=>void
export function researchVolumes(blocks:Building[],add:Register){
  for(const b of blocks)if(isResearch(b)){
    const f=b.id===east?main:side,edge=f.landing+3*run
    const A=f.x-f.width/2,B=f.x+f.width/2
    const span=(a:number,b:number,z:number,Z:number,y:number,Y:number)=>
      add([[f.q(a,z),f.q(b,z),f.q(b,Z),f.q(a,Z)]],y,Y)
    if(f===main){
      span(f.x-entry.pillar/2,f.x+entry.pillar/2,columnBack,entry.glass+entry.offset+.025,0,4.12)
      span(A,B,0,entry.glass+.14,0,4.12)
      span(f.x-entry.canopyHalfWidth,f.x+entry.canopyHalfWidth,-.067,entry.glass+entry.depth,4.11,4.512)
    }else{
      span(A-.46,B+.46,-.07,f.landing+.45,4.12,4.54)
      span(19.58,24.35,-.08,15.59,4.38,10.46)
    }
    for(const sign of [-1,1]){
      const u=f.x+sign*(f.width/2-.12)
      span(u-.12,u+.12,0,edge,0,1.52)
    }
  }
}
export function researchBarriers(blocks:Building[]):Polygon[] {
  const out:Polygon[]=[]
  researchVolumes(blocks,(shape,base)=>{if(!base)out.push(shape)})
  return out
}
function wall(m:Model,detail:boolean,a:Point,b:Point){
  const f=axis(a,b), {p,yaw}=f
  const quad=(v0:Vec,v1:Vec,v2:Vec,v3:Vec,c:number,k:Surface='stone')=>
    m.quad(p(...v0),p(...v1),p(...v2),p(...v3),c,k)
  const panel=(x:number,X:number,y:number,Y:number,z:number,c:number,k:Surface='metal')=>{
    // The pale rainscreen facing the lake receives sky bounce. Carry the
    // same finish on the moving shells, including their horizontal strips.
    if(k==='stone'&&c===chalk){
      const a=X-x>2?2.29:2.61
      m.quad(p(x,y,z),p(X,y,z),p(X,Y,z),p(x,Y,z),c,k,undefined,[a,a,a,a])
    }else quad([x,y,z],[X,y,z],[X,Y,z],[x,Y,z],c,k)
  }
  const box=(x:number,X:number,y:number,Y:number,z:number,Z:number,c:number,k:Surface='stone')=>
    m.box(p((x+X)/2,(y+Y)/2,(z+Z)/2),[X-x,Y-y,Z-z],c,yaw,k)
  const rod=(v:Vec,V:Vec,w:number,c:number)=>m.beam(p(...v),p(...V),w,w,c,'metal')
  return {...f,m,detail,panel,quad,box,rod}
}
type Face=ReturnType<typeof wall>

// Blue-grey transoms vary in width across the low wing and the recessed
// tower lobby. The floor and upright joints are shared by adjacent panes.
function curtain(f:Face,a:number,b:number,y:number,h:number,z:number,n:number,rows:number,
  color=blue,finish:Surface='glass'){
  const {panel,detail}=f
  panel(a,b,y,h,z,color,finish)
  for(let i=1;i<rows;i++){
    const t=y+(h-y)*i/rows
    panel(a,b,t-.074,t+.076,z+.029,steel)
  }
  const count=detail?n:Math.max(1,Math.round(n/3))
  for(let j=1;j<count;j++){
    const x=a+(b-a)*j/count
    panel(x-.041,x+.041,y,h,z+.048,dark)
  }
}

// A broad pane, followed by two tall, narrow panes, repeats across the
// six upper storeys. Upper and lower panes share a recessed stone jamb.
function windows(f:Face,n:number,bottom:number,rows:number,pitch:number,seed:number,short=false){
  const {detail,panel,quad,w}=f
  const step=w/(short?n-.17:n+.123)
  if(!detail)panel(0,w,bottom,bottom+rows*pitch-.03,.112,chalk,'stone')
  for(let j=0;j<rows;j++){
    const low=bottom+j*pitch+.385,high=low+pitch-.81
    const last=j===rows-1&&bottom+rows*pitch>40
    let previous=0
    if(detail){
      panel(0,w,low-.385,low,.265,chalk,'stone')
      panel(0,w,high,high+.425,.265,chalk,'stone')
    }
    for(let i=0;i<n;i++)for(let slot=0;slot<3;slot++){
      if(short&&i===n-1&&slot===2)continue
      const left=step*(i+[.14,.58,.857][slot])
      const right=left+step*(slot?.14:.297)
      const code=(seed+19*i+7*j+11*slot)%31
      const color=code%3===0?sky:code%3===1?blue:tint
      if(!detail){
        panel(left,right,low,high,.191,color,code<3?'lit':'glass')
        continue
      }
      // The outer face is made of strips so the recess has real depth.
      panel(previous,left,low,high,.265,chalk,'stone')
      previous=right
      panel(left,right,low,high,.051,color,code<3?'lit':'glass')
      const l=left,r=right,t=last?low+.38:low
      if(last)panel(l,r,low,t,.072,porcelain)
      panel(l,r,t+.62*(high-t),t+.62*(high-t)+.045,.094,steel)
      if(slot===0)panel((l+r)/2-.027,(l+r)/2+.027,t,high,.121,dark)
      quad([l,low,.265],[r,low,.265],[r,low,.046],[l,low,.046],granite)
      quad([l,high,.046],[r,high,.046],[r,high,.265],[l,high,.265],concrete)
      for(const x of [left,right]){
        const z0=x===left?.265:.046,z1=.311-z0
        quad([x,low,z0],[x,low,z1],[x,high,z1],[x,high,z0],granite)
      }
      if(slot&&code===6){
        const u=t+.15,v=t+.61*(high-t)
        quad([l,u,.29],[r,u,.29],[r,v,.084],[l,v,.084],tint,'darkGlass')
        panel(l,r,u-.025,u+.035,.302,dark)
      }
    }
    if(detail)panel(previous,w,low,high,.265,chalk,'stone')
  }
}

// The pillar stands proud of the doors. Measurements are relative to
// the top step and to the front surface of the glass, not the wall.
function lakePorch(f:Face){
  const {panel,box,detail,p,m,yaw}=f
  const {x,width,landing}=main
  const {step,glass:g,offset,pillar,plaque,drop,depth,course,pitch,shift}=entry
  const A=x-width/2,B=x+width/2,H=step+entry.height
  const face=g+offset,cap=g+depth,left=x-pillar/2,right=x+pillar/2
  const darkStone=0x534941,black=0x23292e,trim=0xe3dfd1
  const stone=(a:number,b:number,y:number,Y:number,z:number,Z:number,c:number)=>
    box(a,b,y,Y,z,Z,c,'ashlar')
  // The slight projections keep the glass, handle and joint planes distinct.
  panel(A,B,step-.01,H+.081,g,slate,'darkGlass')
  for(let i=-4;i<=4;i++){
    const u=x+shift+i*pitch
    box(u-.029,u+.029,step,H+.016,g-.033,g+.011,black,'metal')
  }
  for(const u of [A,B])box(u-.036,u+.036,step,H+.046,g-.033,g+.011,steel,'metal')
  box(A,B,H-.018,H+.093,g-.042,g+.05,black,'metal')
  for(const t of [step+.034,step+entry.sill,step+entry.transom]){
    const v=t===step+.034?.034:.014
    box(A,B,t-v,t+v,g-.016,g+.008,black,'metal')
  }
  if(detail)for(const i of [-2,2]){
    const post=x+shift+i*pitch
    for(const s of [-1,1]){
      const u=post+s*.091
      box(u-.014,u+.014,step+.72,step+1.31,g+.106,g+.14,edge,'metal')
      for(const h of [step+.764,step+1.27])
        box(u-.011,u+.011,h-.012,h+.012,g,g+.121,steel,'metal')
    }
  }
  // Grey speckled cladding with horizontal joints, and plain text only.
  stone(left,right,step-.005,H+.04,columnBack,face,0xadaaa0)
  if(detail)for(let i=1;i*course<entry.height;i++){
    const h=H-i*course
    panel(left,right,h-.004,h+.004,face+.003,0x363332)
  }
  const top=H-drop,bottom=top-2.165
  stone(x-plaque/2,x+plaque/2,bottom,top,face,face+.025,0xfff5db)
  m.sign('网络空间安全学院'.split('').join('\n'),p(x,top-1.212,face+.029),.296,1.656,yaw,
    0x302d2b,'serif',0,.17,false,true)

  // A broad return and pale crossing members frame the dark ribbed soffit.
  const e=entry.canopyHalfWidth
  box(x-e,x+e,H+.111,H+.392,-.067,cap,chalk)
  stone(x-e+.04,x+e-.04,H+.045,H+.115,.09,cap-.028,0x333b3d)
  const cross=face-.09
  stone(x-e+.04,x+e-.04,H-.008,H+.12,cross-.097,cross+.097,trim)
  for(const dx of entry.runners){
    const u=x+dx,r=dx===entry.runners[1]?.137:.104
    stone(u-r,u+r,H,H+.126,cross+.078,cap-.036,trim)
  }
  const line=[...entry.frontRow,...entry.reflectedRow]
  for(const [row,z,w] of [[line,g+entry.frontDepth,.854],[entry.backRow,g+entry.backDepth,.886]] as const){
    for(const dx of row){
      const u=x+dx
      if(detail)box(u-w*.55,u+w*.55,H+.001,H+.061,z-.089,z+.089,black,'metal')
      box(u-w*.5,u+w*.5,H-.007,H+.003,z-.056,z+.056,porcelain,'lit')
    }
  }
  for(let i=0;i<4;i++){
    const z=landing+(3-i)*run,y=i*rise
    stone(A,B,y,y+rise,-.022,z,darkStone)
    if(detail)stone(A,B,y+rise-.022,y+rise,z-.069,z+.004,0x968777)
  }
  for(const sign of [-1,1]){
    const u=x+sign*(width/2-.12)
    const a=landing-.16,b=landing+run*3
    for(const v of [.24,a]){
      box(u-.027,u+.027,step,step+.953,v-.03,v+.03,edge,'metal')
    }
    f.rod([u,step+.953,.24],[u,step+.953,landing],.067,steel)
    f.rod([u,step+.953,landing],[u,rise+.953,b],.067,steel)
    for(let j=1;j<=3;j++){
      const v=landing+j*run-.041
      box(u-.024,u+.024,(4-j)*rise,(4-j)*rise+.974,v-.026,v+.026,edge,'metal')
    }
  }
}

function wingPorch(f:Face) {
  const {detail,panel,box,rod}=f
  const {x,width,landing}=side,a=x-width/2,b=x+width/2
  const cap=landing+.45
  for(let i=0;i<4;i++) {
    const z=landing+(3-i)*run,y=i*rise
    box(a,b,y,y+rise,-.026,z,steel)
    if(detail)box(a,b,y+rise-.04,y+rise,z-.072,z+.012,granite)
  }
  panel(a,b,.56,4.19,.121,dark)
  const n=4
  for(let i=0;i<n;i++){
    const offset=i<n/2?-.245:.245
    const left=a+.39+(width-.78)*i/n+offset,right=left+(width-.78)/n
    panel(left+.038,right-.038,.67,3.31,.157,tint,i%3===1?'lit':'glass')
    panel(left+.038,right-.038,3.39,4.14,.154,slate,'darkGlass')
    if(detail){
      const u=i<n/2?right-.14:left+.14
      box(u-.022,u+.022,1.34,2.29,.16,.212,edge,'metal')
    }
  }
  for(const u of [a+.12,b-.12]){
    box(u-.12,u+.12,.55,4.32,-.025,.292,granite)
    box(u-.051,u+.051,.56,1.49,landing-.38,landing-.28,edge,'metal')
    rod([u,1.48,.24],[u,1.48,landing],.069,steel)
    rod([u,1.48,landing],[u,1.06,landing+3*run],.069,steel)
    if(detail)for(let i=0;i<=3;i++){
      const t=landing+i*run-.051
      box(u-.028,u+.028,(4-i)*rise,1.51-i*rise,t-.028,t+.028,edge,'metal')
    }
  }
  box(a-.46,b+.46,4.25,4.54,-.07,cap,chalk)
  box(a-.41,b+.41,4.192,4.26,.065,cap-.09,dark,'metal')
  if(!detail)return
  for(let j=0;j<28;j++){
    const z=.11+(cap-.21)*j/28
    box(a-.38,b+.38,4.166,4.2,z-.015,z+.015,steel,'metal')
  }
  for(const u of [a+.66,x,b-.66])box(u-.071,u+.071,4.12,4.25,.12,cap-.06,chalk)
  for(const u of [x-width*.22,x+width*.22])for(const z of [.62,cap-.47])
    box(u-.54,u+.54,4.123,4.17,z-.066,z+.066,porcelain,'lit')
}

function parapet(f:Face,h:number) {
  const {w,box}=f
  box(0,w,h-.24,h,-.31,.28,porcelain)
  if(f.detail)box(0,w,h,h+.077,-.37,.31,edge,'metal')
}
function glassBase(f:Face,w:number,h:number) {
  curtain(f,.18,w-.18,.62,h-.28,.046,Math.round(w/1.43),1,slate,'darkGlass')
  if(!f.detail)return
  f.panel(.18,w-.18,h-1.17,h-1.095,.098,dark)
  for(let j=1;j<8;j++) {
    const x=w*j/8
    f.box(x-.11,x+.11,.15,h-.09,.018,.143,granite)
  }
}

// East tower. The double recess is cut into the two floors above the
// podium. A slot separates the lake-facing and rear volumes on both sides.
function tower(m:Model,b:Building,r:Ring,detail:boolean) {
  const face=(a:Point,c:Point)=>wall(m,detail,a,c)
  const south=face(r[0],r[1]),north=face(r[2],r[3])
  const {w,q,box,local}=south,h=b.height,pitch=h/10
  const first=pitch,balcony=2*pitch,soffit=4*pitch
  const front=21.71,rear=26.86,gap=3.29
  const left=19.42,right=27.32,inset=2.65
  const tail=[q(w,-front),q(w-gap,-front),q(w-gap,-rear),q(w,-rear),r[2],r[3],
    q(0,-rear),q(gap,-rear),q(gap,-front),q(0,-front)]
  const upper=[r[0],r[1],...tail]
  const mid=[r[0],q(left,0),q(left,-4.04),q(right,-4.04),q(right,-inset),
    q(w-inset,-inset),q(w-inset,-front),...tail.slice(1)]
  m.prism([r],0,.6,plinth)
  m.prism([r],.6,first-.6,slate)
  m.prism([r],first,balcony-first,chalk)
  m.prism([mid],balcony,soffit-balcony,chalk)
  m.prism([upper],soffit,h-soffit-.24,chalk)
  m.prism([upper],h-.24,.24,concrete,'roof')

  for(const f of [south,north,face(r[1],r[2]),face(r[3],r[0])]){
    glassBase(f,f.w,first)
    f.box(0,f.w,first-.22,first+.04,-.07,.279,granite)
  }
  parapet(south,h)
  parapet(north,h)
  windows(south,9,soffit,6,pitch,3)
  windows(face(r[0],q(left,0)),4,first,3,pitch,3,true)
  windows(north,9,first,9,pitch,19)
  lakePorch(south)

  // Ledge over the covered entrance and the lower band of vertical fins.
  curtain(south,left+.11,right,first+.14,balcony-.31,.062,6,2,blue)
  curtain(south,right,w-.17,first+.14,balcony-.31,.074,15,1,sky)
  box(left,w+.12,balcony-.28,balcony+.032,-.14,.25,porcelain)
  for(let j=0;j<=15;j++){
    const u=right+(w-right-.24)*j/15
    if(detail)box(u-.064,u+.064,first+.12,balcony-.19,-.032,.334,chalk)
    else south.panel(u-.054,u+.054,first+.12,balcony-.21,.165,chalk)
  }
  // Dark glass returns around the projecting southeast corner.
  const cut=(a:Point,c:Point,n:number,color=tint)=>{
    const f=face(a,c)
    curtain(f,.035,f.w-.035,balcony+.015,soffit-.078,.053,n,4,color)
    if(detail)f.panel(.02,f.w-.02,3*pitch-.24,3*pitch+.33,.12,edge)
  }
  cut(mid[1],mid[2],3)
  cut(mid[2],mid[3],5)
  cut(mid[3],mid[4],1)
  cut(mid[4],mid[5],10,sky)
  cut(mid[5],mid[6],11,sky)
  cut(mid[6],mid[7],1)
  if(detail) {
    south.quad([left,soffit-.026,0],[left,soffit-.026,-4.04],[right,soffit-.026,-4.04],[right,soffit-.026,0],dark,'metal')
    for(let i=0;i<=12;i++){
      const x=left+.15+i*(right-left-.25)/12
      box(x-.026,x+.026,balcony,balcony+.99,.084,.136,steel,'metal')
    }
    box(left,right,balcony+.96,balcony+1.045,.055,.172,edge,'metal')
    for(let i=0;i<4;i++){
      const u=left+.91+i*2
      box(u-.114,u+.114,soffit-.041,soffit-.018,-1.64,-1.44,porcelain,'lit')
    }
  }
  for(const positive of [true,false]){
    const end=positive?w:0,x=positive?w-gap:gap
    const start=positive?r[1]:r[0],back=positive?r[2]:r[3]
    const orient=(a:Point,b:Point)=>positive?face(a,b):face(b,a)
    const base=orient(start,q(end,-front))
    const rearFace=orient(q(end,-rear),back)
    parapet(base,h)
    parapet(rearFace,h)
    windows(rearFace,4,first,9,pitch,positive?5:21)
    windows(base,4,positive?soffit:first,positive?6:9,pitch,positive?16:8)
    if(positive){
      const sill=orient(r[1],q(w,-rear))
      curtain(sill,.17,sill.w-.025,first+.14,balcony-.29,.05,20,1,sky)
      for(let j=0;j<20;j++){
        const u=.21+j*(sill.w-.21)/20
        sill.panel(u-.061,u+.061,first+.05,balcony-.12,.148,chalk)
      }
    } else {
      const sill=orient(q(0,-front),q(0,-rear))
      curtain(sill,.025,sill.w-.025,first+.04,balcony-.14,.06,4,2,slate)
    }
    const slot=orient(q(x,-front),q(x,-rear))
    parapet(slot,h)
    curtain(slot,.034,slot.w-.034,balcony,h-.13,.069,5,8,tint,'darkGlass')
    if(detail) {
      for(let j=0;j<=11;j++){
        const u=.09+j*(slot.w-.18)/11
        slot.box(u-.034,u+.034,balcony+.02,h-.03,-.08,.29,steel,'metal')
      }
      const high=orient(q(end,-front),q(x,-front))
      const low=orient(q(x,-rear),q(end,-rear))
      high.panel(.06,high.w-.06,positive?soffit:balcony,h-.28,.049,granite)
      low.panel(.06,low.w-.06,balcony,h-.28,.049,granite)
    }
  }
  // The rear half and the front half have separate flat roof fields.
  // The short joints close the parapet around the setback.
  if(detail){
    const depth=-local(r[3])[1]
    for(const z of [-front,-rear]){
      for(const [a,e] of [[0,gap],[w-gap,w]])
        box(a,e,h-.08,h+.076,z-.122,z+.122,edge,'metal')
    }
    for(const z of [-front*.5,-(depth+rear)*.5]){
      box(1.3,w-1.3,h+.007,h+.047,z-9.3,z+9.3,granite,'roof')
      for(let j=0;j<5;j++){
        const d=z-7.9+3.95*j
        box(1.24,w-1.24,h+.042,h+.067,d-.035,d+.035,edge,'metal')
      }
    }
  }
}

// The tall glazed bays of the low wing read as broad pairs, unlike the
// tower's narrow triplets. Only the front is clearly visible in photos.
function lowWing(m:Model,b:Building,r:Ring,detail:boolean) {
  const h=b.height,step=h/3
  m.prism([r],0,.61,plinth)
  m.prism([r],.61,h-.79,chalk)
  m.prism([r],h-.18,.18,concrete,'roof')
  for(let i=0;i<4;i++){
    const f=wall(m,detail,r[i],r[(i+1)%4]),{box,panel,w}=f
    const south=i===3,n=south?12:Math.round(w/4)
    parapet(f,h)
    glassBase(f,w,step)
    if(i===0)wingPorch(f)
    panel(.74,w-.74,step-.26,h-.78,.036,slate)
    const pitch=(w-1.59)/n
    for(let j=0;j<n;j++){
      const x=.795+pitch*j,a=x+.051,c=x+pitch-.051,l=step+.011,t=h-1
      const tone=(j+i)%5
      panel(a,c,l,t,.067,tone===2?sky:tone===1?tint:blue,(j+i)%8?'glass':'lit')
      if(detail) {
        panel((a+c)/2-.03,(a+c)/2+.03,l,t,.112,steel)
        for(const u of [l+.73,2*step+.28,t-1.22])panel(a,c,u-.034,u+.034,.126,dark)
        const half=south?.19:.093
        box(x-half,x+half,l-.25,t,-.025,.195,steel,'metal')
        if(j>0)box(x-half-.016,x+half+.016,l-.25,t-(south?2.48:.88),.16,.265,granite)
      }
    }
    box(.028,w-.028,h-.9,h-.2,-.071,.29,chalk)
    box(0,w,step-.48,step-.23,-.066,.208,granite)
    for(const u of [.36,w-.36])box(u-.37,u+.37,.28,h-.17,-.036,.284,porcelain)
    if(!south&&detail){
      box(.74,w-.74,2*step-.16,2*step+.17,-.08,.287,granite)
      for(let j=1;j<n;j+=2){
        const x=.795+j*pitch
        box(x-.12,x+.12,.25,h-.76,-.045,.296,chalk)
      }
    }
  }
  // The connection crosses the existing north–south walk without piers.
  const f=wall(m,detail,r[0],r[1]),{q,box}=f
  const a=19.7,c=24.23,d=15.52
  box(a,c,4.81,10.26,-.03,d,tint,'glass')
  box(a-.12,c+.12,4.48,4.85,-.076,d+.07,slate,'metal')
  box(a-.08,c+.08,10.26,10.46,-.08,d+.049,granite,'roof')
  for(const p of [wall(m,detail,q(a,0),q(a,d)),wall(m,detail,q(c,d),q(c,0))])
    curtain(p,.045,d-.045,4.9,10.19,.041,10,3,blue)
  if(detail){
    for(let i=1;i<=5;i++){
      const z=i*d/6
      box(a,c,4.38,4.49,z-.05,z+.05,edge,'metal')
    }
    for(let i=1;i<=5;i++){
      const u=i*f.w/6
      box(u-.052,u+.052,h+.001,h+.052,-40.45,-1.03,edge,'metal')
    }
  }
}

export function research(m:Model,b:Building,detail:boolean) {
  if(!isResearch(b))return
  const r=corners(b)
  if(b.id===west)lowWing(m,b,r,detail)
  else tower(m,b,r,detail)
}
