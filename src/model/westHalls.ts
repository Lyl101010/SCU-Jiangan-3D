import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// The anchors identify corners in the survey, not independent model origins.
// Reordering the rings does not change which wall faces each approach.
type Site={anchor:Point;entry:number;door:number;style:'arch'|'pitch'|'court'|'pair'|'offset'}
const sites:Record<string,Site>={
  w599535948:{anchor:[-537.25,-595.25],entry:2,door:3.52,style:'arch'},
  w599535949:{anchor:[-530.61,-560.43],entry:2,door:3.35,style:'arch'},
  w599535950:{anchor:[-524.90,-529.85],entry:2,door:4.01,style:'pitch'},
  w599535951:{anchor:[-504.20,-579.15],entry:0,door:2.76,style:'court'},
  w599537883:{anchor:[-452.62,-553.11],entry:9,door:5.08,style:'pair'},
  'e-north-workshop':{anchor:[-422.48,-532.09],entry:6,door:4.84,style:'offset'}
}
const light=0xe4e4df,cream=0xe6e0d2,edge=0xbac1c1,metal=0x74838a
const rail=0x4e6068,shadow=0x424e53,stone=0x949792
const panes=[0x849ca2,0x66838e,0x8aa2a5,0x7d98a4,0x74909c,0x91a3a5]
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const len=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mid=(a:Point,b:Point)=>mix(a,b,.5)

export function isWestHall(b:Building):boolean{return Object.hasOwn(sites,b.id)}

function corners(b:Building,s:Site){
  const r=b.plan[0],n=r.length
  const j=r.reduce((k,v,i)=>len(v,s.anchor)<len(r[k],s.anchor)?i:k,0)
  const area=r.reduce((sum,[x,z],i)=>sum+x*r[(i+1)%n][1]-z*r[(i+1)%n][0],0)
  return r.map((_,i)=>r[(j+(area<0?i:-i)+n)%n])
}

// Continue a surveyed return a–b as far as the opposite wall c–d. Roofs
// share the resulting cut line even where the footprint is slightly skewed.
function across(a:Point,b:Point,c:Point,d:Point){
  const u=b[0]-a[0],v=b[1]-a[1]
  return mix(c,d,((c[1]-a[1])*u-(c[0]-a[0])*v)/((d[0]-c[0])*v-(d[1]-c[1])*u))
}

function face(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:len(a,b)}
}

const pier=.26,projection=.21
const large=(s:Site)=>s.style==='pair'||s.style==='offset'
export function westHallBarriers(blocks:Building[]):Polygon[]{
  const out:Polygon[]=[]
  for(const b of blocks){
    if(!isWestHall(b))continue
    const s=sites[b.id]
    if(!large(s))continue
    const r=corners(b,s),{q,w}=face(r[s.entry],r[s.entry+1]??r[0])
    for(const dx of [-1,1]){
      const x=(w+dx*(s.door+pier))/2
      out.push([[q(x-pier/2,0),q(x-pier/2,projection),q(x+pier/2,projection),q(x+pier/2,0)]])
    }
  }
  return out
}

function tools(m:Model,a:Point,b:Point,detail:boolean){
  const f=face(a,b),{p,yaw}=f
  const slab=(x:number,y:number,v:number,w:number,h:number,d:number,c:number,k:Surface='metal')=>
    m.box(p(x,y,v),[w,h,d],c,yaw,k)
  const panel=(x:number,y:number,v:number,w:number,h:number,c:number,k:Surface='metal')=>
    m.quad(p(x-w/2,y-h/2,v),p(x+w/2,y-h/2,v),p(x+w/2,y+h/2,v),p(x-w/2,y+h/2,v),c,k)
  return {...f,slab,panel,detail}
}
type Wall=ReturnType<typeof tools>

// Only the solid wings receive window rows. Their sizes are inferred.
function windowGroup(f:Wall,x:number,y:number,w:number,h:number,index:number){
  const {detail,slab,panel}=f
  panel(x,y,.025,w+.112,h+.131,shadow)
  panel(x,y,.049,w,h,panes[index%panes.length],index%13===3?'lit':'glass')
  if(!detail)return
  const n=Math.max(2,Math.round(w/.984))
  for(let k=1;k<n;k++)panel(x+w*(k/n-.5),y,.073,.049,h+.015,edge)
  if(h>1.22)panel(x,y+h*.19,.077,w+.06,.063,edge)
  slab(x,y-h*.5-.069,.062,w+.233,.098,.167,0xb8b9b0)
  panel(x,y-h*.5-.173,.024,w+.167,.088,0x8c918e)
  for(const side of [-1,1])panel(x+side*(w+.064)*.5,y,.065,.061,h+.08,0xb3bebd)
}

function entrance(f:Wall,x:number,s:Site,h:number){
  const {detail,panel,slab}=f,w=s.door,glazed=s.style==='court'
  const reach=large(s)?projection:.134,tone=glazed?0xcbc2ac:edge
  for(const side of [-1,1]){
    const a=x+side*(w+pier)/2
    slab(a,h/2,reach/2,pier,h,reach,tone,'stone')
    if(detail)panel(a,.339,reach+.006,pier,.513,stone,'stone')
  }
  if(large(s)||s.style==='arch'){
    // A paired low gate lets the eye follow the columns under the canopy.
    const sill=h-.837
    slab(x,(sill+.098)/2,.021,w,sill-.098,.102,0x81959b)
    for(const y of [sill,h-.086])slab(x,y,.031,w,.076,.127,rail)
    slab(x,h/2,.053,.12,h-.189,.155,rail)
    if(detail){
      const bars=Math.round(w/.386)*2
      for(let j=1;j<bars;j++){
        if(j===bars/2)continue
        panel(x+(j/bars-.5)*w,(sill+h-.083)/2,.057,.032,h-sill-.075,rail)
      }
      for(const side of [-1,1]){
        const u=x+side*w/4
        panel(u,sill/2+.051,.08,w/2-.189,sill-.322,0x9caaac)
        slab(x+side*.123,1.134,.11,.049,.315,.105,metal)
      }
    }
    return
  }
  slab(x,(h+.076)/2,-.022,w,h-.076,.122,shadow)
  slab(x,h+.103,.096,w+pier*2+.061,.218,.223,tone)
  const n=glazed?2:3,pitch=(w-.116)/n
  for(let j=0;j<n;j++){
    const u=x+pitch*(j+.5-n/2)
    panel(u,h/2+.045,.057,pitch-.043,h-.205,glazed?0x617e85:j%2?0x91a2a6:0x99aaac,
      glazed?'darkGlass':'metal')
    if(!glazed){
      panel(u,h*.67,.072,pitch-.198,h*.157,rail)
      panel(u,h*.67,.085,pitch-.273,h*.157-.088,0x65818a,'glass')
    }
    if(!detail)continue
    panel(u,.252,.089,pitch-.047,.176,metal)
    if(glazed)panel(u,h-.519,.096,pitch-.069,.073,edge)
    else for(let k=1;k<6;k++)if(k!==4)
      panel(u,k*h/6,.092,pitch-.043,.029,0x707f83)
  }
  if(!detail)return
  for(const side of [-1,1])slab(x+side*.122,1.339,.139,.032,.576,.094,rail)
  slab(x,.116,.103,w+.046,.083,.204,stone,'stone')
}

/** Keep the tall sides open as in the campus illustration. A low solid
 * upstand gives the existing collision boundary a visible counterpart. */
function arcade(f:Wall,s:Site,h:number,door:boolean,u:number){
  const {slab,w,detail,panel}=f
  const sill=large(s)?1.315:1.119
  function lowWall(a:number,b:number){
    const x=(a+b)/2
    if(!detail){
      panel(x,sill/2,0,b-a,sill,0xbac1bd,'plaster')
      return
    }
    slab(x,sill/2,-.091,b-a,sill,.182,0xbac1bd,'plaster')
    slab(x,sill,-.091,b-a,.098,.211,metal)
    panel(x,.425,.014,b-a,.094,stone,'stone')
  }
  if(door){
    lowWall(0,u-s.door/2)
    lowWall(u+s.door/2,w)
    entrance(f,u,s,large(s)?2.261:2.034)
  }else lowWall(0,w)
  slab(w/2,h-.094,-.053,w+.069,.187,.216,0x819198)
}

type Wing='open'|'low'|'link'|'court'
function frontage(m:Model,b:Building,detail:boolean){
  const s=sites[b.id],r=corners(b,s),n=r.length
  const entry=mid(r[s.entry],r[(s.entry+1)%n])
  // One long frontage can belong to two volumes of different height. Keep
  // the door on the ORIGINAL centreline even after splitting an edge.
  const run=(i:number,h:number,kind:Wing,a=r[i],z=r[(i+1)%n])=>{
    const f=tools(m,a,z,detail),{w,slab,panel}=f
    const u=f.local(entry)[0]
    const door=i===s.entry&&u>s.door*.5&&u<w-s.door*.5
    if(kind==='open'){arcade(f,s,h,door,u);return}
    const court=kind==='court'
    const top=court?2.874:Math.min(3.63,h*.627)
    const gutter=court?0xcac6b9:0x8a989d
    slab(w/2,h-.09,.038,w+.043,.18,.133,gutter)
    panel(w/2,h-.235,.024,w,.114,0x66757a)
    if(door)entrance(f,u,s,top)
    const bays=Math.max(1,Math.round(w/4.65)),pitch=w/bays
    if(court)panel(w/2,h*.49,.034,w,.197,0xbab6aa,'stone')
    for(let k=0;k<bays;k++){
      const x=(k+.5)*pitch
      const nearDoor=(width:number)=>door&&Math.abs(x-u)<(s.door+width)/2+.422
      const width=Math.min(pitch-.907,pitch*(court?.536:.675))
      if(width<1.06||w<4.27)continue
      const index=i*13+k*5+2
      if(court){
        windowGroup(f,x,h-2.072,width,1.536,index)
        if(!nearDoor(width))windowGroup(f,x,2.107,width,1.521,index+3)
      }else if(!nearDoor(width)){
        windowGroup(f,x,kind==='low'?h-1.617:2.358,width,kind==='low'?1.229:1.287,index)
      }
      if(!detail||!k)continue
      const column=pitch*k
      if(door&&Math.abs(column-u)<s.door/2+.399)continue
      panel(column,h*.504,.02,.03,h-.715,0xa9ada9)
    }
    if(!detail)return
    if(w>9){
      const x=w-.367
      slab(x,h/2,.077,.088,h-.13,.103,metal)
      for(const y of [.697,h-.757])slab(x,y,.078,.127,.041,.132,rail)
    }
    panel(w/2,.417,.02,w,.093,0xadada7,'stone')
  }
  return {r,s,run}
}

// Locate the trusses at the two jambs first, then subdivide the rest.
function frames(a:Point,b:Point,entry?:Point,door=0){
  const length=len(a,b),ticks=[0]
  function span(start:number,end:number){
    const count=Math.max(1,Math.round((end-start)/5.61))
    for(let j=1;j<=count;j++)ticks.push((start+(end-start)*j/count)/length)
  }
  if(entry){
    const x=len(a,entry),gap=(door+pier)/2
    span(0,x-gap)
    ticks.push((x+gap)/length)
    span(x+gap,length)
  }else span(0,length)
  return ticks
}

/** Northern edge a–b, southern edge d–c. A circular segment is sampled at
 * equal angles, then stretched over the surveyed quadrilateral. The darker
 * transverse joints replace part of the sheet rather than floating above it. */
function cover(m:Model,[a,b,c,d]:Ring,eave:number,ridge:number,detail:boolean,
  paint:number,ticks:number[],fold=false,sharedLeft=false){
  const length=(len(a,d)+len(b,c))/2,half=(len(a,b)+len(c,d))/4
  const spring=eave+.115,rise=ridge-spring
  const angle=2*Math.atan(rise/half),radius=(half*half+rise*rise)/(2*rise)
  const sections=fold?2:detail?12:6
  const last=ticks.length-1,join=.044/length
  function rib(i:number){
    const t=i/sections,theta=angle*(2*t-1)
    const u=fold?t:.5+radius*Math.sin(theta)/(2*half)
    const top=fold?spring+rise*(1-Math.abs(2*t-1)):spring+radius*(Math.cos(theta)-Math.cos(angle))
    const end=mix(a,b,u),start=mix(d,c,u)
    return (v:number,y=top):Vec=>{
      const [x,z]=mix(end,start,v)
      return [x,y,z]
    }
  }
  for(let i=0;i<sections;i++){
    const l=rib(i),r=rib(i+1)
    if(fold){
      m.quad(r(0,eave),l(0,eave),l(0),r(0),light,'plaster')
      m.quad(l(1,eave),r(1,eave),r(1),l(1),light,'plaster')
    }else{
      for(const t of detail?ticks:[0,1]){
        const g=l(t),h=r(t)
        m.quad(l(t,g[1]-.211),r(t,h[1]-.211),h,g,edge,'metal')
      }
    }
    const course=(t:number,T:number,tint:number)=>m.quad(l(T),r(T),r(t),l(t),tint,'metal')
    if(!detail){course(0,1,paint);continue}
    for(let k=0;k<last;k++){
      const t=ticks[k],T=ticks[k+1]
      course(k===0?0:t-join,t+join,k===0?edge:0x9faab0)
      course(t+join,T-join,k%3===1?paint-0x030302:paint)
    }
    course(1-join,1,edge)
  }
  // Adjacent roofs share one rim along the common spring line.
  for(const i of sharedLeft?[sections]:[0,sections]){
    const side=rib(i)
    m.quad(side(0,eave),side(1,eave),side(1),side(0),metal,'metal')
  }
  if(fold)return
  const yaw=face(d,c).yaw
  for(const t of ticks){
    const across=face(mix(a,d,t),mix(b,c,t)),{p,w}=across
    const v=t===0?.133:t===1?-.133:0
    for(const x of sharedLeft?[w-.143]:[.143,w-.143]){
      m.box(p(x,eave/2,v),[.26,eave,.255],light,yaw,'metal')
      if(detail)m.box(p(x,.921,v),[.289,1.318,.282],edge,yaw,'metal')
    }
    if(detail||t===0||t===1)m.box(p(w/2,eave-.095,v),[w,.184,.195],edge,across.yaw,'metal')
    if(!detail)continue
    m.box(p(w/2,(eave+ridge)/2-.009,v),[.086,ridge-eave+.014,.085],metal,yaw,'metal')
    for(const sign of [-1,1]){
      const u=sign<0?0:w
      m.beam(p(u-sign*.136,eave-1.012,v),p(u-sign*1.167,eave-.109,v),.116,.126,edge)
    }
  }
}

// The inner posts carry a continuous beam, also supporting the short
// roof where its end does not coincide with one of the long hall's ribs.
function spine(m:Model,a:Point,b:Point,h:number){
  m.beam([a[0],h-.113,a[1]],[b[0],h-.113,b[1]],.346,.227,metal)
}

/** The two side wings remain solid. The roof covers the open middle,
 * preserving the bent north end and the 2.8 m southern projection. */
function twin(m:Model,b:Building,detail:boolean,g:ReturnType<typeof frontage>){
  const {r,run}=g,H=b.height,eave=H-3
  const east=across(r[5],r[4],r[9],r[0]),west=across(r[8],r[9],r[5],r[6])
  const north=6.53,south=5.24
  const back=[r[0],r[1],r[2],r[3],r[4],east],front=[west,r[6],r[7],r[8]]
  m.prism([back],.37,north-.37,0xd3d6d1,'plaster')
  m.prism([front],.37,south-.37,0xd3d6d1,'plaster')
  m.prism([back],north,.096,0xb9bdba,'roof')
  m.prism([front],south,.096,0xb3baba,'roof')
  const n=mid(r[5],east),s=mid(west,r[9])
  const grid=frames(east,r[9],mid(r[9],r[0]),g.s.door)
  cover(m,[r[5],n,s,west],eave,H,detail,0xd7dcd9,grid)
  cover(m,[n,east,r[9],s],eave,H,detail,0xe1e3dc,grid,false,true)
  spine(m,n,s,eave)
  for(let i=0;i<4;i++)run(i,north,'link')
  run(4,eave,'open')
  run(5,eave,'open',r[5],west)
  run(5,south,'link',west,r[6])
  run(6,south,'link')
  run(7,south,'link')
  run(8,eave,'open')
  run(9,eave,'open',r[9],east)
  run(9,north,'link',east,r[0])
}

/** Split the notched footprint into a wider northern barrel, a narrower
 * continuous one and a low independent return. Keep the 4.22 m offset. */
function stepped(m:Model,b:Building,detail:boolean,g:ReturnType<typeof frontage>){
  const {r,run}=g,H=b.height,eave=H-3.1
  const n=across(r[2],r[3],r[5],r[6]),s=across(r[2],r[3],r[7],r[0])
  const small=5.283
  m.prism([[s,r[0],r[1],r[2]]],.37,small-.37,0xd2d8d6,'plaster')
  const grid=frames(r[6],r[7],mid(r[6],r[7]),g.s.door)
  cover(m,[r[6],n,s,r[7]],eave,H-.97,detail,0xdde0dd,grid)
  cover(m,[n,r[5],r[4],r[3]],eave,H,detail,0xe2e3df,frames(n,r[3]),false,true)
  spine(m,n,s,eave)
  // Single sloping sheet from the high wall to the eastern gutter.
  const at=([x,z]:Point,h:number):Vec=>[x,h,z]
  const low=small+.091,high=small+.807
  const a=at(s,high),d=at(r[2],high),c=at(r[1],low),v=at(r[0],low)
  m.quad(a,v,c,d,0xb0b9ba,'metal')
  m.quad(at(s,small),at(r[0],small),v,a,light,'plaster')
  m.quad(at(r[1],small),at(r[2],small),d,c,light,'plaster')
  m.quad(at(r[0],small),at(r[1],small),c,v,metal,'metal')
  run(0,small,'link')
  run(1,small,'link')
  for(let i=2;i<=6;i++)run(i,eave,'open')
  run(7,eave,'open',r[7],s)
  run(7,small,'link',s,r[0])
}

function low(m:Model,b:Building,detail:boolean,g:ReturnType<typeof frontage>){
  const {r,s,run}=g,H=b.height
  if(s.style==='court'){
    m.prism(b.plan,.37,H-.696,cream,'plaster')
    m.prism(b.plan,H-.326,.128,0xc6bdab,'roof')
    for(let i=0;i<r.length;i++){
      run(i,H,'court')
      const {w,slab}=tools(m,r[i],r[(i+1)%r.length],detail)
      slab(w/2,H-.131,-.078,w+.16,.262,.23,0xd7d2c4,'stone')
    }
    return
  }
  const folded=s.style==='pitch',eave=H-(folded?1.355:1.765)
  if(folded)m.prism(b.plan,.37,eave-.37,0xd7cfc0,'plaster')
  const grid=frames(r[3],r[2],mid(r[3],r[2]),s.door)
  cover(m,[r[0],r[3],r[2],r[1]],eave,H,detail,folded?0xb9b3a8:0xc9d0d0,grid,folded)
  for(let i=0;i<4;i++)run(i,eave,folded?'low':'open')
}

export function westHall(m:Model,b:Building,detail:boolean){
  if(!isWestHall(b))return
  const g=frontage(m,b,detail)
  m.prism(b.plan,-.035,.405,stone,'stone')
  if(g.s.style==='pair')twin(m,b,detail,g)
  else if(g.s.style==='offset')stepped(m,b,detail,g)
  else low(m,b,detail,g)
}
