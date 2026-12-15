import { frame } from './api'
import type { Model, Surface } from './api'
import type { Building, Point, Polygon, Ring, Vec } from '../core/types'

const chalk = 0xe9e6dc
const cream = 0xded8c8
const concrete = 0xb5b3ab
const stone = 0xd2cdc0
const silver = 0xb4bcb9
const slate = 0x535358
const iron = 0x384449
const glass = 0x507180
const blue = 0x355865
const roof = 0xa7a99f
const brass = 0xe6c88a
const metalTrim = 0x637379
const darkSteel = 0x2f373e
const sillColor = 0x929b9e

/** The anchor pair keeps vertex indices stable across ring rotations/reversals. */
function ordered(r:Ring,first:Point,next:Point):Ring {
  const d = (a:Point,b:Point) => (a[0]-b[0])**2+(a[1]-b[1])**2
  const start = r.reduce((k,v,i)=>d(v,first)<d(r[k],first) ? i : k,0)
  const at = (i:number) => r[(start+i+r.length)%r.length]
  const direction = d(at(1),next)<d(at(-1),next) ? 1 : -1
  return r.map((_,i)=>at(i*direction))
}

/** X runs along an elevation, Z points outward towards the viewer. */
function plane(m:Model,detail:boolean,o:Point,yaw:number) {
  const {p,q} = frame(o,yaw)
  const box = (x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,c:number,k:Surface='stone') =>
    m.box(p((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),[x1-x0,y1-y0,z1-z0],c,yaw,k)
  const beam = (a:Vec,b:Vec,d:number,h:number,c=silver,k:Surface='metal') =>
    m.beam(p(...a),p(...b),d,h,c,k)
  const quad = (a:Vec,b:Vec,c:Vec,d:Vec,color:number,k:Surface='stone') =>
    m.quad(p(...a),p(...b),p(...c),p(...d),color,k)
  const post = (x:number,z:number,y0:number,y1:number,r:number,c:number,k:Surface='metal') =>
    m.cylinder(p(x,(y0+y1)/2,z),r,y1-y0,c,k,r,detail?20:10)
  const sign = (text:string,x:number,y:number,z:number,w:number,h:number,c:number) => {
    if (detail) m.sign(text,p(x,y,z),w,h,yaw,c)
  }
  return { m,detail,yaw,p,q,box,beam,quad,post,sign }
}
type Plane = ReturnType<typeof plane>
function span(m:Model,detail:boolean,a:Point,b:Point) {
  return {...plane(m,detail,a,Math.atan2(a[1]-b[1],b[0]-a[0])),w:Math.hypot(a[0]-b[0],a[1]-b[1])}
}
function move(f:Plane,x:number,z:number,angle=0) {
  return plane(f.m,f.detail,f.q(x,z),f.yaw+angle)
}

function panes(f:Plane,l:number,r:number,y0:number,y1:number,z:number,nx:number,ny:number,
  color=glass,frameColor=iron) {
  const {box,detail} = f
  box(l,r,y0,y1,z-.16,z,color,'glass')
  if (detail) for (let i=0;i<=nx;i++) {
    const x = l+(r-l)*i/nx
    box(x-.043,x+.043,y0,y1,z-.03,z+.077,frameColor,'metal')
  }
  for (let j=1;j<ny;j++) {
    const y = y0+(y1-y0)*j/ny
    box(l,r,y-.071,y+.071,z-.026,z+.082,frameColor,'metal')
  }
}

function entry(f:Plane,l:number,r:number,y:number,z:number,pairs:number) {
  const {box,detail} = f
  box(l,r,y,y+2.79,z-.23,z,0x31454f,'darkGlass')
  box(l-.08,r+.08,y+2.73,y+3.06,z-.15,z+.18,iron,'metal')
  if (!detail) return
  box(l,r,y+2.32,y+2.41,z-.03,z+.1,silver,'metal')
  for (let i=0;i<=2*pairs;i++) {
    const x = l+(r-l)*i/(2*pairs)
    box(x-.042,x+.042,y,y+2.79,z-.013,z+.09,metalTrim,'metal')
    if (i%2) for (const d of [-.133,.133])
      box(x+d-.019,x+d+.019,y+.73,y+1.65,z+.05,z+.205,silver,'metal')
  }
}

/** The landing joins the highest tread exactly. The first argument is always
 * the inside edge, allowing a second course to meet the same half landing. */
function steps(f:Plane,l:number,r:number,bottom:number,top:number,z0:number,z1:number,n:number,
  c:number,edge:number) {
  const {box,detail} = f
  const d=(z1-z0)/n
  for (let i=0;i<n;i++) {
    const y = top-(top-bottom)*i/n
    const z = z0+i*d
    box(l,r,0,y,z,z+d,c,'paving')
    if (detail) box(l-.01,r+.01,y-.041,y+.011,z+d-.056,z+d+.014,edge,'stone')
  }
}

/** Rail between two landings. Posts are anchored to the pitch line. */
function balustrade(f:Plane,a:Vec,b:Vec,n:number) {
  const {beam,box,detail} = f
  const [x,y,z]=a, [u,h,v]=b
  const lines = detail ? [.21,.48,.75,1.045] : [1.045]
  for (const k of lines) {
    const d = k>1 ? .074 : .04
    beam([x,y+k,z],[u,h+k,v],d,d,silver)
  }
  const count=detail?n:1
  for (let i=0;i<=count;i++) {
    const cx = x+(u-x)*i/count,cy = y+(h-y)*i/count,cz = z+(v-z)*i/count
    box(cx-.037,cx+.037,Math.max(.01,cy-.09),cy+1.063,cz-.037,cz+.037,metalTrim,'metal')
  }
}

/** Regular secondary elevations share a module, with different stone, trim
 * and glazing depths for the three buildings. */
function range(f:Plane,w:number,h:number,levels:number,n:number,style:'law'|'office'|'studio'|'court') {
  const {box,detail} = f
  const law = style==='law', studio=style==='studio', office=style==='office'
  const finish = law ? 0x806a61 : studio ? cream : office ? 0xaaa69d : stone
  const trim = law ? 0x725f58 : studio ? 0xe7e1d2 : chalk
  const depth = office ? .82 : studio ? .45 : law ? .33 : .22
  const bay = w/n, floor = (h-.26)/levels
  const base = law ? 1.18 : studio ? .93 : .83
  box(.02,w-.02,.22,h-.07,-.091,.085,law ? 0x3f5560 : glass,'glass')
  for (let i=0;i<levels;i++) {
    const y = i*floor
    box(0,w,y,y+base,-.085,depth,i===0 && law ? 0xe1dcd2 : finish,'plaster')
    if (!detail) continue
    box(.01,w-.01,y+floor-.32,y+floor,.001,depth+.11,trim)
    box(.03,w-.03,y+floor-.93,y+floor-.85,.061,.164,metalTrim,'metal')
    for (let j=0;j<n;j++) {
      const x = bay*(j+.5), key = (j*13+i*19+n*11)%21
      if (key<7) box(x-bay*.37,x+bay*.37,y+base,y+floor-.33,.066,.123,
        key<4 ? 0x71909a : 0x3d5464,key<4?'lit':'glass')
    }
  }
  for (let i=0;i<=n;i++) {
    const x=i*bay, d=office ? .31 : law ? .25 : .22
    if (detail || i===0 || i===n || i%(law ? 3 : 2)===1)
      box(Math.max(0,x-d),Math.min(w,x+d),.02,h,-.12,depth+.08,trim,law?'brick':'plaster')
    if (!detail || i===n) continue
    const count = bay>5 ? 3 : 2
    for (let k=1;k<count;k++) {
      const u = x+k*bay/count
      box(u-.052,u+.052,.24,h-.16,.064,.189,office ? silver : metalTrim,'metal')
    }
  }
  box(-.03,w+.03,h-.38,h+.032,-.1,depth+.15,trim)
}

/** Staggered slit windows flank the tall entrance glass on Yiming's short walls. */
function shortWall(f:Plane,w:number,h:number,entrance:boolean) {
  const {box,detail,sign} = f
  const c=w/2, floor=(h-2.13)/5
  box(.01,w-.01,.04,h,-.091,.056,0xb3bbc3,'plaster')
  panes(f,c-1.04,c+1.04,1.65,h-.38,.146,3,5,blue,iron)
  for (const x of [c-1.23,c+1.23]) box(x-.12,x+.12,.06,h+.16,-.1,.43,slate,'metal')
  for (let j=0;j<5;j++) {
    const y = 2.26+j*floor
    for (const side of [-1,1]) for (let i=0;i<3;i++) {
      if (!detail && i===1) continue
      const x = c+side*(3.07+.79*(j%2)+i*(w/2-5.05)/2)
      if (x<.43||x>w-.43) continue
      box(x-.137,x+.137,y,y+2.17,.03,.106,0x465561,'darkGlass')
      if (detail) {
        box(x-.17,x+.17,y-.084,y+.014,.011,.181,concrete)
        box(x-.148,x+.148,y+1.34,y+1.383,.096,.148,metalTrim,'metal')
      }
    }
  }
  if (detail) {
    for (let j=1;j<32;j++) {
      const y = j*h/32
      box(.04,w-.04,y-.014,y+.014,.041,.069,0xb7b3a8,'metal')
    }
    for (const d of [-.72,.72]) {
      for(let i=1;i<5;i++) {
        const x=c+d,y=i*floor+1.65
        box(x-.38,x+.38,y-.11,y+.04,.123,.61,metalTrim,'metal')
        box(x-.37,x+.37,y+.028,y+.21,.13,.19,silver,'metal')
      }
    }
  }
  if (!entrance) return
  // Raised threshold on the southwest side of the building.
  box(9.3,14.34,0,1.65,-.05,2.2,0xadaba3,'paving')
  steps(f,9.3,14.34,0,1.65,2.2,6.1,10,0xb6b3aa,0x85837e)
  entry(f,10.55,13.08,1.66,.32,1)
  box(8.94,14.71,5.05,5.22,-.13,3.01,0x415463,'metal')
  box(8.86,14.77,4.96,5.12,2.96,3.12,iron,'metal')
  if (detail) {
    for (let i=0;i<6;i++) {
      const x = 9.13+1.08*i
      box(x-.065,x+.065,4.82,5.06,.014,3.09,darkSteel,'metal')
    }
    box(13.97,15.66,2.74,3.48,.02,.14,slate,'metal')
    sign('易明楼',14.815,3.12,.166,1.45,.41,brass)
  }
  for (const x of [9.42,14.22]) {
    balustrade(f,[x,1.65,.33],[x,1.65,2.2],3)
    balustrade(f,[x,1.65,2.2],[x,.08,6.05],6)
  }
}

/** Repeated, slightly angled blades. The opening on the inner side receives
 * the enclosed bridge modelled with Mingyuan, leaving the ground below clear. */
function louvers(f:Plane,w:number,h:number,bridge:boolean) {
  const {box,detail} = f
  const plinth=1.65, step=(h-.48-plinth)/5
  const count=Math.round(w/(detail?.36:1.08))
  box(0,w,.02,h,-.15,.087,0x4c6472,'glass')
  const stripe=0xece3cf
  box(0,w,.01,.164,-.09,.834,0xaaa394)
  for(let j=0;j<=5;j++){
    const y=plinth+step*j
    const shelf=(a:number,b:number)=>{
      box(a,b,y-.106,j===5?h:y+.133,-.107,.912,stripe)
      if(detail){
        box(a,b,y-.139,y-.104,.47,.895,0x786c58,'metal')
        box(a,b,y-.061,y+.129,.907,.933,0xfff5da,'plaster')
      }
    }
    if(bridge&&j===1){shelf(0,3.39);shelf(7.43,w)}
    else shelf(0,w)
    if(!detail||j===5)continue
    box(.03,w-.03,y+2.61,y+2.7,.067,.165,metalTrim,'metal')
    for(let i=0;i<Math.floor(w/3.69);i++){
      if((13*i+19*j)%11>3)continue
      const x=i*3.69
      box(x+.18,x+3.44,y+.19,y+step-.18,.059,.128,0x6a8990,'lit')
    }
  }
  for(let i=0;i<count;i++){
    const x=w*(i+.5)/count
    const blade=move(f,x,.483,.106)
    const d=detail?.041:.106
    // Give the exposed narrow edge a pale cap. Its contrast against the
    // foil's return keeps the cadence visible at an oblique angle.
    const panel=(lo:number,hi:number)=>{
      blade.box(-d,d,lo,hi,-.361,.363,i%3===0?0xdacb9e:0xcdbc91,'plaster')
      if(!detail)return
      blade.box(-.049,.049,lo,hi,.344,.389,0xfffcee,'plaster')
      blade.quad([-.049,lo,.389],[-.049,hi,.389],[-.049,hi,.244],[-.049,lo,.244],0x9c865f,'metal')
    }
    if(bridge&&x>3.36&&x<7.44){panel(.06,4.122);panel(8.515,h-.23)}
    else panel(.06,h-.24)
    if(detail&&i%10===5&&!(bridge&&x<7.71)){
      box(x+.118,x+.173,.12,h,.053,.31,iron,'metal')
    }
  }
  for(const x of [0,w-.252])box(x,x+.252,.06,h,-.038,.949,0xe8e4da)
  if(bridge){
    for(const x of [3.39,7.43])box(x-.066,x+.066,4.101,8.58,.04,.917,iron,'metal')
    box(3.31,7.49,8.463,8.64,.015,.876,metalTrim,'metal')
  }
  box(0,w,h,h+.063,-.1,.962,silver,'metal')
}

/** Vertical louvers reach the ground along the two long elevations. */
export function yimingBarriers(b:Building):Polygon[]{
  const r=ordered(b.plan[0],[87.2,307.73],[101.4,326.64])
  return [1,7].map(i=>{
    const a=r[i],d=r[(i+1)%r.length]
    const w=Math.hypot(a[0]-d[0],a[1]-d[1])
    const {q}=frame(a,Math.atan2(a[1]-d[1],d[0]-a[0]))
    return [[a,d,q(w,.921),q(0,.921)]]
  })
}

function yiming(m:Model,b:Building,detail:boolean) {
  const r=ordered(b.plan[0],[87.2,307.73],[101.4,326.64])
  const side=(i:number)=>span(m,detail,r[i],r[(i+1)%r.length])
  const f=side(0), h=b.height
  const {box}=f
  m.prism(b.plan,0,h-.41,stone)
  m.prism(b.plan,h-.41,.41,roof,'roof')
  shortWall(f,f.w,h,true)
  shortWall(side(5),side(5).w,h,false)
  louvers(side(1),side(1).w,h,true)
  louvers(side(7),side(7).w,h,false)
  for (const i of [3,4,6]) {
    const g=side(i)
    range(g,g.w,h,5,Math.max(2,Math.round(g.w/4.28)),'office')
  }
  // The roof light sits over the meeting point of the two wings.
  box(7.74,17.41,h,h+.84,-84.83,-70.34,concrete)
  box(7.91,17.25,h+.84,h+.97,-84.72,-70.47,0x8ca7ad,'glass')
  for (const x of [4.01,13.65]) {
    box(x,x+4.49,h,h+1.37,-42.1,-35.06,stone)
    box(x-.1,x+4.59,h+1.37,h+1.58,-42.23,-34.95,concrete,'roof')
  }
  if (!detail) return
  for (let i=0;i<7;i++) box(7.87+i*1.55,7.96+i*1.55,h+.92,h+1.04,-84.77,-70.39,sillColor,'metal')
  for (let i=0;i<10;i++) box(7.89,17.26,h+.92,h+1.05,-84.74+i*1.58,-84.66+i*1.58,sillColor,'metal')
  const inner=side(4)
  entry(inner,15.89,22.91,.064,.86,3)
  inner.box(15.12,23.58,3.35,3.53,.13,3.84,metalTrim,'metal')
  for (const x of [15.38,23.31]) inner.post(x,3.41,.04,3.4,.087,iron)
}

/** Both flights have closed, brick-faced parapets. Each top edge slopes
 * independently so the change of width can occur at the intermediate landing. */
function studioStair(f:Plane) {
  const {box,quad,beam,detail}=f
  const granite=0x5e514b, tread=0xb17755
  box(25.05,32.4,0,4.2,-.13,2.35,0xac7656,'paving')
  steps(f,25.05,32.4,2.1,4.2,2.35,7.11,detail?14:7,tread,0x885e47)
  box(25.05,34.45,0,2.1,7.11,8.81,0xa47356,'paving')
  steps(f,25.05,34.45,0,2.1,8.81,13.57,detail?14:7,tread,0x885e47)
  const side = (x:number,z0:number,z1:number,y0:number,y1:number,d:number) => {
    const a=x+d, mid=x+d*.5
    quad([x,0,z0],[x,y0,z0],[x,y1,z1],[x,0,z1],granite)
    quad([a,0,z1],[a,y1,z1],[a,y0,z0],[a,0,z0],granite)
    quad([x,0,z1],[x,y1,z1],[a,y1,z1],[a,0,z1],granite)
    beam([mid,y0,z0],[mid,y1,z1],Math.abs(d)+.038,.096,concrete,'stone')
    if (detail) beam([x,y0+.054,z0],[x,y1+.054,z1],.074,.071,chalk)
  }
  for (const [x,d] of [[25.05,-.57],[32.4,.57]]) {
    side(x,0,2.35,5.34,5.34,d)
    side(x,2.35,7.11,5.34,3.24,d)
    side(x,7.11,8.81,3.24,3.24,d)
    side(d>0 ? 34.45 : x,8.81,13.57,3.24,1.14,d)
  }
  box(32.4,35.01,0,3.24,8.26,8.81,granite)
  box(32.41,35.04,3.24,3.31,8.24,8.85,concrete)
  for (const x of [24.77,34.74]) {
    box(x-.52,x+.52,0,1.19,13.45,13.86,0x4c4543)
    box(x-.54,x+.54,1.19,1.28,13.42,13.91,stone)
  }
  if (detail) {
    balustrade(f,[28.68,4.2,2.35],[28.68,2.1,7.11],7)
    balustrade(f,[28.68,2.1,7.11],[28.68,2.1,8.81],2)
    balustrade(f,[28.68,2.1,8.81],[28.68,.05,13.51],7)
  }
}

/** A dark horizontal screen in front of the lower, recessed centre block. */
function studioLobby(f:Plane,h:number) {
  const {box,post,sign,detail} = f
  panes(f,.15,23.65,.26,h-.16,.13,16,7,0x435c65,sillColor)
  for (let i=0;i<5;i++) {
    const x = .21+i*5.81
    box(x-.14,x+.14,.03,h-.17,.055,.89,stone)
    if (detail) box(x-.054,x+.054,3.91,h,.86,1.41,iron,'metal')
  }
  for (let i=0;i<18;i++) {
    if (!detail && i%2) continue
    const y=4.36+(h-4.67)*i/17
    box(.21,23.98,y-.13,y+.13,.98,1.62,0x444e52,'metal')
    if (detail) box(.25,23.96,y+.1,y+.159,1.51,1.67,0x707a78,'metal')
  }
  if (detail) {
    box(.21,23.96,4.01,4.19,.28,1.51,iron,'metal')
    for (let i=0;i<10;i++) {
      const x=.68+i*2.5
      box(x-.076,x+.076,4.16,h-.06,.66,1.12,iron,'metal')
    }
  }
  sign('建筑与环境学院',13.79,14.12,1.75,13.61,1.57,0xece2c9)

  // The canopy, front steel columns and clerestory are distinct from the screen.
  box(23.71,24.53,.04,h,-.21,1.42,cream)
  box(35.39,36.63,.02,h+.46,-.16,1.66,0x8b9294,'metal')
  box(23.73,35.61,h-.82,h+.06,-.11,1.71,0x969e9f,'metal')
  panes(f,24.44,35.45,4.21,10.94,.139,8,2,0x6d8a93,silver)
  panes(f,24.44,35.45,13.35,14.86,.142,12,1,0x394a52,sillColor)
  box(24.44,35.45,11.01,13.29,-.17,.21,cream,'plaster')
  post(31.66,.65,4.13,h-.8,.409,0x9aa6ac)
  box(24.42,35.49,7.67,7.86,-.13,3.28,iron,'metal')
  box(24.4,35.51,7.5,7.78,3.18,3.37,darkSteel,'metal')
  entry(f,25.01,30.95,4.21,.41,2)
  if (detail) {
    for (let i=0;i<=6;i++) {
      const x=24.54+1.79*i
      box(x-.067,x+.067,7.39,7.67,.11,3.32,iron,'metal')
    }
    for (const y of [5.38,8.15,10.93,12.18,14.93])
      box(24.52,35.41,y,y+.052,.12,.28,sillColor,'metal')
    box(32.53,34.6,5.26,6.26,.19,.29,0x30506b,'metal')
    sign('筑景楼',33.57,5.76,.31,1.78,.49,0xf1deac)
  }
  studioStair(f)
}

/** The projecting corner on the right is higher than the entrance hall. */
function studioEnd(f:Plane,w:number,h:number) {
  const {box,detail}=f
  panes(f,.12,w-.09,.17,h-3.74,.149,12,9,0x5c7884,metalTrim)
  for (let i=0;i<=3;i++) {
    const x=.33+(w-.66)*i/3
    box(x-.131,x+.131,.08,h-3.69,-.064,.35,0x879492,'metal')
  }
  for (const y of [4.15,8.31,12.48,16.65]) box(.11,w-.08,y-.18,y+.17,-.05,.35,sillColor,'metal')
  box(.11,w-.08,h-6.28,h-3.07,-.07,.36,cream,'plaster')
  for (let i=0;i<2;i++) {
    const x=1.16+i*w*.46
    panes(f,x,x+w*.39,h-5.58,h-3.81,.41,6,1,glass,metalTrim)
  }
  panes(f,.44,w-.41,h-2.96,h-1.79,.19,18,1,0x3f4e54)
  box(-1.41,w+1.61,h-.22,h+.14,-3.72,2.48,0x656f72,'metal')
  box(-1.41,w+1.61,h+.14,h+.27,-3.72,2.48,0x859390,'metal')
  const count=detail ? 22 : 4
  for (let i=0;i<=count;i++) {
    const x=1.07+(w-2.13)*i/count
    box(x-.058,x+.058,h+.44,h+.58,-3.72,1.99,iron,'metal')
  }
  for (const z of [-3.61,1.86]) {
    box(.89,w-.84,h+.33,h+.5,z-.075,z+.075,iron,'metal')
    for (let i=0;i<=4;i+=detail ? 1 : 2) {
      const x=1.14+i*(w-2.28)/4
      box(x-.076,x+.076,h+.23,h+.48,z-.075,z+.075,metalTrim,'metal')
    }
  }
  if (!detail) return
  for (let i=0;i<24;i++) {
    const z=-3.61+i*.241
    box(1.03,w-1.01,h+.56,h+.62,z-.032,z+.032,0x596769,'metal')
  }
  for (let i=0;i<=9;i++) {
    const x=-1.16+(w+2.4)*i/9
    box(x-.075,x+.075,h-.51,h-.21,-.08,2.32,iron,'metal')
  }
}

function zhujing(m:Model,b:Building,detail:boolean) {
  const r=ordered(b.plan[0],[-156.57,-153.58],[-133.49,-170.94])
  const f=span(m,detail,r[1],r[3])
  const side=(i:number)=>span(m,detail,r[i],r[(i+1)%r.length])
  const {box,q}=f
  const h=b.height, low=16.78
  // Above the entrance the three wings continue upwards, outside the court.
  const upper=[r[0],r[1],q(0,-43.09),q(35.64,-43.09),...r.slice(2)]
  m.prism(b.plan,0,low,cream)
  m.prism(b.plan,low,.12,roof,'roof')
  m.prism([upper],low+.11,h-low-.42,cream)
  m.prism([upper],h-.31,.31,roof,'roof')
  studioLobby(f,low)
  studioEnd(side(2),side(2).w,h)
  for (const i of [0,3,7,8,9,12]) {
    const wing=side(i)
    range(wing,wing.w,h,6,Math.max(3,Math.round(wing.w/4.74)),'studio')
  }
  const court=ordered(b.plan[1],[-89.5,-182.55],[-80.45,-170.49])
  for (let i=0;i<court.length;i++) {
    const face=span(m,detail,court[i],court[(i+1)%court.length])
    range(face,face.w,low,4,Math.round(face.w/4.7),'court')
  }
  // Round landings and the low covered porch run along the west wing.
  const west=side(0)
  for (let i=1;i<=5;i++) {
    const y=i*(h-.26)/6
    west.post(23.5,.25,y,y+.76,1.56,stone,'plaster')
    if (detail) west.post(23.5,.25,y+.74,y+.88,1.61,chalk,'metal')
  }
  west.box(1.13,19.74,3.88,4.25,.13,3.47,0x6c6861)
  for (let i=0;i<5;i+=detail ? 1 : 2) {
    const x=1.5+4.41*i
    west.box(x-.21,x+.21,0,4.02,2.89,3.28,0x706e67)
  }
  if (detail) {
    west.box(1.02,19.85,3.59,4.46,3.32,3.58,0x484a49)
    for (let j=1;j<6;j++) for (let i=0;i<4;i++) {
      const x=2.61+4.67*i,y=(h-.26)*j/6+1.12
      west.box(x-.52,x+.52,y-.27,y+.35,.44,1.12,stone,'metal')
      for (let k=0;k<4;k++)
        west.box(x-.37,x+.37,y-.18+.12*k,y-.131+.12*k,1.12,1.16,0x8c908b,'metal')
    }
    for(const i of [4,5,6]) {
      const g=side(i)
      range(g,g.w,h,6,Math.max(2,Math.round(g.w/4.4)),'studio')
    }
  }
  // The taller wings face one another across the lower roof and the court.
  for(const wing of [span(m,detail,r[1],q(0,-43.09)),
    span(m,detail,q(35.64,-43.09),r[2]),span(m,detail,q(0,-43.09),q(35.64,-43.09))]) {
    for (let j=0;j<2;j++) {
      const y=low+.81+j*(h-low)/2
      panes(wing,.91,wing.w-.92,y,y+(h-low)/2-1.51,.14,Math.round(wing.w/1.76),1,glass)
      if(detail) {
        wing.box(.56,wing.w-.53,y-.19,y+.03,.06,.47,stone)
        for (let i=1;i<wing.w/4.72;i++) {
          const u=i*4.72
          wing.box(u-.16,u+.16,y-.11,y+(h-low)/2-1.46,.11,.24,cream)
        }
      }
    }
  }
  // Stone rooftop frame over the left wing, with open slots between uprights.
  box(-1.23,-.62,h+1.73,h+2.09,4.58,23.18,stone)
  box(-4.3,-.57,h,h+2.03,3.94,5.67,concrete)
  for (let i=0;i<=8;i+=detail ? 1 : 2) {
    const z=5.12+i*2.21
    box(-1.22,-.68,h,h+1.82,z-.2,z+.2,stone)
  }
  box(-9.21,-4.64,h,h+1.63,-28.76,-21.25,stone)
  box(37.89,43.19,h,h+1.89,-31.86,-24.62,stone)
}

const ashlar = 0xe4e1d8
const firedBrick = 0x695f5d
const darkBrick = 0x5d5555

/** A run of paired windows between brick piers below a recessed loggia.
 * The top gallery occupies the setback in the upper footprint. */
function lawGallery(f:Plane,h:number) {
  const {box,detail}=f
  const w=43/9, patio=h-4.36
  box(.04,42.98,.3,patio,.008,.12,0x304958,'glass')
  box(.01,43,0,.94,-.02,.72,ashlar)
  box(.01,43,4.47,5.75,-.02,.73,ashlar)
  box(.036,42.96,patio-.22,patio+.16,-1.84,.72,firedBrick,'brick')
  box(.51,42.49,patio,h-.96,-1.94,-1.79,0x354650,'darkGlass')
  box(.01,43,patio+.88,patio+.98,.15,.24,iron,'metal')
  for(let j=1;j<3;j++) {
    const y=5.75+j*(patio-5.75)/3
    box(.03,42.97,y-.41,y+.41,.09,.32,darkBrick,'brick')
  }
  for(let i=0;i<=9;i++) {
    const x=i*w,l=Math.max(0,x-.39),r=Math.min(43,x+.39)
    box(l,r,.91,4.53,.07,.72,ashlar)
    box(l,r,5.74,h-.71,-1.96,.76,darkBrick,'brick')
    if(i===9) continue
    box(x+1.44,x+w-1.44,.91,4.53,.07,.72,ashlar)
    box(x+1.23,x+w-1.23,5.75,patio+.11,-.03,.55,firedBrick,'brick')
    if(!detail)continue
    for(const u of [x+.798,x+w-.798]) {
      for(let j=0;j<3;j++) {
        const y=5.75+j*(patio-5.75)/3,top=y+(patio-5.75)/3
        const key=(j*3+i*7+(u>x+2?4:0))%11
        if(key<6)box(u-.394,u+.394,y+.39,top-.4,.09,.155,
          key<4?0x597680:0x293c49,key<4?'lit':'glass')
        box(u-.41,u+.41,top-1.05,top-.96,.11,.23,iron,'metal')
        box(u-.43,u+.43,y+.38,y+.46,.12,.38,sillColor,'metal')
      }
      box(u-.45,u+.58,3.52,3.62,.052,.29,iron,'metal')
    }
    box(x+.43,x+w-.43,patio+.48,patio+.54,.15,.23,iron,'metal')
    for(let j=0;j<17;j++) {
      const u=x+.477+(w-.95)*j/16
      box(u-.017,u+.017,patio+.12,patio+.96,.16,.21,iron,'metal')
    }
  }
  box(.02,42.99,h-1.04,h,-2.04,.81,darkBrick,'brick')
}

/** The red plaque is an abstract line motif. The vertical letters are
 * individual planes, so they stay upright down the name pier. */
function lawPier(f:Plane,h:number) {
  const {box,detail,sign}=f
  box(58.2,67.08,0,5.75,-.05,.68,ashlar)
  box(58.2,67.08,5.75,h,-.05,.69,firedBrick,'brick')
  for(let j=0;j<5;j++) {
    const y=j===0?2.1:6.73+(j-1)*(h-6.73)/4
    const top=j===0?4.72:y+(h-6.73)/4-1.31
    for(let k=0;k<3;k++) {
      const x=63.52+k*1.03
      f.quad([x-.24,y,.722],[x+.24,y,.722],[x+.24,top,.722],[x-.24,top,.722],0x27343f,'darkGlass')
      if(detail) {
        box(x-.29,x-.22,y,top,.66,.86,slate,'metal')
        box(x+.22,x+.29,y,top,.66,.86,slate,'metal')
        box(x-.29,x+.29,y-.048,y+.012,.65,.85,concrete)
      }
    }
  }
  const cx=60.73,cy=h-2.23
  box(cx-.861,cx+.861,cy-.86,cy+.86,.64,.88,0x982f39,'metal')
  if(detail) {
    for(const offset of [-.73,.73]) {
      box(cx+offset-.029,cx+offset+.029,cy-.76,cy+.76,.86,.919,ashlar,'metal')
      box(cx-.76,cx+.76,cy+offset-.03,cy+offset+.03,.86,.919,ashlar,'metal')
    }
    for(const d of [-1,1]) {
      box(cx-.5,cx+.5,cy+d*.37-.044,cy+d*.37+.044,.86,.925,ashlar,'metal')
      box(cx+d*.3-.041,cx+d*.3+.041,cy-.55,cy+.55,.86,.92,ashlar,'metal')
    }
    box(cx-.06,cx+.06,cy-.36,cy+.36,.86,.924,ashlar,'metal')
    box(cx-.51,cx+.51,cy-.037,cy+.037,.86,.922,ashlar,'metal')
    for(let i=0;i<3;i++)sign('法学院'[i],cx,h-5.01-i*2.55,.73,1.79,1.97,brass)
  }
  // The narrow return faces of the end tower frame two vertical glass slots.
  panes(f,67.09,75.97,.14,h-1.22,-1.17,9,5,0x3e5360,iron)
  box(68.72,74.12,0,h-1.63,-1.48,.31,darkBrick,'brick')
  box(67.03,76.31,h-1.12,h,-2.46,.83,firedBrick,'brick')
  for(let i=1;i<5;i++) {
    const y=i*h/5
    box(67.07,76.18,y-.29,y+.08,-1.35,-.16,i===1 ? 0x76433e : darkBrick,'brick')
    if(detail) {
      box(69.38,73.46,y+.43,y+2.48,.28,.348,0x554d4d,'brick')
      box(69.31,73.53,y+2.44,y+2.62,.29,.49,darkBrick,'brick')
    }
  }
}

/** Eight stair treads, with a sloping approach along the stone plinth.
 * The lip and guard turn onto the first 2.2 metres of the landing. */
function lawStair(f:Plane) {
  const {box,quad,detail}=f
  box(43,58.2,0,1.32,-3.9,1.15,stone,'paving')
  steps(f,45.2,58.2,0,1.32,1.15,4.19,8,stone,0xaaa9a3)
  box(43,45.2,0,1.32,1.15,3.13,stone,'paving')
  steps(f,43,45.2,0,.495,3.13,4.19,3,stone,0xaaa9a3)
  quad([30,.018,3.13],[43,1.32,3.13],[43,1.32,1.15],[30,.018,1.15],stone,'paving')
  for(const z of [1.15,3.13]) {
    quad([30,0,z],[43,0,z],[43,1.32,z],[30,.018,z],concrete)
    balustrade(f,[30,.018,z],[43,1.32,z],12)
  }
  box(42.9,45.19,0,1.86,3.112,3.55,0x7e7772)
  box(42.86,45.23,1.86,1.94,3.08,3.6,concrete)
  // Riders turn towards the door before reaching the drop to the stair.
  balustrade(f,[45.14,1.32,1.24],[45.14,1.32,3.35],2)
  if(detail) {
    for(let i=1;i<=7;i++){
      const x=45.2+i*1.624
      for(let j=0;j<8;j++){
        const y=1.322-j*.165,z=1.15+j*.38
        box(x-.013,x+.013,y-.014,y+.007,z,z+.317,0x96938c)
      }
    }
  }
}

function lawLobby(f:Plane,h:number) {
  const {box,beam,detail}=f
  const gray=0x786e68
  panes(f,43.03,58.16,1.31,h-2.23,-3.71,10,6,0x3b566d,darkSteel)
  // A full-depth screen and the sheltered glass door sit behind the facade.
  for(const x of [46.18,54.03]) {
    box(x,x+.98,1.27,12.59,-3.88,-1.03,gray,'brick')
    box(x+.131,x+.849,3.05,3.56,-1.07,-.97,brass,'metal')
  }
  box(46.2,55,8.59,12.63,-3.88,-1.021,gray,'brick')
  box(46.11,55.08,12.62,12.78,-3.89,-.89,concrete)
  for(let i=0;i<6;i++) {
    const x=47.54+i*1.22
    box(x-.266,x+.266,10.94,11.62,-1.08,-.984,0x344754,'darkGlass')
    if(detail)box(x-.28,x+.28,10.87,10.98,-1.08,-.826,sillColor,'metal')
  }
  entry(f,47.16,54.03,1.327,-2.54,3)
  panes(f,47.13,54.05,4.34,8.61,-2.71,6,4,0x354d5b,iron)
  // A suspended glass awning and the separate slats high over the entrance.
  box(46.99,54.2,6.24,6.325,-3.23,1.12,0x739099,'glass')
  box(46.93,54.26,6.12,6.43,1.04,1.26,sillColor,'metal')
  box(42.84,58.41,h-1.11,h,-.11,.86,darkBrick,'brick')
  box(42.92,58.32,h-2.67,h,-6.1,-3.42,0x6b6560,'brick')
  const count=detail?29:11
  for(let i=0;i<count;i++) {
    const x=43.25+14.7*i/(count-1)
    box(x-.061,x+.061,h-.8,h-.61,-3.64,.14,iron,'metal')
  }
  for(const x of [47.14,50.59,54.04]){
    box(x-.091,x+.091,6.04,6.25,-2.8,1.17,metalTrim,'metal')
    if(detail) beam([x,6.31,.93],[x,8.67,-1.31],.045,.045,metalTrim)
  }
  if(detail) {
    for(let i=0;i<5;i++) {
      const z=-2.5+i*.719
      box(47.08,54.12,6.12,6.29,z-.038,z+.038,metalTrim,'metal')
    }
    for(let i=0;i<3;i++) {
      const x=45.2+5.38*i
      box(x-.76,x+.76,14.81,15.56,-3.74,-3.57,0x516f7a,'lit')
      box(x-.77,x+.77,14.74,14.87,-3.79,-3.39,iron,'metal')
    }
  }
  lawStair(f)
}

/** Grey pitched roofs on the three wings. The short segment to the north
 * follows the jog in the plan, leaving the central stair block uncovered. */
function lawRoof(f:Plane,x0:number,x1:number,z0:number,z1:number,y:number,rise:number,ends=true) {
  const {quad,box,beam,detail}=f
  const top=y+rise,mid=(z0+z1)/2
  const tiles=0x62636c,edge=0x737278
  quad([x0,y,z1],[x1,y,z1],[x1,top,mid],[x0,top,mid],tiles,'roof')
  quad([x0,top,mid],[x1,top,mid],[x1,y,z0],[x0,y,z0],tiles,'roof')
  box(x0-.12,x1+.12,top-.086,top+.156,mid-.14,mid+.14,edge,'metal')
  for(const z of [z0,z1]) box(x0,x1,y-.21,y+.02,z-.094,z+.094,edge,'metal')
  for(const side of [-1,1]) {
    const x=side<0 ? x0 : x1
    const a=side<0 ? z1 : z0,b=side<0 ? z0 : z1
    quad([x,y,a],[x,top,mid-.04*side],[x,top,mid+.04*side],[x,y,b],darkBrick,'brick')
    if(!ends||!detail)continue
    for(const z of [z0,z1]) beam([x,y,z],[x,top,mid],.23,.25,edge)
    const px=x+side*.047,w=(z1-z0)*.186
    quad([px,y+.08,mid-side*w],[px,y+rise*.69,mid-side*.056],
      [px,y+rise*.69,mid+side*.056],[px,y+.08,mid+side*w],blue,'glass')
    for(const d of [-1,1]) beam([px,y+.08,mid+d*w],[px,y+rise*.69,mid],.087,.1,cream)
    beam([px,y+.35,mid-.82*w],[px,y+.35,mid+.82*w],.081,.102,cream)
    beam([px,y+.09,mid],[px,y+rise*.69,mid],.092,.086,cream)
  }
  if(detail) for(let i=1;i<8;i++) {
    const d=(z1-z0)*i/16,cy=top-rise*i/8
    for(const z of [mid-d,mid+d]) box(x0,x1,cy-.01,cy+.027,z-.038,z+.038,edge,'metal')
  }
}

function law(m:Model,b:Building,detail:boolean) {
  const r=ordered(b.plan[0],[300.67,-319.42],[256.57,-285.57])
  const side=(i:number)=>span(m,detail,r[i],r[(i+1)%r.length])
  const f=side(5),h=b.height
  const {q,box}=f
  const end=[q(58.2,-3.85),q(58.2,0),q(67.07,0),q(67.07,-1.34),q(f.w,-1.34),...r.slice(7)]
  const lower=[...r.slice(0,6),q(43,0),q(43,-3.85),...end]
  const upper=[...r.slice(0,6),q(.5,0),q(.5,-1.91),q(42.5,-1.91),
    q(42.5,0),q(43,0),q(43,-3.85),...end]
  m.prism([lower],0,h-4.36,firedBrick,'brick')
  m.prism([upper],h-4.36,4.18,firedBrick,'brick')
  m.prism([upper],h-.18,.18,slate,'roof')
  lawGallery(f,h)
  lawPier(f,h)
  lawLobby(f,h)
  for(const i of [0,4,6,7,8,9,10,14,15]) {
    const g=i===6 ? span(m,detail,q(f.w,-1.34),r[7]) : side(i)
    range(g,g.w,h,5,Math.max(3,Math.round(g.w/4.5)),'law')
  }
  // Windows and horizontal louvers mark the inset stairwell in the west arm.
  if(detail) {
    const stair=side(2)
    panes(stair,.13,stair.w-.13,.43,h-.41,.17,5,10,blue,metalTrim)
    for(let j=1;j<5;j++)stair.box(.08,stair.w-.08,h*j/5-.28,h*j/5+.26,.12,.58,cream)
    for(const i of [11,12,13]) {
      const g=side(i)
      panes(g,.21,g.w-.21,.5,h-.84,.12,Math.round(g.w/1.8),5,blue,iron)
    }
    for(const x of [43.01,58.19]) {
      box(x-.069,x+.069,.19,5.75,-3.86,.39,ashlar)
      box(x-.11,x+.11,5.75,h,-3.88,.41,firedBrick,'brick')
    }
  }
  const north=side(0),south=side(4),east=side(6)
  lawRoof(east,5.67,east.w+.52,-22.28,.51,h+.095,2.78)
  lawRoof(north,-.53,north.w+.06,-23.69,.59,h+.075,2.82)
  lawRoof(south,-.13,south.w-5.67,-19.62,.59,h+.067,2.55)
  lawRoof(f,9.54,66.15,-17.92,-4.26,h+.05,2.22,false)
}

/** All three buildings use complete, replaceable distant and close variants. */
export function colleges(m:Model,b:Building,detail:boolean) {
  switch (b.id) {
    case 'w604461377': yiming(m,b,detail); break
    case 'r12537516': zhujing(m,b,detail); break
    case 'w604433535': law(m,b,detail); break
  }
}
