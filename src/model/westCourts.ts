import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { inside } from '../core/geometry'
import { frame, type Model, type Surface } from './api'
import { gates, type Gate } from './westGatePlan'
import { eighthDesk, eighthDeskHit, eighthService, ledges } from './westService'
export { hasCourtGate } from './westGatePlan'

/** The source has separate footprints for opposite wings. The first wing
 * owns the shared gate. Only the marked parts of the outer wall have
 * repeated deep bays. Edge numbers follow the original OSM rings. */
type Wing={
  court:number
  outer:Record<number,number>
  inner:number[]
  twin?:number
  low?:[edge:number,length:number]
}
function wing(court:number,outer:Wing['outer'],inner:number[],twin?:number,low?:Wing['low']):Wing{
  return {court,outer,inner,twin,low}
}
const wings:Record<string,Wing>={
  w599628792:wing(1,{4:3,7:1},[2,1],1),
  w599628793:wing(1,{1:2,3:1,6:1},[11,9,8],8,[0,7.6]),
  w599628788:wing(3,{4:3,7:1},[2,1],1),
  w599628790:wing(3,{7:2,9:1,12:1},[3,1,0],0,[6,7.8]),
  w599597909:wing(4,{7:3,4:1},[1,2],2),
  w599597910:wing(4,{3:3,0:1},[7,8],8,[4,7.5]),
  w599592152:wing(5,{11:1,9:2,6:1},[3,1,4],4),
  w599592154:wing(5,{3:1,5:2,0:1},[9,11,12],12,[6,8.2]),

  w599579631:wing(8,{9:3,0:2},[3,2]),
  w599579632:wing(8,{11:1,13:1,15:1,18:1},[3,5,1,0],0,[8,8.35]),
  w599579633:wing(9,{8:1,6:2,11:1},[4,2,1],1),
  w599579634:wing(9,{5:2,7:1,10:2},[3,1,0],1),

  w599573411:wing(10,{4:3,7:1},[2,1],1),
  w599573412:wing(10,{1:3,4:1},[7,6],6),
  w599580372:wing(11,{7:3,2:1},[5,4],4),
  w599580375:wing(11,{1:3,4:1},[7,6],6),
  w599579635:wing(12,{13:1,15:1,17:1,10:1},[5,3,7,8],8),
  w599579636:wing(12,{3:1,5:2,0:1},[9,11,12],12),
  w599571303:wing(13,{4:3,7:1},[2,1],1),
  w599571304:wing(13,{1:3,4:1},[7,6],6),
  w599567598:wing(14,{4:3,7:1},[2,1],1),
  w599567599:wing(14,{1:1,3:2,6:1},[9,11,8],8),

  w599567596:wing(15,{8:3,5:2,11:2},[2,1,3]),
  w599567597:wing(15,{1:3},[5]),
  w599538918:wing(16,{8:3,5:2,11:2},[2,1,3]),
  w599538919:wing(16,{1:3},[5]),
  w599538916:wing(17,{7:3,4:2,10:2},[1,0,2]),
  w599538917:wing(17,{1:3},[5]),
  w599567592:wing(18,{7:5,4:1},[1,2],2),
  w599567593:wing(18,{1:5,0:1},[5,6],6),
  w599567594:wing(19,{4:5,1:1},[6,7],7),
  w599567595:wing(19,{1:5,0:1},[5,6],6),
  w599537890:wing(20,{19:3,4:1,14:1,6:1,12:1},[9,8,10]),
  w599537891:wing(20,{5:3},[1]),
  w599537888:wing(21,{7:3,4:1},[1,2],2),
  w599537889:wing(21,{3:3,0:1},[7,8],8),
  r12871433:wing(22,{11:2,8:2},[1,6]),
  'r12871433.1':wing(22,{1:2},[3]),
  'r12871433.2':wing(22,{4:2},[2,1])
}
export function westCourtNumber(id:string){return Object.hasOwn(wings,id)?wings[id].court:0}
export function westCourtGroup(id:string){
  const n=westCourtNumber(id)
  return n?'west-court-'+n:''
}
export function isWestCourt(b:Building){return westCourtNumber(b.id)!==0}

const ivory=0xf3efe6,iron=0x43484b,stone=0x97948a,steel=0xb8bcb9,shade=0x303f41
const panes=[0x365365,0x506875,0x506369,0x6c7d84,0x455965,0x3e5660,0x596d79]
const sides=[-1,1]
type Colors={wall:number;base:number;rim:number;recess:number;edge:number}
const blue:Colors={wall:0xdce4e4,base:0xa0b0ba,rim:0x89a5bc,recess:0x536e7b,edge:0xdce7ee}
const green:Colors={wall:0xb7c8af,base:0x849680,rim:0xe9e8de,recess:0x5e7470,edge:0xeceadf}
const apricot:Colors={wall:0xe7cbb1,base:0xbca591,rim:0xa47865,recess:0x738186,edge:0xdfe1d8}
const russet:Colors={wall:0xe8e5dc,base:0xbfbaae,rim:0xdbd6cc,recess:0x6f4035,edge:0xab4d34}
const ochre:Colors={wall:0xe7c6ab,base:0xad9482,rim:0x966658,recess:0x474447,edge:0xe4dfd4}
const cream:Colors={wall:0xe2ddd1,base:0xaba39a,rim:0xc5b7a2,recess:0x5d5551,edge:0x995344}
function colors(n:number){
  if(n<6)return blue
  if(n<10)return green
  if(n<15)return apricot
  if(n===18||n===19)return ochre
  return n===22?cream:russet
}

function facade(m:Model,a:Point,b:Point,detail:boolean,tiled=false){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]),w=Math.hypot(b[0]-a[0],b[1]-a[1])
  const {p,q}=frame(a,yaw)
  const finish=(s:Surface)=>tiled&&detail&&s==='mosaic'?'residenceTile':s
  const box=(x:number,y:number,z:number,u:number,h:number,d:number,c:number,s:Surface='stone')=>
    m.box(p(x,y,z),[u,h,d],c,yaw,detail?finish(s):'mosaic')
  const face=(x:number,y:number,z:number,u:number,h:number,c:number,s:Surface='mosaic')=>{
    const l=x-u/2,r=x+u/2,lo=y-h/2,hi=y+h/2
    m.quad(p(l,lo,z),p(r,lo,z),p(r,hi,z),p(l,hi,z),c,detail||s==='lit'||s==='darkGlass'?finish(s):'mosaic')
  }
  const side=(x:number,lo:number,hi:number,v:number,t:number,c:number,s:Surface='mosaic')=>
    m.quad(p(x,lo,v),p(x,lo,t),p(x,hi,t),p(x,hi,v),c,s)
  const slab=(l:number,r:number,y:number,v:number,t:number,c:number)=>
    m.quad(p(l,y,t),p(r,y,t),p(r,y,v),p(l,y,v),c,'mosaic')
  return {model:m,p,q,w,yaw,face,box,side,slab,detail}
}
type Wall=ReturnType<typeof facade>
type Storeys={h:number;step:number;floors:number;paint:Colors;seed:number;focus:boolean}

// The low ends belong to the original footprint. Partition the two
// incident edges in place in ring order to preserve all other edge ids.
function divide(r:Ring,[e,d]:[number,number]){
  const main=r.slice(),next=(e+1)%r.length
  function cut(i:number,j:number):Point{
    const [x,z]=r[i],[dx,dz]=[r[j][0]-x,r[j][1]-z]
    const f=Math.min(.94,d/Math.hypot(dx,dz))
    return [x+dx*f,z+dz*f]
  }
  main[e]=cut(e,(e+r.length-1)%r.length)
  main[next]=cut(next,(next+1)%r.length)
  return {main,end:[main[e],r[e],r[next],main[next]]}
}

function headroom(f:Wall,x:number,h:number,paint:Colors){
  const {box,face,detail}=f
  box(x,h+.73,-4.32,4.58,1.5,3.9,paint.wall)
  if(!detail)return
  box(x,h+1.5,-4.32,4.89,.15,4.19,paint.rim,'roof')
  face(x,h+.7,-2.34,2.81,.69,iron,'metal')
  for(let j=-2;j<=2;j++)face(x,h+.72+j*.121,-2.3,2.8,.041,steel,'metal')
  for(const k of sides)box(x+k*.94,h+1.91,-4.12,.21,.86,.28,stone)
  box(x,h+2.31,-4.12,2.13,.15,.29,stone)
}

function portico(f:Wall,x:number,w:number,c:Colors){
  const {box,face,detail}=f
  face(x,1.36,.09,w,2.64,0x385360,'darkGlass')
  if(!detail){
    f.slab(x-w/2-.29,x+w/2+.29,2.89,0,1.57,c.rim)
    return
  }
  box(x,2.83,.75,w+.58,.16,1.64,c.rim)
  face(x,1.32,.13,.068,2.64,iron,'metal')
  face(x,2.23,.14,w,.085,steel,'metal')
  for(const k of sides){
    box(x+k*(w*.5+.07),1.36,.1,.15,2.75,.2,ivory)
    face(x+k*w*.35,1.13,.144,.052,2.2,steel,'metal')
    face(x+k*.09,1.26,.19,.047,.54,steel,'metal')
  }
  // Low entrance treads stay below the controller's 20 cm step.
  box(x,.063,.63,w+.65,.135,1.34,stone)
  box(x,.155,.48,w+.47,.064,1.06,0xc7bfb2)
  face(x,2.82,1.59,w+.34,.085,ivory)
}

function condenser(f:Wall,x:number,y:number,focus:boolean){
  const {face,slab,side}=f
  const w=.84,h=.53,d=.43
  face(x,y,d,w,h,0xd5d4c8,focus?'fanPanel':'metal')
  side(x-w/2,y-h/2,y+h/2,.02,d,steel,focus?'metal':'mosaic')
  side(x+w/2,y-h/2,y+h/2,d,.02,steel,focus?'metal':'mosaic')
  slab(x-.46,x+.46,y-h/2,.01,d+.02,iron)
  slab(x-.42,x+.42,y+h/2,.02,d,ivory)
  if(!focus){
    face(x-.105,y,d+.012,.39,.39,0x687173,'metal')
    return
  }
  const {model,p}=f
  for(const k of sides){
    side(x+k*.424,y-.15,y+.152,.069,.351,0x878d89,'metal')
    if(y<9)for(let i=0;i<6;i++)side(x+k*.43,y-.143,y+.143,.08+i*.045,.098+i*.045,0x545b5b,'metal')
    const a=x+k*.296
    // Two sides of an angle bracket. Both project back to the wall.
    model.quad(p(a,y-.551,0),p(a,y-.28,.362),p(a,y-.28,.319),p(a,y-.515,0),0x797771,'metal')
    model.quad(p(a-.021,y-.551,0),p(a+.021,y-.551,0),p(a+.021,y-.28,.362),p(a-.021,y-.28,.362),0x8b8982,'metal')
    face(a,y-.398,.025,.057,.382,iron,'metal')
  }
}

// Complete the shallow box around each sash. The aprons and steel rails
// stop at the side jambs. This avoids seeing the sky behind a floating sill.
function casing(f:Wall,x:number,y:number,w:number,h:number,key:number,slim:boolean){
  const {face,side,slab}=f
  const a=x-w*.5,b=x+w*.5,lo=y-h*.5,hi=y+h*.5
  const linen=[0xc9bfb4,0xa3bac0,0xb3ac98,0x788583,0x99a4af,0xb9b7ab]
  const split=y+h*.245
  if(!slim&&key%5!==0&&key%5!==2){
    const sign=key%2?1:-1,full=key%7===1
    const width=w*(full?.435:.155+(key%4)*.053)
    const center=x+sign*(w-width)*.5
    const len=(split-lo-.06)*(1-.034*(key%3))
    face(center,split-.031-len/2,.088,width,len,linen[key%6],'plaster')
    face(center-sign*(width/2-.043),split-.031-len/2,.093,.024,len,0x737c7a,'plaster')
  }
  // The top four storeys keep the projecting edges and soffits. At
  // pavement level their 2 cm beads are subpixel in most views.
  if(y>7){
    face(x,split,.119,w,.059,0x969d9c,'metal')
    if(!slim)face(x,(split+lo)*.5,.126,.065,split-lo,0xb3babe,'metal')
    face(x,hi+.049,.15,w+.18,.105,ivory)
    face(x,lo-.049,.205,w+.18,.105,0xc7c4b7)
    slab(a-.09,b+.09,lo-.101,0,.205,0x757773)
    slab(a-.09,b+.09,hi,0,.15,0x838681)
    for(const k of sides)face(x+w*.5*k,y,.116,.043,h,0xb9bdb6,'metal')
    return
  }
  const shadow=0x737771
  side(a,lo,hi,0,.151,shadow)
  side(b,lo,hi,.151,0,shadow)
  for(const k of sides)face(x+w*.5*k,y,.151,.052,h+.072,0xbbbbb3,'metal')
  face(x,split,.123,w,.055,0x8e989a,'metal')
  face(x,split+.032,.113,w,.015,steel,'metal')
  face(x,hi-.016,.126,w,.048,0xb7b6ab,'metal')
  face(x,lo+.023,.123,w,.056,0x929792,'metal')
  if(!slim){
    face(x,(split+lo)*.5,.138,.059,split-lo,0xb3babe,'metal')
    face(x+.044,(split+lo)*.5,.128,.022,split-lo,iron,'metal')
    if(key%4===1)face(x-.16,hi-h*.12,.124,.042,h*.25,steel,'metal')
  }
  for(const t of [-1,1]){
    const bottom=t<0,u=bottom?lo:hi,d=bottom?.224:.163
    const c=bottom?0xc7c4b7:ivory,v=u+t*.105
    face(x,u+t*.0525,d,w+.18,.105,c)
    slab(a-.09,b+.09,u,0,d,bottom?ivory:shadow)
    slab(a-.09,b+.09,v,0,d,bottom?shadow:ivory)
    for(const e of [a-.09,b+.09])side(e,Math.min(v,u),Math.max(v,u),0,d,c)
  }
}

// Window outlines are quads. Narrow service casements alternate with
// two-leaf windows; some of the latter share a pair of condenser brackets.
function windows(f:Wall,s:Storeys,left:number,right:number,count:number,ac=false){
  const pitch=(right-left)/count
  if(pitch<1.44)return
  const {face,detail}=f
  for(let k=0;k<count;k++){
    const x=left+(k+.5)*pitch,id=Math.round(x*11)+s.seed
    const slim=pitch<2.78||(!ac&&k===0&&id%3===1)
    const width=Math.min(slim?.93:1.54,pitch*.55),v=slim?1.25:1.76
    for(let j=0;j<s.floors;j++){
      const y=(j+.56)*s.step,key=id+17*j
      const lit=key%6===0||key%13===1
      face(x,y,detail?.078:.12,width,v,panes[key%7],lit?'lit':'darkGlass')
      if(!detail)continue
      if(s.focus)casing(f,x,y,width,v,key,slim)
      else{
        face(x,y+v*.5+.058,.094,width+.16,.135,ivory)
        if(slim||j<2)face(x,y+v*.245,.105,width,.056,iron,'metal')
        if(!slim){
          face(x,y-v*.13,.109,.061,v*.74,steel,'metal')
          if(key%5===1)face(x+(key%2?1:-1)*width*.32,y-.16,.098,width*.28,v*.71,0xbdbab2)
        }
        if(j<2)face(x,y-v*.5-.053,.114,width+.14,.11,ivory)
      }
      if(ac&&pitch>3.32&&j>0&&(s.focus||j%2===1)){
        const at=x+(k%2?-1:1)*(pitch/2-.51)
        condenser(f,at,y-.67,s.focus)
      }
    }
  }
}

// The windowless returns and the base are tiled; span and floor counts
// are local to each face, including the three offsets in courts 8 and 12.
function skin(f:Wall,s:Storeys,l=0,r=f.w){
  if(r-l<.001)return
  const {h,step,paint}=s,band=h-.79
  f.face((l+r)/2,(step+band)/2,0,r-l,band-step,paint.wall)
}
function trim(f:Wall,s:Storeys){
  const {w,face,detail}=f,{h,step,paint}=s
  face(w/2,step/2,0,w,step,paint.base)
  face(w/2,h-.47,0,w,.64,paint.rim)
  if(!detail||w<6)return
  face(w/2,step-.06,.032,w,.126,0xe2dfd4)
  if(w<12)return
  face(w/2,h+.38,-.087,w,.058,iron,'metal')
  const n=Math.ceil(w/4.1)
  for(let i=0;i<n;i++)face((i+.5)*w/n,h+.18,-.084,.059,.4,steel,'metal')
}

// Set back the dark bays between genuine wall returns. The slabs sit
// within the original footprint, with only a shallow guard projecting.
function outerBays(f:Wall,s:Storeys,n:number){
  const {w,face,side,slab,detail}=f,{step,h,paint}=s
  const pitch=w/n,tall=h-.79,red=paint===russet||paint===cream
  const d=Math.min(pitch*.26,red?3.82:3.22)
  // A continuous wall between recesses shares both the texture origin
  // and the vertices across adjacent groups of casements.
  if(!detail)skin(f,s)
  let start=0
  for(let j=0;j<n;j++){
    const x=(j+.5)*pitch
    const a=x-d*.5,b=x+d*.5,lo=j*pitch,hi=lo+pitch
    const slots=Math.max(1,Math.min(3,Math.round((pitch-d)/7.9)))
    if(detail)skin(f,s,start,a)
    start=b
    windows(f,s,lo+.12,a-.13,slots)
    windows(f,s,b+.13,hi-.12,slots)
    const inset=detail?-.76:.095
    face(x,step*.57,.09,d*.47,1.13,panes[(j+s.seed)%7],'darkGlass')
    face(x,(tall+step)*.5,inset,d,tall-step,paint.recess)
    if(detail){
      side(a,step,tall,inset,0,paint.edge)
      side(b,step,tall,0,inset,paint.edge)
      slab(a,b,tall,inset,.08,paint.rim)
      for(const sign of sides)face(x+sign*d*.5,(step+tall)/2,.042,.16,tall-step,paint.edge)
    }
    for(let k=1;k<s.floors;k++){
      const deck=k*step
      const rail=red?.82:.64
      face(x,deck+rail/2,detail?.09:.185,d+.1,rail,paint.edge)
      if(!detail)continue
      slab(a,b,deck,inset,.095,paint.edge)
      face(x,deck+1.68,inset+.05,d*.79,1.92,panes[(s.seed+j+3*k)%7],(j+k)%5?'darkGlass':'lit')
      face(x,deck+1.02,.101,d+.05,.067,iron,'metal')
      face(x,deck+1.72,inset+.07,.066,1.9,steel,'metal')
      if(s.focus||red){
        for(const sign of sides)face(x+sign*d*.26,deck+(rail+1.02)/2,.099,.048,1.02-rail,iron,'metal')
      }
    }
    if(detail&&!red){
      face(a-.33,tall*.5,.14,.11,tall,steel,'metal')
      if(s.focus)face(a-.23,tall*.5,.11,.052,tall,stone)
    }
  }
  if(detail)skin(f,s,start,w)
}

// Lightweight cloth draped over the drying rail. Folds are geometry so
// shadows, the side view and the gaps between garments agree.
function onRail(f:Wall,x:number,y:number,z:number,span:number,id:number){
  const {model,p}=f
  const palette=[0x45464b,0xa09b8c,0x637683,0xb1bdc1,0x434656,0x493c37,0xb0a09a,0xdcdad1]
  const n=[2,5,3,0,4,1,6][id%7]
  const dx=(span-.34)/6
  const first=x+((id*31)%13)/12*(6-n)*dx-2.5*dx
  for(let i=0;i<n;i++){
    const key=id*37+i*17,u=first+dx*i
    const shirt=key%3!==2,w=dx*(shirt?.65:.78),h=.645+(key%11)*.048
    const c=palette[(key*13+id)%palette.length],v=z-.08+(i%3)*.081
    const shift=shirt?.17:0
    const point=(j:number,lower:boolean)=>{
      const knot=j<=1||j>=4
      const crease=Math.sin(j*2.41+key)*.046
      const dy=lower?h+.042*Math.sin(j*1.68+key):shift+(shirt&&knot?.072:0)
      return p(u+(j/5-.5)*w+(lower?.055*Math.cos(key):0),y-dy,v+(lower?crease:crease*.25))
    }
    for(let j=0;j<5;j++)model.quad(point(j,true),point(j+1,true),point(j+1,false),point(j,false),c,'plaster')
    if(shirt){
      const hook=p(u,y-.091,v)
      model.beam(p(u,y,z),hook,.016,.016,steel)
      for(const side of sides){
        const j=side<0?0:5,arm=point(j,false)
        const hand=p(u+side*(w*.5+.098),y-.368,v+.035)
        const cuff=p(u+side*(w*.5+.078),y-.474,v+.019)
        const hem=point(j,true)
        const seam=arm.map((value,i)=>value+(hem[i]-value)*.42) as typeof arm
        model.quad(arm,hand,cuff,seam,c,'plaster')
        model.beam(arm,hook,.015,.015,iron)
      }
    }else{
      for(const side of sides)model.beam(p(u+side*w*.33,y,z),p(u+side*w*.33,y-.054,v),.029,.023,steel)
    }
  }
}

// Paired white box balconies straddle a half-landing stair window.
// The end of court 10 is visible from its entrance in the SCU photo.
function pair(f:Wall,s:Storeys){
  const {w,face,side,slab,detail}=f,{step,h,paint}=s
  const center=w*.5,span=Math.min(w*.256,4.33),middle=Math.min(w*.149,2.48)
  const top=h-.79,deep=detail?1.23:.205
  const strip=paint===green?0xccd6bd:paint===blue?0xbed1d8:paint===russet?0xcebfad:0xd1b59c
  face(center,(top+step)*.5,.052,middle,top-step,strip)
  portico(f,center,Math.min(middle,2.22),paint)
  for(let k=1;k<s.floors;k++){
    const y=k*step
    face(center,y+step*.64,.119,middle*.49,.68,0x4c5861,'darkGlass')
    if(detail)face(center,y+step*.2,.123,middle*.5,.29,0x395369,'darkGlass')
  }
  for(const sign of sides){
    const x=center+sign*(middle+span)*.5,a=x-span/2,b=x+span/2
    face(x,step*.55,.123,span*.74,1.76,0x455965,'darkGlass')
    if(detail){
      for(let i=-5;i<=5;i++)face(x+i*span*.06,step*.55,.147,.031,1.79,steel,'metal')
      for(const e of [a,b])side(e,step,top,.01,deep,paint.wall)
      slab(a,b,top,0,deep,ivory)
      face(x,top-.15,deep,span+.16,.33,ivory)
    }else face(x,(step+top)/2,.1,span*.96,top-step,shade,'darkGlass')
    for(let k=1;k<s.floors;k++){
      const y=k*step,id=k+s.seed+(sign===1?4:1)
      face(x,y+.47,deep,span+.04,1.035,ivory)
      if(!detail)continue
      if(s.focus)face(x,y+step/2,.057,span,step,shade)
      face(x,y+1.64,.1,span*(s.focus?.86:.96),2.58,panes[id%7],id%4?'darkGlass':'lit')
      slab(a,b,y,0,deep,0xd7d2c7)
      face(x,y+1.12,deep-.04,span,.064,0x6c99ad,'metal')
      face(x,y+1.72,.164,.086,2.36,steel,'metal')
      if(s.focus)f.box(x,y+2.59,deep-.35,span,.041,.044,steel,'metal')
      else face(x,y+2.59,deep-.35,span,.041,steel,'metal')
      for(const d of sides)face(x+d*span*.27,y+1.018,deep-.045,.045,.19,steel,'metal')
      if(!s.focus&&id%3!==1){
        const offset=x+sign*span*.18
        face(offset,y+2.12,deep-.335,.51,.92,id%2?0x82746b:0xcbc5b8)
        face(offset-sign*.69,y+2.19,deep-.33,.5,.78,id%2?0x9daeb0:0x52636f)
      }
      if(s.focus){
        face(x,y+2.37,.152,span*.86,.069,iron,'metal')
        face(x,y+.905,deep+.011,span+.05,.078,0xd9dbd3)
        face(x,y+.12,deep+.009,span,.052,0xc4c5bd)
        slab(a,b,y+.989,deep-.19,deep+.012,0xe7e3d9)
        for(const k of sides){
          face(x+k*span*.284,y+1.68,.153,.063,2.36,steel,'metal')
          face(x+k*span*.428,y+1.654,.147,.084,2.57,0x6b7476,'metal')
          face(x+k*.105,y+1.57,.184,.037,.25,0xd3d3cf,'metal')
          f.box(x+k*span*.426,y+2.59,deep*.48,.041,.054,deep*.83,0x8e958f,'metal')
          side(x+k*span*.5,y,y+.98,deep-.18,deep+.01,0xdad6ca)
        }
        onRail(f,x,y+2.59,deep-.35,span,id)
      }
    }
  }
  if(detail){
    for(const sign of sides)face(center+sign*middle*.49,h*.47,.15,.096,h*.94,stone,'metal')
    const width=middle*.79
    for(const sign of sides)f.box(center+sign*width*.42,h+.46,-.61,.19,1.02,.25,paint.rim)
    f.box(center,h+.96,-.61,width,.18,.29,paint.edge)
    if(s.focus){
      f.box(center,h+.43,-.61,width,.15,.32,paint.rim)
      f.box(center,h+.073,-.29,middle,.21,.58,paint.rim)
      for(const sign of sides){
        f.box(center+sign*(center-.56),h+.083,-.34,1.12,.23,.68,paint.rim)
        f.box(center+sign*width*.42,h+1.11,-.61,.19,.28,.25,paint.rim)
      }
    }
  }
}

// Pipe clips, collar joints, and a short drain elbow follow the facade.
// The ground end stays within the radial clearance around the main wall.
function riser(f:Wall,s:Storeys,x:number,double=false){
  const {p,model,face,box}=f
  const h=s.h-.44,metal=0xe6e4d9
  model.cylinder(p(x,(h+.163)/2,.143),.062,h-.163,metal,'metal',.062,8)
  if(double)box(x-.118,h*.5,.09,.046,h,.062,0xa1a499,'metal')
  for(let k=0;k<s.floors;k++){
    const y=(k+.45)*s.step
    if(k<2)box(x,y,.096,.046,.057,.194,stone,'metal')
    if(k<2)model.cylinder(p(x,y,.143),.071,.045,0x87847c,'metal',.071,8)
    else face(x,y,.211,.14,.056,0x87847c,'metal')
    face(x,y+.168,.208,.135,.074,0xd3d5cd,'metal')
  }
  model.beam(p(x,h-.012,.144),p(x,h+.19,0),.109,.107,metal)
  model.beam(p(x,.212,.141),p(x,.129,.262),.111,.119,0xd3d5ce)
}

// The near return beside court 8's plaque has mesh screens and exposed
// pipes. The stepped eastern wing ends in two narrower, mostly blind walls.
function greenReturn(f:Wall,s:Storeys,near:boolean){
  const {w,face,box,detail,model,p}=f,{step}=s
  if(near)windows(f,s,.65,w-.65,2,true)
  if(!detail){
    // Keep the main slab and edges of the grilles while walking.
    if(near){
      f.slab(0,w,step+.061,0,.618,0x9d9d94)
      face(w/2,step+.095,.618,w,.094,0xc5c3b8)
      for(const k of sides){
        const x=w/2+k*(w-1.3)/4
        for(const j of [-1,1])face(x+.289*j,step*.56,.175,.035,1.769,steel)
        face(x,step*.56+.886,.176,1.54,.075,ivory)
        face(x,step*.56-.886,.176,1.54,.075,ivory)
      }
    }else face(w/2,step+.06,.093,w,.16,0xb5ad9e)
    face(w-.39,step*1.5,.115,.117,step*3,ivory)
    return
  }
  const pipe=w-1.69
  for(const x of near?[.31,pipe,w-.39]:[w-.38,.24])riser(f,s,x,x>w*.5)
  if(!near){
    // Wrap the ledges around the blind return to meet the bands on the
    // adjoining long wall. Avoid adding windows on the unverified end.
    box(w/2,step+.06,.165,w,.16,.33,0xb5ad9e)
    box(w/2,step-.19,.14,w,.11,.28,0x999488)
    return
  }
  for(let j=0;j<3;j++){
    const y=step+.095-j*.185,d=.618-j*.063
    box(w/2+.11,y,d/2,w+.22,.094,d,0xc5c3b8)
    box(w/2+.11,y-.041,d,w+.225,.045,.044,0x98978f)
  }
  // The downpipe jogs under the lip of the canopy.
  for(const k of sides){
    const a=k<0?pipe:w-.39
    model.beam(p(a,step-.36,.19),p(a,step-.36,.665),.073,.072,ivory)
    model.beam(p(a,step-.353,.659),p(a,step+.354,.659),.073,.072,ivory)
    model.beam(p(a,step+.35,.659),p(a,step+.35,.189),.073,.072,ivory)
    const x=w/2+k*(w-1.3)/4,y=.56*step
    // The two directions of the wire net stop at the window frame.
    // Short, flat strips avoid adding cylinders to the distant building.
    for(const direction of sides)for(let j=-7;j<=7;j++){
      const offset=.204*j,v=.172+direction*.008
      const a=Math.max(-.75,-.876-offset),b=Math.min(.75,.876-offset)
      const q=(t:number,h:number)=>p(x+direction*t,y+t+offset+h,v)
      model.quad(q(a,-.009),q(b,-.009),q(b,.009),q(a,.009),steel,'metal')
    }
    for(const j of [-1,1])face(x+.289*j,y,.196,.027,1.769,steel,'metal')
    for(const sign of sides)box(x+sign*.752,y,.154,.033,1.768,.086,0xd4d0c8,'metal')
  }
}

function courtWall(f:Wall,s:Storeys,main:boolean){
  const {face,w,detail}=f,{step,h,paint}=s
  const n=Math.max(1,Math.round(w/21)),pitch=w/n
  for(let i=0;i<n;i++){
    const x=(i+.5)*pitch,dim=Math.min(2.39,pitch*.16)
    const door=main&&i===Math.floor(n/2)
    const span=Math.max(1,Math.round((pitch-dim-.56)/7.9))
    windows(f,s,i*pitch+.14,x-dim/2-.14,span,detail&&span>1&&(s.focus||i%2===0))
    windows(f,s,x+dim/2+.14,(i+1)*pitch-.14,span,detail&&span>1&&(s.focus||i%2===1))
    if(door)portico(f,x,dim,paint)
    if(detail){
      face(x,(h-.79+step)*.5,.038,dim,h-.79-step,paint===russet?0xc7bfb5:ivory)
      face(x+dim*.5,(h-.79)*.5,.119,.123,h-.79,steel,'metal')
    }
    for(let j=door?1:0;j<s.floors;j++){
      const y=step*j
      face(x,y+step*.62,.121,dim*.57,.89,0x48606c,'darkGlass')
      if(detail)face(x,y+step*.24,.124,dim*.57,.36,0x445059,'darkGlass')
    }
  }
  if(detail&&s.focus){
    for(let i=0;i<n;i++)riser(f,s,(i+.5)*pitch-Math.min(2.39,pitch*.16)*.5-.29)
    f.box(w*.5,step+.06,.165,w,.16,.33,0xb5ad9e)
    f.box(w*.5,step-.19,.14,w,.11,.28,0x999488)
  }
}

function wingBody(m:Model,b:Building,wing:Wing,detail:boolean){
  const original=b.plan[0],paint=colors(wing.court),h=b.height
  const {main,end}=wing.low?divide(original,wing.low):{main:original,end:undefined}
  const plan=[main,...b.plan.slice(1)],step=(h-.79)/b.floors
  const focus=wing.court===8||wing.court===10
  m.prism(plan,h-.15,.15,0xa5a399,detail?'roof':'mosaic')
  let roof=false
  main.forEach((a,i)=>{
    const f=facade(m,a,main[(i+1)%main.length],detail,focus)
    const s={h,step,floors:b.floors,paint,seed:wing.court*23+i*3,focus}
    trim(f,s)
    const outer=wing.outer[i]
    if(outer)outerBays(f,s,outer)
    else{
      skin(f,s)
      if(i===wing.twin)pair(f,s)
      else if(wing.inner.includes(i))courtWall(f,s,i===wing.inner[0])
      else if(b.id==='w599579631'&&i===1)greenReturn(f,s,true)
      else if(b.id==='w599579632'&&(i===2||i===4))greenReturn(f,s,false)
      else if(f.w>(detail||focus?9.7:14)&&i!==wing.low?.[0]){
        const count=focus||f.w>14?Math.round(f.w/3.81):1
        windows(f,s,.5,f.w-.5,count)
      }
    }
    if(!outer||f.w<23)return
    // Keep stair overruns and pipes on the actual roof of bent wings.
    const onTop=(x:number)=>sides.every(u=>sides.every(v=>inside(f.q(x+u*2.53,-4.32+v*2.2),plan)))
    const x=f.w*(Math.floor(outer/2)+.5)/outer
    if(!roof&&onTop(x)){
      headroom(f,x,h,paint)
      roof=true
    }
    if(detail){
      f.box(f.w*.5,h+.22,-1.2,f.w-.92,.134,.14,steel,'metal')
      const posts=Math.ceil(f.w/7)
      for(let k=0;k<posts;k++)f.face((k+.5)*f.w/posts,h+.1,-1.19,.12,.23,iron,'metal')
    }
  })
  if(!end)return
  const cap=wing.court===8?4.31:4.14
  m.prism([end],cap-.17,.17,stone,detail?'roof':'mosaic')
  for(let i=0;i<3;i++){
    const f=facade(m,end[i],end[i+1],detail,focus)
    f.face(f.w*.5,(cap-.17)*.5,0,f.w,cap-.17,paint.base)
    f.face(f.w*.5,cap-.46,.051,f.w,.48,paint.rim)
    const count=Math.max(2,Math.round(f.w/3))
    for(let j=0;j<count;j++){
      const x=(j+.5)*f.w/count
      f.face(x,1.87,.082,1.56,1.35,panes[(i+j)%7],'darkGlass')
      if(detail){
        f.face(x,2.24,.112,1.56,.066,steel,'metal')
        f.face(x,1.87,.119,.052,1.35,iron,'metal')
      }
    }
  }
}

const gateBrick=0x787571,darkBrick=0x555451,black=0x272e34
const numerals=['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','二十一','二十二']

function gateLayout(gate:Gate,n:number){
  const [origin,side,left,right,l=0,r=0]=gate
  const yaw=14*Math.PI/180+side*Math.PI/2
  const {q,p,local}=frame(origin,yaw)
  // The right post in the No. 8 photograph shows its inner side. The
  // near and far corners project about 70 pixels apart. Leave the two
  // dormitory footprints fixed and widen just this opening.
  const posts=sides.map(sign=>{
    const x=n===8&&sign>0?2.94:sign*2.49
    const hinge=n===8?(sign>0?2.49:-2.04):sign*2.13
    const depth=n===8?-.31:-.06
    // A fully swung right door would cut through the service ledge.
    const angle=n===8&&sign>0?.235:0
    const w=n===8?2.24:2.17
    const a=q(hinge,depth),b=q(hinge-w*Math.sin(angle),depth-w*Math.cos(angle))
    const leaf=frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
    return {x,sign,hinge,a,b,w,leaf}
  })
  const returns=posts.map(({x,sign})=>{
    const a=q(x+sign*.33,0),tie=sign<0?q(-left,l):q(right,r)
    const f=frame(a,Math.atan2(a[1]-tie[1],tie[0]-a[0]))
    // The last upright bridges the 12 mm joint at the wall. Keep the
    // wider brick footing clear of the slightly skewed building edge.
    const w=Math.hypot(tie[0]-a[0],tie[1]-a[1])-.012
    return {a,b:f.q(w,0),...f,w}
  })
  const booth=n===8?eighthDesk:n===10?{x:-3.81,w:2.61,d:3.56,front:-.5}:undefined
  return {yaw,p,q,local,posts,returns,booth}
}

const entries=new Map(Object.entries(gates).map(([id,gate])=>{
  const n=westCourtNumber(id)
  return [n,{id,...gateLayout(gate,n)}] as const
}))

// Keep HQ 8757 estimates with the model. The rendering passes and
// the low-detail contact geometry must agree on the feet of both posts.
const eighth=entries.get(8)!
export const eightCover={x:-1.63,z:2.30,r:.421}
export const eightApron={
  joint:eighth.q(-1.09,2.027),origin:eighth.q(0,0),
  axis:[Math.cos(eighth.yaw),-Math.sin(eighth.yaw)],
  posts:eighth.posts.map(post=>post.x)
}

// The gateway sits in the gap between footprints. Picking by nearest
// centre there can lead to the other wing and a different walk-in point.
export function westCourtGateOwner(id:string,p:Point):string{
  const entry=entries.get(westCourtNumber(id))
  if(!entry)return ''
  const [x,z]=entry.local(p),booth=entry.booth
  if(x>=-2.97&&x<=entry.posts[1].x+.48&&z>=(booth===eighthDesk?-2.63:-2.31)&&z<=.52)return entry.id
  if(booth&&(booth===eighthDesk?eighthDeskHit(x,z):
    Math.abs(x-booth.x)<=booth.w/2+.4&&z>=booth.front-booth.d-.32&&z<=booth.front+.37))return entry.id
  for(const wall of entry.returns){
    const [u,v]=wall.local(p)
    if(u>=-.06&&u<=wall.w+.06&&Math.abs(v)<.15)return entry.id
  }
  return ''
}

export function westCourtBarriers(blocks:Building[]):Polygon[]{
  const walls:Polygon[]=[]
  for(const b of blocks){
    const entry=entries.get(westCourtNumber(b.id))
    if(entry?.id!==b.id)continue
    const {q,posts,returns,booth}=entry
    for(const {x:u,leaf,w} of posts){
      walls.push([[q(u-.4,-.39),q(u-.4,.39),q(u+.4,.39),q(u+.4,-.39)]])
      // Both doors swing into the court. The centre remains walkable.
      const loc=leaf.q
      walls.push([[loc(-.06,-.059),loc(-.06,.059),loc(w,.059),loc(w,-.059)]])
    }
    for(const {q:local,w} of returns){
      walls.push([[local(0,-.117),local(0,.117),local(w,.117),local(w,-.117)]])
    }
    if(booth){
      const {front}=booth,l=booth.x-booth.w*.5,r=l+booth.w,rear=front-booth.d
      walls.push([[q(l,rear),q(l,front),q(r,front),q(r,rear)]])
      if(booth===eighthDesk)for(const s of ledges){
        walls.push([[q(s.l,s.back),q(s.l,s.front),q(s.r,s.front),q(s.r,s.back)]])
      }
    }
  }
  return walls
}

function heightOfLight(n:number){return n===8||n===10?3.06:2.93}
export function westCourtLamps(n:number):Vec[]{
  const entry=entries.get(n)
  return entry?entry.posts.map(({x})=>entry.p(x,heightOfLight(n),0)):[]
}

function globe(m:Model,o:Point,n:number,studied=false){
  const segments=studied?16:8,r=studied?.233:.219
  const center=heightOfLight(n)
  const {p}=frame(o,0)
  const ring=(i:number,y:number)=>{
    const t=i*2*Math.PI/segments,rad=Math.sqrt(r*r-y*y)
    return p(rad*Math.cos(t),center+y,-rad*Math.sin(t))
  }
  const levels=studied?[-.229,-.207,-.165,-.09,0,.09,.165,.207,.229]:[-.21,-.117,0,.117,.21]
  for(let k=1;k<levels.length;k++)for(let i=0;i<segments;i++){
    const y=levels[k-1],h=levels[k]
    m.quad(ring(i,y),ring(i+1,y),ring(i+1,h),ring(i,h),0xfff2d0,'opal')
  }
  if(studied){
    m.cylinder(p(0,center+.228,0),.044,.006,0xfff2d0,'opal',.032,16)
    m.cylinder(p(0,2.708,0),.078,.215,iron,'metal')
    m.cylinder(p(0,2.828,0),.083,.062,0x4c4640,'metal',.126)
    m.cylinder(p(0,2.706,0),.093,.034,0x797770,'metal')
  }else for(const [a,b,c,d] of [[0,1,2,3],[0,3,4,7],[4,5,6,7]]){
    m.quad(ring(a,.21),ring(b,.21),ring(c,.21),ring(d,.21),0xfff2d0,'opal')
  }
}

function screen(f:Wall,door:boolean,close:boolean,eighth=false){
  const {w,face,box,detail}=f
  const bottom=door?eighth?.115:.19:.58,h=2.26
  const top=door?eighth?2.54:2.39:h
  if(!detail){
    if(close){
      if(!door)face(w/2,bottom/2,0,w,bottom,gateBrick)
      const n=Math.ceil(w/(door?.28:.22))
      for(const y of [bottom,top])face(w/2,y,0,w,.071,black,'metal')
      if(eighth)face(w/2,1.01,.025,w,.046,iron)
      const high=eighth?top:h
      for(let i=0;i<=n;i++)face(w*i/n,(high+bottom)/2,.015,.046,high-bottom+(eighth?.024:.28),black,'metal')
      return
    }
    if(!door)face(w/2,bottom/2,0,w,bottom,darkBrick)
    face(w/2,h,0,w,.11,black)
    return
  }
  if(!door)box(w/2,bottom/2,0,w,bottom,.234,close?gateBrick:darkBrick,'brick')
  if(close){
    const n=Math.ceil(w/(door?.215:.177))
    for(const y of [bottom,top])box(w/2,y,0,w,.064,.069,black,'metal')
    if(door)box(w/2,1.01,0,w,.046,.049,iron,'metal')
    for(let j=0;j<=n;j++){
      const x=w*j/n,post=j===0||j===n
      box(x,(top+bottom)/2,0,post?.065:.032,top-bottom+(door?0:.19),post?.071:.035,black,'metal')
      if(door&&j<n&&j%2===0)box(x+w/(2*n),1.82,0,w/n,.048,.037,black,'metal')
      if(!door&&!post){
        f.model.cylinder(f.p(x,top+.119,0),.028,.062,black,'metal',.005,6)
        box(x,top+.07,0,.058,.023,.058,iron,'metal')
      }
    }
    if(door){
      box(w-.145,1.04,.048,.036,.36,.043,0x565450,'metal')
      box(w-.143,.31,0,.041,.47,.046,iron,'metal')
    }
    return
  }
  for(const y of [bottom,h])face(w/2,y,.009,w,.074,black,'metal')
  const n=Math.ceil(w/(door?.235:.182))
  for(let j=0;j<=n;j++){
    const x=w*j/n
    face(x,(h+bottom)/2,.015,j===0||j===n?.067:.039,h-bottom+(door?.026:.22),black,'metal')
    if(door&&j%2===0&&j<n)face(x+w/(2*n),1.82,.018,w/n,.051,black,'metal')
  }
  if(door)face(w/2,1.01,.008,w,.047,iron,'metal')
}

/** A round patterned cover visible in the foreground of the No. 8 gate
 * photograph. It has no collision or assumed underground connection. */
function cover(m:Model,lane:ReturnType<typeof gateLayout>,detail:boolean){
  const {x,z,r}=eightCover
  if(!detail){
    // Three flat bands keep the landmark through a turn. The low rim
    // meets the paving. All three share the wall batch, with no decal.
    const ring=(radius:number,n:number)=>Array.from({length:n},(_,i)=>{
      const a=Math.PI*2*i/n
      return lane.q(x+radius*Math.cos(a),z+radius*Math.sin(a))
    })
    const rim=ring(r,20),disk=ring(.391,20),centre=ring(.156,12)
    m.prism([rim,disk],.074,.016,0x64635d,'mosaic')
    m.prism([disk,centre],.09,0,0x858380,'mosaic')
    m.prism([centre],.09,0,0x75736e,'mosaic')
    return
  }
  const p=(u:number,y:number,v:number)=>lane.p(x+u,y,z+v)
  m.cylinder(p(0,.078,0),r,.024,0x64635d,'metal',r,36)
  m.cylinder(p(0,.092,0),.391,.009,0x898780,'metal',.391,36)
  m.cylinder(p(0,.096,0),.156,.006,0x777672,'metal',.156,24)
  m.cylinder(p(0,.0995,0),.138,.005,0x85847c,'metal',.138,24)
  const groove=(u:number,v:number,w:number,a:number,color:number)=>{
    const s=Math.sin(a),c=Math.cos(a)
    const q=(i:number,j:number)=>p(u+c*i*w+s*j*.005,.1,v-s*i*w+c*j*.005)
    m.quad(q(-1,1),q(1,1),q(1,-1),q(-1,-1),color,'metal')
  }
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const u=i*.063,v=j*.063,d2=u*u+v*v
    if(d2>.344**2||d2<.194**2)continue
    const angle=(i+j)%2?Math.PI/4:-Math.PI/4
    for(const k of sides)groove(u+Math.sin(angle)*k*.009,v+Math.cos(angle)*k*.009,.026,angle,0x5a5957)
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    groove(.365*Math.sin(a),.365*Math.cos(a),i%4===0?.035:.019,a,0x444643)
  }
}

function gatehouse(m:Model,id:string,detail:boolean){
  const n=westCourtNumber(id),entry=entries.get(n)
  if(entry?.id!==id)return
  const {yaw,p,q,returns,booth}=entry
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,s:Surface='stone')=>
    m.box(p(x,y,z),[w,h,d],color,yaw,detail?s:'mosaic')
  for(const {x,a,b} of entry.posts){
    block(x,1.22,0,.8,2.44,.78,booth?gateBrick:darkBrick,'brick')
    if(!detail){
      if(booth){
        block(x,2.49,0,.89,.12,.88,stone)
        block(x,2.71,0,.18,.35,.18,iron)
        globe(m,q(x,0),n)
        screen(facade(m,a,b,false),true,true,n===8)
      }
      continue
    }
    block(x,2.47,0,.89,.101,.874,stone)
    block(x,2.558,0,.67,.105,.667,booth?gateBrick:darkBrick,'brick')
    if(!booth)block(x,2.666,0,.137,.164,.14,iron,'metal')
    globe(m,q(x,0),n,!!booth)
    screen(facade(m,a,b,true),true,!!booth,n===8)
  }
  for(const {a,b} of returns)screen(facade(m,a,b,detail),false,!!booth)
  if(n===8)cover(m,entry,detail)
  if(booth===eighthDesk)eighthService(m,entry,detail)
  else if(booth){
    const {x,w,d}=booth,sgn=Math.sign(x),z=booth.front-d/2
    block(x,1.31,z,w,2.62,d,ivory,detail?'residenceTile':'mosaic')
    block(x,2.72,z+.01,w+.76,.19,d+.6,steel,'metal')
    if(detail){
      const front=facade(m,q(x-w/2,-.5),q(x+w/2,-.5),detail)
      const u=x-sgn*w*.5
      const flank=facade(m,q(u,z-sgn*d/2),q(u,z+sgn*d/2),detail)
      for(const f of [front,flank]){
        f.face(f.w*.5,1.64,.045,f.w-.56,1.34,0x355365,'darkGlass')
        f.box(f.w*.5,.94,.12,f.w-.38,.11,.28,stone)
        f.face(f.w*.5,2.06,.069,f.w-.56,.063,steel,'metal')
        for(const k of [-1,0,1])f.face(f.w*.5+k*(f.w-.56)/4,1.64,.074,.057,1.34,iron,'metal')
        for(const sign of sides){
          f.box(f.w*.5+sign*(f.w*.5-.214),1.63,.064,.126,1.46,.14,ivory)
          f.box(f.w*.5+sign*(f.w*.5-.45),.745,.115,.059,.29,.081,iron,'metal')
        }
      }
      block(x,2.51,-.23,w-.12,.084,.125,0xffefd5,'lit')
      flank.face(sgn>0?flank.w-.158:.158,1.75,.149,.214,.327,0x524e78,'metal')
      block(x,2.79,-.177,w+.74,.08,.05,ivory)
      block(x,2.611,z,w+.69,.035,d+.49,0x8c9291,'metal')
      // Layer the projecting eaves and the brackets under the service ledge.
      block(u-sgn*.35,2.655,z,.066,.122,d+.65,0xdddcd1,'metal')
      for(const i of sides){
        const v=z+i*(d*.5-.64)
        m.beam(p(u-sgn*.057,.59,v),p(u-sgn*.271,.911,v),.037,.038,iron)
        block(u-sgn*.16,.914,v,.263,.042,.037,iron,'metal')
      }
      for(const f of [front,flank]){
        for(const y of [1.015,2.292])f.face(f.w*.5,y,.123,f.w-.53,.059,0xa8a69e,'metal')
        f.face(f.w*.5,2.40,.064,f.w-.38,.12,0xdbdcd6)
        for(const k of [-1,1])f.face(f.w*.5+k*f.w*.084,1.531,.092,.022,1.065,0xc5cbcf,'metal')
      }
      block(u-sgn*.076,1.737,-.74,.052,.34,.213,0x3b4259,'metal')
      for(const sign of sides)block(x+sign*(w*.5-.1),1.21,-.45,.126,2.42,.091,ivory)
    }
  }
  if(detail||booth){
    block(-2.49,1.997,.423,.763,.5,.074,0xf3efeb)
    block(-2.49,1.809,.47,.763,.117,.026,0x792f30)
    m.sign('西园'+numerals[n]+'舍',p(-2.49,2.065,.471),.702,.197,yaw,0x762e32,'serif',0,booth?.39:0,false,n===8)
    if(n===8&&!detail)block(-2.49,1.127,.442,.423,.308,.021,0x146a95)
    if(booth&&(n===8||detail))
      m.sign('出口',p(-2.49,1.127,.466),.355,.199,yaw,ivory,'sans-serif',0,.64,false,n===8)
    if(booth&&detail){
      if(n===8)m.sign('邮政编码 610207',p(-2.49,1.809,.489),.58,.065,yaw,0xffefe0,'sans-serif',0,.42)
      // The numbered gates in the photo set both carry a small blue
      // exit plaque. Avoid inventing postal or unit numbers elsewhere.
      block(-2.49,1.127,.412,.451,.335,.041,steel,'metal')
      block(-2.49,1.127,.442,.423,.308,.021,0x146a95,'metal')
      for(const i of sides)for(const j of sides)
        block(-2.49+.188*i,1.127+.125*j,.461,.018,.018,.008,steel,'metal')
      block(-2.893,1.21,.379,.041,2.42,.05,steel,'metal')
      for(const k of sides){
        block(-2.49+k*.383,1.28,.413,.024,2.27,.041,0xbbbab4,'metal')
        block(-2.49+k*.324,2.332,.408,.023,.169,.038,iron,'metal')
      }
      block(-2.49,2.261,.456,.786,.023,.024,steel,'metal')
      block(-2.49,1.745,.451,.786,.024,.042,iron,'metal')
      m.beam(p(-2.893,.14,.378),p(-2.922,.083,.536),.036,.033,steel)
      block(-2.058,1.495,.086,.092,.475,.202,0x343d40,'metal')
      block(-2.49,2.467,.45,.062,.213,.067,0x7c3734,'metal')
      for(const {x,sign} of entry.posts)for(const y of [.42,2.02]){
        block(x-sign*.393,y,n===8?-.31:-.189,n===8?.168:.116,.271,.138,black,'metal')
      }
      if(n===8){
        const x=entry.posts[1].x-.428
        block(x,1.245,.374,.031,2.363,.035,steel,'metal')
        block(x,2.417,.04,.031,.032,.689,steel,'metal')
        for(const y of [.37,1.36,2.24])block(x+.007,y,.372,.057,.021,.056,iron,'metal')
      }
    }
  }
}

export function westCourt(m:Model,b:Building,detail:boolean){
  if(!isWestCourt(b))return
  wingBody(m,b,wings[b.id],detail)
  gatehouse(m,b.id,detail)
}
