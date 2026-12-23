import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

type Wing = 'B'|'C'|'D'
interface Layout {
  letter:Wing
  insideEnd:number
  outerStart:number
  outerEnd:number
  link?:number
  arcade:[number,number]
}
// Arc limits index the adjusted wing-courts footprints. The gallery uses
// the same local axes as Qiming A. That model already supplies the B bridge.
const blocks:Record<string,Layout>={
  w604436543:{letter:'B',insideEnd:10,outerStart:13,outerEnd:32,arcade:[141.5,190.2]},
  w604436542:{letter:'C',insideEnd:10,outerStart:16,outerEnd:29,link:96.9,arcade:[75.5,141.5]},
  w604436541:{letter:'D',insideEnd:8,outerStart:12,outerEnd:21,link:30.8,arcade:[10.9,75.5]}
}
const walkway=frame([-62.49,197.81],Math.atan2(-79.89,-110.65))
const paper=0xe8e7de, limestone=0xd8d7cf, stone=0xbebdb5, top=0xaea99e
const clay=0xcb6040, ochre=0xf0cb68, bronze=0x794439, shade=0x696a68
const dark=0x25323b, rail=0x656f72, silver=0xc2c9c7, smoke=0x465b65
const frost=0x83a9a6, glass=0x63858d
const length=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const direction=(a:Point,b:Point)=>Math.atan2(a[1]-b[1],b[0]-a[0])
function wall(m:Model,a:Point,b:Point) {
  const yaw=direction(a,b), w=length(a,b)
  const {p,q,local}=frame(a,yaw)
  const panel=(u:number,v:number,y:number,h:number,z:number,c:number,k:Surface='metal')=>{
    if(v>u&&h>y)m.quad(p(u,y,z),p(v,y,z),p(v,h,z),p(u,h,z),c,k)
  }
  const box=(u:number,v:number,y:number,h:number,z:number,d:number,c:number,k:Surface='stone')=>{
    if(v>u&&h>y&&d>z)m.box(p((u+v)/2,(y+h)/2,(z+d)/2),[v-u,h-y,d-z],c,yaw,k)
  }
  const edge=(u:number,v:number,y:number,z:number,d:number,c:number,k:Surface='metal')=>
    m.quad(p(u,y,d),p(v,y,d),p(v,y,z),p(u,y,z),c,k)
  return {m,p,q,local,w,yaw,panel,box,edge}
}
type Face=ReturnType<typeof wall>

/** Each east elevation has a real setback and a cut-out on level five.
 * Its solid cross-beam joins a tall pale pier and the yellow return. */
function shell(s:Face,ring:Ring,h:number,f:number){
  const {m,w,local,q,box}=s
  const [x1,z1]=local(ring[1]),[x2,z2]=local(ring[2])
  const shift=2.65, cut=.638*w, room=.467*w
  const outer=w-(w-x1)*shift/(-z1)
  const zRoom=z1+(z2-z1)*(x1-room)/(x1-x2)
  const lower=[q(cut,0),q(cut,-shift),q(outer,-shift),...ring.slice(1)]
  const upper=[q(room,0),q(room,zRoom),...ring.slice(2)]
  m.prism([lower],.0,4*f-.11,limestone,'plaster')
  m.prism([lower],4*f-.11,.11,top,'roof')
  m.prism([upper],4*f,f-.08,limestone,'plaster')
  m.prism([upper],5*f-.08,h-5*f+.08,top,'roof')
  // Beam, return and yellow liner of the opening.
  box(-.24,w+.25,h-1.25,h+.12,-.72,.26,paper,'plaster')
  box(w-1.82,w+.25,0,h-.67,-.91,.26,paper,'plaster')
  const side=wall(m,ring[0],ring[1])
  const len=side.w
  side.box(-.26,len*.51,.17,h,-.26,.052,limestone,'plaster')
  side.panel(.11,len*.49,.18,h-.17,-.273,ochre,'plaster')
  side.box(len*.51,len*.68,h-1.25,h,-.26,.052,paper,'plaster')
  side.box(len*.51-.21,len*.58,4*f-.24,h,-.38,.13,limestone,'plaster')
  side.box(len*.58,len,h-1.25,h,-.5,.12,paper,'plaster')
  side.box(len-.52,len+.14,4*f,h-.22,-.47,.16,paper,'plaster')
  // Glazed upper room has an open terrace at its north end.
  box(room-.17,room+.03,4*f-.07,h-1.13,zRoom,.02,stone,'plaster')
  const patio=wall(m,ring[1],ring[2])
  const upperEnd=wall(m,q(room,zRoom),ring[2])
  const a=upperEnd.w
  upperEnd.box(.028,a,4*f,h-.13,-.107,.083,limestone,'plaster')
  upperEnd.panel(a*.08,a*.42,4*f+1.23,4*f+3.19,.122,smoke,'darkGlass')
  upperEnd.panel(a*.232,a*.249,4*f+1.23,4*f+3.19,.132,silver)
  upperEnd.box(a-.22,a+.12,4*f,h+.04,-.52,.075,stone,'plaster')
  patio.box(.03,patio.w,4*f-.2,4*f+.29,-.29,.11,stone,'stone')
  patio.box(.03,patio.w,4*f+.88,4*f+.966,-.18,-.085,rail,'metal')
  for(let i=0;i<=4;i++){
    const x=(patio.w-.22)*i/4+.095
    patio.box(x-.048,x+.048,4*f+.25,4*f+.91,-.18,-.085,silver,'metal')
  }
  return {cut,shift,outer,room}
}

/** Twelve alternating narrow panes and ceramic joints are visible looking
 * across Jingxing Road toward D. B uses its shorter measured frontage. */
function east(s:Face,layout:Layout,detail:boolean,h:number,f:number,shape:ReturnType<typeof shell>){
  const {panel,box,edge,m,p}=s
  const {cut,shift,outer,room}=shape
  const bays=layout.letter==='B'?10:12
  const pitch=cut/bays
  box(-.055,cut,.05,4*f+.22,-.11,.127,clay,'plaster')
  box(-.056,cut,.05,.36,.12,.21,bronze)
  for(let level=0;level<4;level++){
    const y=level*f
    const bottom=y+.59, head=y+f-.547
    if(detail)for(let j=0;j<7;j++) {
      const t=y+j*f/7
      panel(0,cut,t+.03,t+.064,.133,0x854633)
    }
    for(let i=0;i<bays;i++){
      const x=(i+.5)*pitch
      const a=x-pitch*.226,b=x+pitch*.226
      const tone=(level*19+i*7)%13
      panel(a,b,bottom,head,.151,tone<5?0x293b47:tone<9?0x3c505c:0x536469,tone===3||tone===4?'lit':'darkGlass')
      if(!detail)continue
      for(const t of [x-pitch/2,x])panel(t-.018,t+.018,y+.03,y+f+.03,.137,0x964934)
      // Shallow reveals, a sill, a charcoal transom and a stainless frame.
      for(const u of [a,b]){
        m.quad(p(u,bottom,.148),p(u,head,.148),p(u,head,.24),p(u,bottom,.24),u===a?0x9d442c:0xd87956,'plaster')
        panel(u-.017,u+.017,bottom,head,.242,bronze)
      }
      edge(a,b,bottom,.146,.26,0xb3aaa0)
      edge(a,b,head,.146,.24,0x874431)
      panel(a,b,bottom+.051,bottom+.81,.166,0x28313b,'darkGlass')
      panel(x-.029,x+.029,bottom+.81,head-.67,.185,0x95a0a2)
      for(const t of [bottom+.81,head-.66])
        panel(a,b,t-.042,t+.034,.197,0xa0a9a6)
    }
    // The recessed part of the facade is pale masonry, with paired openings.
    for(const k of [.125,.603]) {
      const x=cut+(outer-cut)*k
      panel(x-.71,x+.71,y+1.16,y+f-1.02,-shift+.034,dark,'glass')
      if(detail){
        panel(x-.054,x+.054,y+1.16,y+f-1.02,-shift+.072,silver)
        edge(x-.78,x+.78,y+1.16,-shift+.03,-shift+.27,stone)
      }
    }
  }
  const y=4*f
  panel(0,room,y+.18,h-1.21,.068,smoke,'darkGlass')
  for(let i=1;i<=4;i++){
    const x=i*room/4
    box(x-.28,x+.28,y+.12,h-1.21,-.19,.19,ochre,'plaster')
    if(detail)for(let j=1;j<=3;j++){
      const u=x-(j/4)*room/4
      panel(u-.036,u+.036,y+.18,h-1.21,.112,silver)
    }
  }
  if(detail)panel(.04,room,h-1.94,h-1.86,.14,silver)
  box(0,cut,y+.18,y+.26,-.23,.22,0xc0a089)
  // A shallow bed marks the end of the ground-level forecourt at the
  // original footprint. The glazed setback behind it is not a through-route.
  box(cut+.024,s.w-1.82,.035,.427,-.74,.065,0xa7a393)
  box(cut+.1,s.w-1.91,.405,.82,-.656,-.031,0x496e38,'plaster')
  if(detail){
    const hedge=(s.w-2.17-cut)/17
    for(let i=0;i<17;i++){
      const x=cut+.17+hedge*i
      box(x,x+hedge+.04,.59,.807+.05*Math.sin(i*4),-.61,.023+.033*Math.sin(i),i%3===0?0x517b3e:0x53773a,'plaster')
    }
    // Recess guard. The open return along the outside edge keeps its view through.
    for(const z of [-shift+.05,-shift-1.26])
      box(cut-.06,cut+.06,4*f,4*f+.95,z-.065,z+.065,rail,'metal')
    box(cut-.055,cut+.055,4*f+.9,4*f+.98,-shift-1.31,.045,silver,'metal')
  }
}

/** Blue-green stair hall with five bands of translucent spandrels,
 * a two-flight silhouette and a door inset in the lowest band. */
function stair(s:Face,detail:boolean,h:number,f:number){
  const {w,panel,box,m,p,edge}=s
  const door=w*.53
  box(-.12,w+.1,.0,h,-.13,.077,silver,'metal')
  for(let j=0;j<5;j++){
    const y=j*f
    const span=j===0?door:w-.062
    panel(.055,span,y+.15,y+f-.18,.137,j===4?0x618586:j%2?0x769da0:frost,j===1||j===4?'lit':'glass')
    panel(.045,span,y+.472*f,y+.491*f,.176,0x80969a)
    box(-.07,w+.09,y+f-.21,y+f+.15,-.18,.26,0xc1c5c0,'metal')
    if(detail){
      const risers=j===0?14:27
      for(let k=1;k<risers;k++){
        const u=k*span/risers
        panel(u-.014,u+.014,y+.148,y+f-.17,.16,k%9?0x57777c:silver)
      }
      if(j===0||j===4)continue
      const step=(x:number,yy:number)=>p(x*w,y+yy*f,.172)
      m.quad(step(.1,.17),step(.48,.52),step(.48,.57),step(.1,.22),0x94b2ad,'glass')
      m.quad(step(.48,.52),step(.91,.82),step(.91,.87),step(.48,.57),0x94b2ad,'glass')
    }
  }
  box(-.15,w+.17,h-.55,h+.128,-.17,.34,paper,'plaster')
  for(const x of [0,w])box(x-.095,x+.095,.03,h-.07,-.23,.215,stone,'metal')
  const r=w-.49
  panel(door,r,.07,3.72,.142,dark,'darkGlass')
  box(door-.22,w+.05,3.68,4.02,-.05,.386,paper,'plaster')
  box(r,w,.0,3.77,-.21,.36,stone,'plaster')
  if(detail){
    const width=(r-door)/4
    for(let j=0;j<4;j++){
      const u=door+j*width
      panel(u+.046,u+width-.046,.19,2.79,.193,0x4b6d72,'glass')
      for(const x of [u+.03,u+width-.03])panel(x-.034,x+.034,.18,2.84,.225,0x9ca8a6)
      panel(u,u+width,.18,.55,.227,rail)
      panel(u,u+width,2.04,2.12,.227,0xa4b9b8)
      const handle=u+width*(j%2?.14:.86)
      box(handle-.025,handle+.025,.89,1.49,.25,.314,silver,'metal')
    }
    panel(door,r,2.79,2.89,.23,silver)
    edge(door,r,3.66,.16,.4,rail)
    box(door-.22,r+.23,0,.175,-.2,.84,stone,'paving')
    box(door-.32,r+.32,0,.097,.84,1.19,limestone,'paving')
  }
}

/** Offset a ribbon along the mapped polyline. Shared corner mitres avoid
 * open triangular seams between neighbouring ledges on the concave sides. */
function ribbon(m:Model,path:Ring){
  const n=path.length
  const normals=path.slice(1).map((b,i):Point=>{
    const a=path[i], d=length(a,b)
    return [(a[1]-b[1])/d,(b[0]-a[0])/d]
  })
  const offset=path.map((_,i):Point=>{
    const a=normals[Math.max(0,i-1)],b=normals[Math.min(n-2,i)]
    const k=1/Math.max(.76,1+a[0]*b[0]+a[1]*b[1])
    return [(a[0]+b[0])*k,(a[1]+b[1])*k]
  })
  const point=(i:number,y:number,d:number):Vec=>
    [path[i][0]+offset[i][0]*d,y,path[i][1]+offset[i][1]*d]
  const strip=(y:number,h:number,z:number,d:number,c:number,k:Surface='metal')=>{
    for(let i=1;i<n;i++)
      m.quad(point(i-1,y,z),point(i,y,z),point(i,h,d),point(i-1,h,d),c,k)
  }
  return {strip,point}
}

function curvedFacade(m:Model,path:Ring,f:number,h:number,outer:boolean,detail:boolean){
  const {strip}=ribbon(m,path)
  const ledge=outer?.34:.53
  const band=outer?.42:.59
  const height=outer?.76:.77
  const contrast=outer?0x495765:0x627d85
  strip(.03,.49,.035,.035,shade,'stone')
  strip(h-.51,h+.065,.19,.19,paper,'plaster')
  strip(h+.065,h+.065,.19,-.13,stone)
  for(let level=0;level<5;level++){
    const y=f*level
    if(level>0) {
      strip(y-.095,y-.095,.018,ledge,0x999c97)
      strip(y-.095,y+band,ledge,ledge,limestone,'plaster')
      strip(y+band,y+band,ledge,.012,stone)
    }
    if(level>0||!outer)strip(y+height,y+f-.17,.045,.045,contrast,'darkGlass')
    if(detail&&level>0){
      strip(y+height+.06,y+height+.125,.092,.092,silver)
      strip(y+f-1.03,y+f-.955,.084,.084,0x97a2a1)
    }
  }
  // A longer sweep at B, and two shorter classroom arcs at C and D.
  for(let i=1;i<path.length;i++){
    const {p,w,panel,box}=wall(m,path[i-1],path[i])
    const bays=Math.max(1,Math.round(w/(outer?1.76:2.4)))
    const bay=w/bays
    const width=i%4!==0?.085:.29
    if(detail||i%2===0)box(-width*.5,width*.5,.26,h-.46,-.044,.177,i%4?0xbcc2c0:paper,'plaster')
    for(let j=0;j<bays;j++){
      const a=j*bay,b=a+bay,center=(a+b)/2
      if(outer){
        const xx=bay*.285
        panel(center-xx,center+xx,1.12,2.87,.069,smoke,(i+j)%12?'darkGlass':'lit')
        if(detail){
          panel(center-.035,center+.035,1.12,2.87,.104,silver)
          panel(center-xx-.06,center+xx+.06,1.035,1.12,.114,shade)
        }
      }
      if(!detail)continue
      if(j>0)panel(a-.034,a+.034,outer?f+.18:.9,h-.38,.143,0xa7b4b3)
      for(let level=outer?1:0;level<5;level++){
        const y=f*level
        const r=(i*13+j*11+level*7)%19
        const tint=[0x49606d,0x69818a,0x556e7a,0x415e6e,0x788990,0x526770,0x344d58][r%7]
        panel(a+.038,b-.038,y+height+.073,y+f-.22,.067,tint,r<4?'lit':'glass')
        if((i+level+j)%8===0){
          const z=.085
          m.quad(p(a+.12,y+f-.98,z),p(b-.12,y+f-.98,z),
            p(b-.12,y+f-.27,z),p(a+.12,y+f-.27,z),dark,'darkGlass')
        }
      }
    }
  }
}

/** The projecting courts wrap around two slopes of each wing. Each level
 * has a dark vision panel, a recessed transom and a pale spandrel. */
function glazedCourt(s:Face,bays:number,f:number,h:number,detail:boolean,entry:boolean) {
  const {panel,box,w,edge,p,yaw,m}=s
  const pitch=w/bays
  // Mullions run over the storey bands. A silver grille replaces the band over B's entry.
  panel(0,w,.09,h-.12,.046,0x2f434e,'darkGlass')
  box(-.075,w+.075,.04,.28,-.087,.153,rail)
  box(-.094,w+.094,h-.154,h+.071,-.24,.157,dark,'metal')
  for(let j=0;j<=bays;j++){
    const u=j*pitch,cap=!j||j===bays
    const r=cap?.094:.036
    if(cap||detail)box(u-r,u+r,.12,h-.07,-.015,.193,cap?0x465459:0x30434b,'metal')
    else panel(u-r,u+r,.12,h-.07,.171,0x30434b)
    if(detail)panel(u-r*.57,u+r*.57,.28,h-.12,.203,cap?rail:0x687a7d)
  }
  for(let k=0;k<5;k++){
    const y=f*k,limit=y+f,band=limit-(entry&&!k?.94:.74)
    if(entry&&!k){
      panel(0,w,band,limit-.09,.125,0x999f9b)
      if(detail)for(let i=0;i<10;i++)
        panel(0,w,band+i*.083,band+i*.083+.039,.141,silver)
    }else{
      panel(0,w,band,limit-.058,.097,(k===4?0x95babd:0x749ba4),'glass')
    }
    const base=y+(k?.12:.28)
    if(detail){
      for(let j=0;j<bays;j++){
        if(!k&&entry&&j>=5&&j<9)continue
        const a=j*pitch+.039,b=(j+1)*pitch-.039,r=(j*5+k*3+bays)%13
        const c=[0x40575f,0x3e4954,0x455963,0x344c58,0x536f78,0x2b424e][r%6]
        panel(a,b,base,band,.083,c,r<2?'lit':'darkGlass')
        if(r%3===1)panel(a,b,limit-1.52,band,.099,0x5c737a,'glass')
      }
      panel(0,w,limit-1.55,limit-1.48,.125,0x253e48)
      edge(0,w,limit+.001,.077,.172,0x253746)
    }
    panel(0,w,band-.072,band,.159,0x283d47)
    panel(0,w,limit-.098,limit+.039,.164,0x1e303a)
    panel(0,w,limit+.039,limit+.091,.167,0x617278)
  }
  if(!entry)return
  const a=pitch*5,b=pitch*9
  box(a-.16,b+.16,2.92,3.22,.12,.322,0xb3bdba,'metal')
  for(let i=0;i<4;i++){
    const x=a+i*pitch
    panel(x,x+pitch,.213,2.92,.216,i===1||i===2?0x233e46:0x436269,'glass')
    panel(x,x+pitch,.213,.41,.252,silver)
    if(!detail)continue
    panel(x,x+pitch,2.21,2.294,.254,rail)
    panel(x,x+pitch,1.16,1.227,.257,0xe1b673)
    for(const u of [x+.025,x+pitch-.025])panel(u-.023,u+.023,.22,2.92,.259,silver)
    const u=x+pitch*(i%2?.12:.88)
    box(u-.024,u+.024,.85,1.73,.283,.338,silver,'metal')
    for(const y of [.88,1.7])box(u-.027,u+.027,y,y+.051,.238,.317,rail,'metal')
  }
  if(detail){
    box(w/2-1.027,w/2+1.027,3.024,3.422,.26,.357,0x235e90,'metal')
    m.sign('启明楼 B座',p(w/2,3.228,.373),1.48,.235,yaw,0xf7f6ed)
  }
}

/** The original end of the upper terrace continues behind the glazed corner.
 * The short link from the bridge wall (less than a metre on B) is opaque. */
function corners(m:Model,ring:Ring,l:Layout,f:number,h:number,detail:boolean){
  const b=l.letter==='B'
  const {w,box,panel}=wall(m,ring[1],ring[2])
  box(-.042,w+.08,.03,4*f,-.15,.14,b?paper:ochre,'plaster')
  if(!b&&detail)for(let j=1;j<34;j++)
    panel(0,w,j*.49,j*.49+.025,.157,0xb69654,'plaster')
  glazedCourt(wall(m,ring[2],ring[3]),b?14:8,f,h,detail,b)
  glazedCourt(wall(m,ring[3],ring[4]),b?1:l.letter==='C'?11:12,f,h,detail,false)
  if(b)for(const step of entranceSteps(ring))
    m.prism(step.plan,.023,step.height-.023,step.height>.2?0xb6a89d:0xb8b1a8,'paving')
}

export function entranceSteps(ring:Ring){
  const a=ring[2],b=ring[3],mid=length(a,b)/2
  const {q}=frame(a,direction(a,b))
  const tread=(start:number,end:number,half:number,height:number)=>{
    const plan:Polygon=[[q(mid-half,start),q(mid+half,start),q(mid+half,end),q(mid-half,end)]]
    return {plan,height}
  }
  return [tread(-.118,4.9,8.86,.214),tread(4.9,5.312,4.62,.15)]
}

/** Recessed stair and service windows beside the inner garden.
 * The west tip is broad at B, shorter at C/D. */
function returns(m:Model,ring:Ring,l:Layout,f:number,h:number,detail:boolean) {
  const end=l.insideEnd,outer=l.outerEnd
  const front=wall(m,ring[ring.length-4],ring[ring.length-3])
  front.box(-.08,front.w+.08,.18,h-.39,-.27,.095,ochre,'plaster')
  front.box(-.11,front.w+.11,h-.44,h+.055,-.28,.18,limestone,'plaster')
  for(let i=outer;i<ring.length-4;i++){
    const t=wall(m,ring[i],ring[i+1])
    t.panel(0,t.w,.4,h-.6,.058,paper,'plaster')
    if(detail&&t.w>3.1){
      const extent=Math.min(1.32,t.w*.24)
      t.box(.04,extent,.14,h-.55,-.067,.18,ochre,'plaster')
      for(let j=1;j<20;j++)t.panel(.04,extent,j-.019,j+.02,.194,0xbb9d50)
    }
  }
  const t=wall(m,ring[end],ring[end+1])
  t.box(-.05,t.w+.05,h-.49,h+.085,-.2,.21,paper,'plaster')
  t.box(-.06,t.w*.36,.2,h-.47,-.24,.125,ochre,'plaster')
  t.panel(.36*t.w+.21,.86*t.w,.32,h-.61,.16,glass,'glass')
  for(let j=0;j<5;j++){
    const y=f*j
    t.panel(.36*t.w+.21,.86*t.w,y+.21,y+.47,.205,stone)
    if(detail){
      t.panel(.36*t.w+.21,.86*t.w,y+f*.52,y+f*.52+.063,.206,silver)
      t.panel(.13*t.w,.18*t.w,y+1.04,y+2.72,.148,smoke,'darkGlass')
    }
  }
  if(detail){
    for(let j=1;j<5;j++)t.panel(t.w*(.36+.1*j)-.051,t.w*(.36+.1*j)+.051,.34,h-.49,.205,rail)
    t.box(t.w*.39,t.w*.87,3.25,3.44,-.1,1.7,stone,'metal')
  }
  // Concrete landing wall and three inset stair lights.
  for(let i=end+1;i<l.outerStart;i++){
    const k=wall(m,ring[i],ring[i+1])
    if(k.w<2.3)continue
    for(let j=0;j<5;j++)k.panel(k.w*.245,k.w*.755,j*f+1.43,j*f+2.86,.079,smoke,j===3?'lit':'glass')
  }
}

function galleryEntry(m:Model,ring:Ring,l:Layout,f:number,detail:boolean) {
  const s=wall(m,ring[0],ring[1])
  const {w,panel,box,p,yaw}=s
  const mid=l.letter==='B'?w*.72:w*.632
  const a=mid-2.66,b=mid+2.66
  panel(a,b,.12,4*f-.27,.125,glass,'glass')
  box(a-.34,a,.05,4*f,-.08,.22,paper)
  box(b,b+.34,.05,4*f,-.08,.22,paper)
  for(let i=1;i<=3;i++){
    box(a,b,i*f-.32,i*f+.095,.064,.185,rail,'metal')
    if(detail){
      for(let j=0;j<4;j++)panel(a,b,i*f-.26+.083*j,i*f-.23+.083*j,.207,silver)
      panel(a,b,i*f+1.33,i*f+1.39,.188,dark)
      panel(.22*w,.34*w,i*f+1.35,i*f+2.73,.183,smoke,'darkGlass')
    }
  }
  if(detail){
    box(a-.19,b+.19,3.26,3.94,.089,.34,0x465b64,'metal')
    m.sign('启明楼 '+l.letter+'座',p(mid,3.6,.37),3.09,.47,yaw,0xf5ead5)
    for(let i=0;i<=4;i++){
      const x=a+i*(b-a)/4
      box(x-.054,x+.054,.07,4*f-.27,.115,.228,dark,'metal')
      if(i===4)continue
      panel(x+.063,x+1.266,.08,2.59,.185,smoke,'darkGlass')
      panel(x+.063,x+1.266,1.15,1.23,.23,clay)
      const u=x+(i%2?.16:1.19)
      box(u-.02,u+.02,.88,1.73,.21,.293,silver,'metal')
    }
    panel(a,b,2.56,2.66,.236,silver)
  }
}

/** Second-level bridges spanning the central avenue. B is already drawn in
 * teaching.ts. Both new decks meet A and their wing without any ground piers. */
function highBridge(m:Model,u:number,detail:boolean) {
  const {p,q}=walkway
  const start=-22.8,end=-36.8-.035*u
  const low=4.4,h=7.96
  const site=wall(m,q(u-1.73,0),q(u+1.73,0))
  const {box,w}=site
  box(0,w,low,4.84,end,start,stone)
  box(-.17,w+.17,h-.085,h,end,start,0x93a9a5,'glass')
  const bay=(start-end)/7
  for(const x of [u-1.67,u+1.67]){
    for(const y of [4.86,5.96,h-.12])m.beam(p(x,y,end),p(x,y,start),.109,.145,rail)
    for(let i=0;i<=7;i++){
      const z=start-bay*i
      if(i>0&&i<7&&!detail&&i!==4)continue
      m.beam(p(x,4.83,z),p(x,h,z),.089,.089,rail)
      if(detail&&i<7) {
        m.beam(p(x,4.92,z),p(x,h-.13,z-bay),.04,.04,rail)
        m.beam(p(x,4.92,z-bay),p(x,h-.13,z),.04,.04,rail)
      }
    }
    if(detail)for(let i=1;i<=4;i++)m.beam(p(x,4.84+.216*i,start),p(x,4.84+.216*i,end),.034,.037,silver)
  }
  if(detail){
    for(let i=1;i<35;i++) {
      const z=start-.2*bay*i
      m.beam(p(u-1.73,h-.124,z),p(u+1.73,h-.124,z),.063,i%5?.081:.19,rail)
    }
    for(const z of [end+.71,start-1.78]){
      box(.1,w-.1,4.82,7.54,z-.059,z+.059,smoke,'glass')
      for(const x of [.09,w/2,w-.09])box(x-.035,x+.035,4.82,7.61,z-.099,z+.099,silver,'metal')
    }
  }
}

const canopy=(u:number)=>-32.54-.026*u
const canopyDepth=3.87
/** Keep the same pier locations for both draw distances and walk collision. */
function posts(l:Layout,put:(u:number,v:number,outer:boolean)=>void){
  const [left,right]=l.arcade
  const count=Math.round((right-left)/5.76)
  for(let i=0;i<=count;i++){
    if(i===count&&l.letter!=='B')continue
    const u=left+i*(right-left)/count
    if(Math.abs(u-(l.link??167.35))<3.59)continue
    put(u,canopy(u)-.17,true)
    // The rear row only needs free-standing columns between the teaching wings.
    if((u>37.3&&u<63.8)||(u>104.3&&u<128.8)||u>173.1||u<17)
      put(u,canopy(u)-canopyDepth+.22,false)
  }
}
export function teachingBarriers():Polygon[] {
  const shapes:Polygon[]=[]
  const {q}=walkway
  for(const l of Object.values(blocks))posts(l,(x,z)=>{
    shapes.push([[q(x-.119,z-.119),q(x+.119,z-.119),q(x+.119,z+.119),q(x-.119,z+.119)]])
  })
  return shapes
}

function canopyGallery(m:Model,l:Layout,detail:boolean) {
  const [left,right]=l.arcade
  const {p,q}=walkway
  const site=wall(m,q(left,canopy(left)),q(right,canopy(right)))
  const {w,box}=site
  const d=canopyDepth
  box(0,w,3.81,3.88,-d-.112,.102,0xa4b9ae,'glass')
  for(const z of [-d,-.09]){
    box(0,w,3.52,3.86,z-.091,z+.091,rail,'metal')
    if(detail)box(0,w,3.51,3.58,z-.124,z+.124,dark,'metal')
  }
  const n=Math.round(w/5.78)
  for(let i=0;i<=n;i++){
    const u=w*i/n
    box(u-.081,u+.081,3.48,3.76,-d,.022,rail,'metal')
    if(!detail||i===n)continue
    const mid=u+.5*w/n
    box(mid-.26,mid+.26,3.42,3.51,-2.2,-1.77,0xd3d2bb,'lit')
    for(let j=1;j<6;j++){
      const x=(i+j/6)*w/n
      box(x-.03,x+.03,3.7,3.822,-d,0,stone,'metal')
    }
  }
  posts(l,(u,v,front)=>{
    m.cylinder(p(u,1.824,v),.114,3.648,0x829195,'metal',.111,detail?8:5)
    if(detail){
      m.cylinder(p(u,.188,v),.16,.376,shade,'stone',.16,7)
      const z=front?-1:1
      m.beam(p(u,2.62,v),p(u,3.57,v+z*.92),.085,.085,rail)
      m.beam(p(u,2.79,v),p(u+.75,3.57,v),.071,.071,rail)
    }
  })
  // Infill at the four rest points is kept at the edge of the covered pavement.
  if(detail)for(const u of [15.2,54.8,120.7,184.6]) {
    if(u<=left||u>=right)continue
    const v=canopy(u)-3.66
    // Tie both ends into the canopy, with clear headroom at ground level.
    m.beam(p(u-1.8,2.42,v),p(u+1.8,3.5,v-.09),.055,.055,rail)
    m.beam(p(u+1.8,2.42,v-.09),p(u-1.8,3.5,v),.055,.055,rail)
    m.beam(p(u-1.8,2.42,v),p(u+1.8,2.42,v-.09),.071,.071,rail)
    for(const side of [-1,1])
      m.beam(p(u+1.8*side,2.42,v),p(u+1.8*side,3.57,v),.065,.065,rail)
  }
}

/** Low, flush wells line the pedestrian avenue. Their stems come from
 * scripts/landscape.py and use the exact ground-level collision index. */
function treeWells(m:Model,l:Layout,detail:boolean) {
  const {p}=walkway
  const yaw=Math.atan2(-79.89,-110.65)
  for(const u of [19,42,51,60,69,78,85,107,116,136,145,154,178]){
    if(u<l.arcade[0]||u>=l.arcade[1])continue
    const v=-28.4-.022*u
    m.box(p(u,.058,v),[3.1,.055,2.2],0x698044,yaw,'plaster')
    if(!detail)continue
    for(const i of [-1,1]) {
      m.box(p(u+i*1.494,.087,v),[.109,.064,2.2],0x98978d,yaw,'stone')
      m.box(p(u,.087,v+i*1.04),[2.88,.065,.113],0xb6b19e,yaw,'stone')
    }
    m.cylinder(p(u,.091,v),.43,.022,0x674f3d,'stone',.44,10)
  }
}

function roofDetails(s:Face,l:Layout,h:number,detail:boolean) {
  const {box,p,m}=s
  box(-9.65,-2.25,h,h+1.42,-6.95,-2.59,limestone,'plaster')
  box(-9.83,-2.06,h+1.4,h+1.63,-7.13,-2.42,stone,'roof')
  box(3.17,11.9,h,h+.26,-9.8,-6.94,0x6b858b,'glass')
  if(!detail)return
  box(-8.12,-3.9,h+.41,h+1.18,-2.67,-2.52,smoke,'darkGlass')
  for(let j=1;j<8;j++)box(3.17+j*1.08,3.24+j*1.08,h+.26,h+.33,-9.8,-6.94,silver,'metal')
  if(l.letter==='D'){
    m.cylinder(p(7.51,h+2.57,-4),.057,5.14,rail,'metal',.048,7)
    for(const sign of [-1,1]){
      m.beam(p(7.51,h+3.25,-4),p(7.51+sign*1.8,h,-4.5),.031,.031,rail)
      box(7.51+.33*sign-.092,7.51+.33*sign+.092,h+4,h+4.87,-4.04,-3.91,stone,'metal')
    }
    box(7.08,7.95,h+3.99,h+4.06,-4.03,-3.94,rail,'metal')
  }
}

/** Separate LOD pairs for B/C/D. Every plan, including its concave garden
 * edge, uses the OSM ring with a photo-derived corner. */
export function teachingWing(m:Model,b:Building,detail:boolean){
  const l=blocks[b.id]
  const ring=b.plan[0]
  if(!l||!ring||ring.length<=l.outerEnd+3)throw new Error('启明楼翼楼轮廓需要重新核对')
  const h=b.height,f=(h-.5)/5
  const front=wall(m,ring[ring.length-1],ring[0])
  const model=shell(front,ring,h,f)
  east(front,l,detail,h,f,model)
  stair(wall(m,ring[ring.length-3],ring[ring.length-2]),detail,h,f)
  corners(m,ring,l,f,h,detail)
  curvedFacade(m,ring.slice(4,l.insideEnd+1),f,h,false,detail)
  curvedFacade(m,ring.slice(l.outerStart,l.outerEnd+1),f,h,true,detail)
  returns(m,ring,l,f,h,detail)
  galleryEntry(m,ring,l,f,detail)
  roofDetails(front,l,h,detail)
  canopyGallery(m,l,detail)
  treeWells(m,l,detail)
  if(l.link!==undefined)highBridge(m,l.link,detail)
}
