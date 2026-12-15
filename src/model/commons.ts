import type { Building, Point, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

const ivory=0xe7e3d9, shell=0xdedbd1, zinc=0xa6b0b1, basalt=0x5b5c59, dark=0x35444b
const glass=0x406778, blue=0x345569, red=0xa44230
const script='"KaiTi","STKaiti","Noto Serif CJK SC","Songti SC",serif'

/** A right-handed elevation. In front of a wall its left end is a, outward is +v. */
function elevation(m:Model,a:Point,b:Point) {
  const w=Math.hypot(b[0]-a[0],b[1]-a[1])
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {w,...bay(m,a,yaw)}
}

function bay(m:Model,origin:Point,yaw:number) {
  const {p,q}=frame(origin,yaw)
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const line=(a:Vec,b:Vec,d:number,c=zinc,h=d)=>m.beam(p(...a),p(...b),d,h,c)
  return {p,q,yaw,box,line}
}
type Bay=ReturnType<typeof bay>

/** One continuous pane behind a row of structural piers and fine sash bars. */
function ribbon(f:Bay,detail:boolean,x:number,y:number,z:number,w:number,h:number,n:number,
                color=glass,pier=ivory,t=.28) {
  const {box}=f
  box(x,y,z,w,h,.12,color,'glass')
  for(let i=1;i<n;i++)box(x-w/2+w*i/n,y,z+.085,t,h+.10,.22,pier,'plaster')
  if(!detail)return
  const div=Math.max(2,Math.round(w/n/1.38))
  for(let i=1;i<n*div;i++)if(i%div)box(x-w/2+w*i/n/div,y,z+.069,.061,h,.074,zinc)
  box(x,y+h*.19,z+.076,w,.069,.065,zinc)
  for(const j of [-1,1])box(x,y+j*h/2,z+.09,w+.05,.10,.225,j<0?zinc:dark)
}

function edge(m:Model,ring:Ring,y:number,c:number,h=.34,depth=.24) {
  ring.forEach(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length]
    m.beam([x,y,z],[a,y,b],depth,h,c,'plaster')
  })
}

/** Windowed elevations on the sides away from the photographed entrances. */
function service(m:Model,a:Point,b:Point,detail:boolean,y0:number,step:number,count:number) {
  const f=elevation(m,a,b), w=f.w-3
  if(w<1)return
  for(let i=0;i<count;i++){
    const y=y0+(i+.52)*step
    if(!detail)f.box(f.w/2,y,.038,w,step*.49,.11,blue,'glass')
    else ribbon(f,true,f.w/2,y,.04,w,step*.51,Math.max(1,Math.round(w/5.8)),blue,shell,.89)
  }
}

function plant(f:Bay,detail:boolean,x:number,h:number,z:number,w:number,d:number) {
  f.box(x,h+.76,z,w,1.54,d,0xbdbab0,'plaster')
  f.box(x,h+1.57,z,w+.29,.16,d+.28,0x8d9191,'roof')
  if(!detail)return
  for(const side of [-1,1]){
    f.box(x,h+.84,z+side*(d/2+.035),w-.77,.8,.09,basalt)
    for(let i=-2;i<=2;i++)f.box(x,h+.84+.14*i,z+side*(d/2+.10),w-.7,.05,.13,zinc)
  }
}

/** Revolved lobby fitted to points 16–31. Its sloped fan roof terminates at the
 * chord in the white wall, so the back half of a cone never pierces the roof. */
function rotunda(m:Model,detail:boolean,center:Point,yaw:number) {
  const R=25.7, chord=8.73, arc=Math.acos(chord/R), count=detail?40:20
  const {p,q}=frame(center,yaw)
  const angle=(i:number,r:number)=>Math.acos(chord/r)*(2*i/count-1)
  const point=(i:number,y:number,r:number):Vec=>p(r*Math.sin(angle(i,r)),y,r*Math.cos(angle(i,r)))
  const sector=(r:number):Ring=>Array.from({length:count+1},(_,i)=>
    q(r*Math.sin(angle(i,r)),r*Math.cos(angle(i,r))))
  m.prism([sector(R+.68)],.01,.175,0x676965,'stone')
  m.prism([sector(R+.31)],.18,.166,0x8f938e,'stone')
  m.prism([sector(R+.82)],11.42,.32,0x46494a,'metal')
  m.prism([sector(13.36)],14.22,.18,0x819da6,'metal')
  for(let i=0;i<count;i++){
    const a=point(i,.34,R), b=point(i+1,.34,R)
    const f=elevation(m,[a[0],a[2]],[b[0],b[2]])
    // Non-transparent glazing uses the same environmental reflection shader as
    // the campus. Tinted, half-embedded columns represent the visible inner row.
    const pane=(y:number,t:number,c:number)=>
      m.quad(point(i,y,R),point(i+1,y,R),point(i+1,t,R),point(i,t,R),c,'glass')
    if(detail){
      pane(.34,3.50,0x598084)
      pane(3.50,5.86,0x7ca5a5)
      pane(5.86,9.07,0x5d8790)
      pane(9.07,11.42,0x8eafb1)
      for(const y of [1.65,3.5,5.86,9.07,11.22]){
        f.box(f.w/2,y,.04,f.w+.02,.052,.075,0x9bafb2)
        f.box(0,y,.096,.18,.13,.12,0xc3cdcc)
      }
      f.box(0,5.87,.035,.148,11.08,.17,0x8daeb1)
      f.box(.045,5.87,.139,.035,11.08,.045,0xc2d0ce)
    }else{
      pane(.34,11.42,0x68949a)
      f.box(0,5.87,.022,.15,11.08,.19,0x9dbaba)
    }
    if(detail?(i-20+3)%6===0:(i-10+1)%3===0){
      m.cylinder(f.p(0,5.895,-.26),.47,11.11,0xabc9c7,'plaster',.47,detail?12:8)
    }
    const l=point(i,11.74,R+.82),r=point(i+1,11.74,R+.82)
    const tl=point(i,14.38,13.35),tr=point(i+1,14.38,13.35)
    m.quad(l,r,tr,tl,i%3?0x6d98ad:0x78a2b1,'glass')
    if(detail||i%2===0)m.beam(l,tl,.084,.095,0x697f85)
    if(detail){
      m.beam(l,r,.12,.12,0x1e4648)
      m.beam(point(i,11.41,R+.82),point(i+1,11.41,R+.82),.071,.079,zinc)
      m.beam(tl,tr,.13,.12,zinc)
    }
  }
  // Five tangent portals and cable-stayed glass awnings follow the curved wall.
  for(let i=-2;i<=2;i++){
    const t=i*arc*.30
    const {box,line}=bay(m,q(R*Math.sin(t),R*Math.cos(t)),yaw+t)
    box(0,1.80,.066,4.08,2.92,.17,0x304648,'darkGlass')
    for(const s of [-1,1])box(s*2.20,1.86,.066,.36,3.01,.56,ivory,'plaster')
    box(0,3.30,.12,4.74,.32,.77,ivory,'plaster')
    box(0,3.56,.83,5.12,.14,2.39,0x44717b,'glass')
    box(0,3.54,2.03,5.19,.15,.15,dark)
    if(!detail)continue
    box(0,1.53,.175,4.04,.104,.042,0xb03331)
    for(let j=-2;j<=2;j++)box(j*1.005,1.78,.187,.065,2.84,.07,zinc)
    for(const s of [-1,1]){
      box(s*.13,1.47,.253,.045,.72,.07,ivory)
      for(const x of [s*.73,s*2.07]){
        line([x,5.64,-.005],[x,3.61,1.89],.047,0xc0c8c5)
        box(x,3.48,.91,.091,.15,2.29,dark)
      }
    }
  }
}

function westOne(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],h=b.height
  const main=[r[0],r[1],r[2],r[14],r[15],r[16],...r.slice(31)]
  const wing=r.slice(2,15)
  m.prism([main],0,h,ivory,'plaster')
  m.prism([main],h-.006,.11,0xb2b2ac,'roof')
  m.prism([wing],0,9.48,0xd6d2c8,'plaster')
  m.prism([wing],9.47,.15,0xb8b4aa,'roof')
  edge(m,main,h+.20,ivory)
  edge(m,wing,9.72,shell)
  const center:Point=[-658.10,314.68], yaw=1.820265
  const f=bay(m,center,yaw)
  rotunda(m,detail,center,yaw)
  const sign=elevation(m,r[15],r[16])
  m.sign('西\n园\n一\n餐\n厅',sign.p(3.07,11.74-2*1.654,.073),1.76,1.654*5,sign.yaw,0xb77d1c,script)
  for(const y of [1.18,3.54,6.03,8.56,10.98]){
    sign.box(5.29,y,.041,.47,1.85,.13,blue,'glass')
    if(detail)sign.box(5.29,y,.118,.058,1.88,.07,dark)
  }
  sign.box(4.87,.29,.06,9.82,.58,.22,basalt,'stone')
  for(const i of [0,1,34])service(m,r[i],r[(i+1)%r.length],detail,0,h/3,3)
  for(const i of [2,4,6,7,10])service(m,r[i],r[i+1],detail,0,4.51,2)
  // The northern blind court is bounded by the lower wing. Extend its
  // side-wall bay spacing around the return. The opaque plinth remains
  // continuous, so this is not read as an entrance to the shopping street.
  const end=elevation(m,r[8],r[9]), mid=end.w/2
  end.box(mid,.45,.052,end.w-.05,.88,.116,basalt,'stone')
  end.box(mid,4.42,.078,end.w-.035,.42,.174,shell,'plaster')
  for(const x of [-1,1]){
    ribbon(end,detail,mid+x*2.23,2.33,.051,3.89,2.65,1,blue)
    ribbon(end,detail,mid+x*2.23,6.83,.051,3.89,2.32,1,blue)
    if(detail){
      end.box(mid+x*2.23,1.01,.117,4.07,.13,.29,ivory,'stone')
      end.box(mid+x*2.23,3.79,.133,4.06,.18,.32,ivory,'plaster')
      end.box(mid+x*2.23,8.13,.131,4.06,.18,.31,ivory,'plaster')
    }
  }
  if(detail){
    for(const x of [.51,mid,end.w-.51]){
      end.box(x,4.58,.117,.45,9.11,.264,ivory,'plaster')
      end.box(x,.48,.142,.486,.91,.281,basalt,'stone')
    }
    for(const x of [.18,end.w-.18]){
      end.box(x,4.64,.11,.109,9.23,.117,0x9d9e95)
      for(const y of [.72,3.22,5.59,7.96])end.box(x,y,.123,.148,.077,.16,basalt)
    }
  }
  const side=elevation(m,r[33],r[34])
  side.box(side.w/2,6.7,.033,side.w,13.45,.13,0xc16e48,'brick')
  for(let i=0;i<3;i++)ribbon(side,detail,side.w/2,2.47+4.18*i,.167,side.w-3.3,2.43,3)
  const shops=elevation(m,r[13],r[14])
  shops.box(shops.w/2,4.20,.98,shops.w,.29,2.37,shell,'plaster')
  shops.box(shops.w/2,2.02,.043,shops.w-.8,3.92,.12,0x35484c,'glass')
  shops.box(shops.w-14.22,4.95,.087,28.44,9.43,.21,0xc78252,'brick')
  ribbon(shops,detail,shops.w-16.5,3.84,.247,17.6,6.05,5,blue,zinc,.17)
  ribbon(shops,detail,(shops.w-30.5)/2,6.33,.052,shops.w-31.5,2.97,8)
  const corner=elevation(m,r[14],r[15])
  ribbon(corner,detail,corner.w/2,6.71,.052,corner.w-3.56,11.35,3,blue,zinc,.107)
  for(let i=0;i<6;i++)corner.box(corner.w/2,1.37+i*1.96,.146,corner.w-3.40,.114,.151,zinc)
  const n=Math.round(shops.w/6.16)
  for(let i=0;i<n;i++){
    const x=(i+.5)*shops.w/n
    shops.box(x,2.04,1.79,.54,4.05,.53,ivory,'plaster')
    if(!detail)continue
    if(x<shops.w-29){
      shops.box(x,1.51,.17,2.39,2.97,.16,dark,'glass')
      shops.box(x,1.51,.28,.071,2.99,.1,zinc)
    }
    shops.box(x,4.06,1.82,1.15,.082,.27,0xfff0c7,'lit')
  }
  plant(f,detail,-14.5,h+.1,-29.8,12.4,5.9)
  plant(f,detail,32.7,h+.1,-27.2,8.3,4.8)
}

/** Two groups of four square perforations, cut through the wall. */
function perforatedTower(f:Bay,w:number,H:number,right:boolean) {
  const clay=0xc77355
  const piece=(a:number,b:number,lo:number,hi:number,depth=.31)=>
    f.box((a+b)/2,(lo+hi)/2,-depth/2,b-a,hi-lo,depth,clay,'plaster')
  const start=right?w-5.16:1.21
  piece(0,w,0,H-2.90,2.12)
  piece(0,w,H-2.30,H-2.04)
  piece(0,w,H-1.44,H)
  for(const x of [.212,w-.212])f.box(x,H-1.45,-1.215,.424,2.9,1.81,clay,'plaster')
  for(const lo of [H-2.90,H-2.04]){
    let x=0
    for(const gap of [0,.86,2.11,2.97]){
      piece(x,start+gap,lo,lo+.60)
      x=start+gap+.60
    }
    piece(x,w,lo,lo+.60)
  }
}

/** The north-east corner of West Two is a quadrant. The two red towers
 * terminate different elevations, with the clinic across the lane. */
function westTwo(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],H=b.height
  const yaw=Math.atan2(r[1][1]-r[2][1],r[2][0]-r[1][0])+Math.PI
  const {q}=frame(r[0],yaw)
  const C=q(-56.04,-14.2), f=bay(m,C,yaw), radius=14.20
  const core=[r[0],r[1],r[2],f.q(-14.52,-2.09),f.q(-.5,-2.09),f.q(-.5,1.15),f.q(2.10,1.15),f.q(2.10,14.20)]
  m.prism([core],0,8.15,shell,'plaster')
  m.prism([core],8.14,.17,0xb1aba0,'roof')
  edge(m,core,8.34,shell)
  service(m,r[0],r[1],detail,0,4.05,2)
  service(m,r[1],r[2],detail,0,4.05,2)
  plant(f,detail,38.1,8.31,-20.3,14.8,5.0)
  plant(f,detail,12.9,8.31,-8.4,6.1,4.3)

  const left=bay(m,f.q(-14.52,0),yaw)
  const right=bay(m,f.q(0,1.08),yaw-Math.PI/2)
  perforatedTower(left,13.98,H,false)
  perforatedTower(right,13.17,H,true)
  const span=detail?24:12
  const theta=(i:number)=>Math.PI/2*(i/span-1)
  const pt=(r:number,i:number,y:number):Vec=>f.p(r*Math.sin(theta(i)),y,r*Math.cos(theta(i)))
  const sector=(r:number):Ring=>[C,...Array.from({length:span+1},(_,i)=>
    f.q(r*Math.sin(theta(i)),r*Math.cos(theta(i))))]
  m.prism([sector(radius+.09)],.012,.21,0x9d998e,'stone')
  m.prism([sector(radius-.88)],.213,8.02,0x283b40,'darkGlass')
  m.prism([sector(radius)],3.11,2.10,0xbdbcb9,'metal')
  m.prism([sector(radius+.59)],8.10,.22,0x494644,'metal')
  m.prism([sector(radius+.63)],8.32,.30,0xb7b8b6,'metal')
  m.prism([sector(10.72)],9.89,.88,0x9b9180,'roof')
  for(let i=0;i<span;i++){
    const a=pt(radius+.63,i,8.62), d=pt(radius+.63,i+1,8.62)
    const t=pt(10.71,i,10.76), u=pt(10.71,i+1,10.76)
    m.quad(a,d,u,t,i%3?0xb2a795:0xb6ab99,'roof')
    if(!detail&&i%2)continue
    m.beam(a,t,.054,.072,0x807b72)
    m.beam(pt(radius-.01,i,3.1),pt(radius-.01,i,5.23),.062,.073,0x777778)
    m.beam(pt(radius-.84,i,.22),pt(radius-.84,i,8.08),.084,.102,dark)
    if(!detail)continue
    m.beam(a,d,.051,.059,0x534942)
    m.beam(pt(radius+.63,i,8.32),a,.049,.056,basalt)
    m.beam(pt(radius-.09,i,5.19),pt(radius-.09,i,5.83),.055,.056,zinc)
    for(const y of [5.32,5.53,5.81]){
      m.beam(pt(radius-.09,i,y),pt(radius-.09,i+1,y),.045,.042,zinc)
    }
    m.beam(pt(radius-.43,i,3.01),pt(radius-.43,i+1,3.01),.134,.077,0xf6dda0,'lit')
  }
  for(const i of [3,9,15,21]){
    const k=i*span/24
    m.cylinder(pt(radius+.066,k,4.15),.317,8.12,0xc3c0ba,'metal',.275)
    m.cylinder(pt(radius+.066,k,1.56),.368,3.08,0xa6a6a3,'metal',.341)
    if(detail)for(const y of [.49,3.15,5.22,6.74,7.9]){
      m.cylinder(pt(radius+.066,k,y),y<3?.389:.339,.063,basalt)
    }
  }
  for(const [j,s] of Array.from('西园二餐厅').entries()){
    const t=(j-2)*.066-Math.PI/4
    m.sign(s,f.p((radius+.069)*Math.sin(t),4.15,(radius+.069)*Math.cos(t)),.908,.982,yaw+t,0x90601a,script)
  }
  const entry=bay(m,C,yaw-Math.PI/4)
  entry.box(0,1.64,13.33,4.4,2.84,.17,0x283737,'glass')
  if(detail){
    for(let i=-2;i<=2;i++)entry.box(i*1.08,1.59,13.46,.069,2.78,.069,zinc)
    entry.box(0,1.33,13.46,4.4,.072,.064,red)
    for(let j=0;j<8;j++)for(let i=0;i<3;i++){
      left.box(-.06,2.43+.704*j,-.40-.64*i,.14,.18,.18,zinc)
    }
  }

  // The hospital-facing arcade and the inclined screen above the shopfronts.
  const arcade=elevation(m,r[2],f.q(-14.52,-2.11)),n=4
  for(const y of [2.1,6.18])ribbon(arcade,detail,arcade.w/2,y,.05,arcade.w-1.4,2.48,n,blue,shell,.84)
  for(const y of [4.05,8.1])arcade.box(arcade.w/2,y,.87,arcade.w,.44,2.05,ivory,'plaster')
  for(let i=0;i<=n;i++){
    arcade.box(.34+(arcade.w-.68)*i/n,4.11,1.38,.54,8.21,.68,ivory,'plaster')
  }
  if(detail){
    for(const y of [4.49,4.78,5.1])arcade.box(arcade.w/2,y,1.36,arcade.w,.054,.08,zinc)
    for(let i=1;i<25;i++)arcade.box(arcade.w*i/25,4.7,1.36,.048,.87,.061,zinc)
  }
  const north=elevation(m,f.q(2.13,14.20),r[0])
  for(const y of [1.82,5.69])ribbon(north,detail,north.w/2,y,.046,north.w-2.02,3.26,9,glass,shell,.43)
  north.box(north.w/2,3.66,.51,north.w,.32,1.45,ivory,'plaster')
  const screen=(x:number,y:number,z:number)=>north.p(x,y,z)
  m.quad(screen(2.5,4.25,.24),screen(north.w-2.5,4.25,.24),
    screen(north.w-2.5,7.10,1.57),screen(2.5,7.10,1.57),0x8e9595,'metal')
  const count=detail?33:12
  for(let i=0;i<=count;i++){
    const x=2.5+(north.w-5)*i/count
    north.line([x,4.25,.26],[x,7.13,1.61],.081,basalt)
  }
  if(detail)for(let i=0;i<=5;i++)north.box(north.w/2,4.27+.57*i,.30+.266*i,north.w-4.95,.08,.087,zinc)
}

function grille(f:Bay,detail:boolean,x:number,y:number,z:number,width:number,height:number) {
  for(const dy of [0,height])f.box(x,y+dy,z,width,.068,.085,zinc)
  const n=Math.ceil(width/(detail?.275:1.1))
  for(let i=0;i<=n;i++)f.box(x-width/2+width*i/n,y+height/2,z,.049,height,.065,zinc)
}

function stair(m:Model,f:Bay,detail:boolean) {
  const rise=4.77,run=8.40,count=detail?28:14,w=16.73
  for(let i=1;i<=count;i++){
    const y=rise*i/count
    f.box(w/2,y/2,-run*(i-.5)/count,w,y,run/count+.002,0xcac2ae,'stone')
    if(detail)f.box(w/2,y-.039,-run*(i-1)/count,w,.063,.068,0xaba390)
  }
  f.box(w/2,rise/2,-9.04,w,rise,1.31,ivory,'stone')
  for(const x of [.19,w-.19]){
    f.line([x,.19,0],[x,rise+.19,-run],.39,ivory,.36)
    f.line([x,1.12,0],[x,rise+1.12,-run],.073,zinc)
    f.line([x,.54,0],[x,rise+.54,-run],.05,zinc)
    for(let i=0;i<=7;i++)f.box(x,.665+rise*i/7,-run*i/7,.069,.93,.069,zinc)
    f.box(x,5.89,-9.07,.073,.073,1.39,zinc)
    const k=x<1?-.016:w+.016
    m.quad(f.p(k,.08,0),f.p(k,.08,-run),f.p(k,rise+.125,-run),f.p(k,.128,0),ivory,'plaster')
  }
}

/** Cream portal and the deep brown suspended window above the planted edge.
 * All stairs and columns are inside the quadrilateral used for collision. */
function eastThree(m:Model,b:Building,detail:boolean) {
  const r=b.plan[0],h=b.height,f=elevation(m,r[0],r[1])
  const {p,q,box,line}=f
  const [a,d]=[r[3],r[2]].map(frame(r[0],f.yaw).local)
  const L=(v:number,inset=0)=>q(a[0]*v/a[1]+inset,v)
  const R=(v:number,inset=0)=>q(f.w+(d[0]-f.w)*v/d[1]-inset,v)
  const cocoa=0x805e50, umber=0x755448, cream=0xf0e4d5
  const podium=[L(-9.66),R(-9.66),R(-14.6),L(-14.6)]
  const upper=[L(-14.56),R(-14.56),r[2],r[3]]
  const lower=[L(-14.6),R(-14.6,2.05),R(d[1],2.05),r[3]]
  m.prism([lower],0,6.29,cream,'plaster')
  m.prism([upper],6.27,h-6.27,cocoa,'plaster')
  m.prism([upper],h-.01,.12,0xb4aaa0,'roof')
  edge(m,upper,h+.19,umber)
  m.prism([podium],0,16.19,cream,'plaster')
  m.prism([podium],16.17,.10,0xcec6b9,'roof')
  grille(f,detail,24.34,16.26,-9.81,48.93,.89)
  plant(f,detail,16,h+.11,-52,12.9,6.28)
  plant(f,detail,37,h+.11,-24,6.59,5.48)
  service(m,r[2],r[3],detail,6.27,5.56,2)
  service(m,r[3],L(-14.6),detail,0,4.21,4)

  // Long south-east elevation. The shadow gap under the upper two bands is
  // open between the columns, and the red blades shade the panes above it.
  const side=elevation(m,R(-14.56),r[2]),w=side.w
  const bayCount=9, span=w-5.1
  for(const y of [8.92,13.43]){
    ribbon(side,detail,w/2,y,.054,span,3.42,bayCount,blue,red,.49)
    for(let i=0;i<=bayCount*2;i++){
      side.box(2.55+span*i/(bayCount*2),y,.394,.244,3.62,.93,red,'plaster')
    }
    side.box(w/2,y-1.76,.353,span+.44,.17,.89,umber,'plaster')
  }
  for(let i=0;i<=bayCount;i++){
    side.box(2.55+span*i/bayCount,3.15,-.49,.724,6.30,.83,cream,'plaster')
  }
  side.box(w/2,2.74,-1.97,span,4.91,.16,0x354d56,'glass')
  if(detail)for(let i=0;i<=bayCount*3;i++){
    side.box(2.55+span*i/(bayCount*3),2.74,-1.84,.109,4.97,.15,zinc)
  }
  const reveal=elevation(m,R(-9.66),R(-14.56))
  ribbon(reveal,detail,2.02,7.62,.06,3.65,14.82,3,blue,zinc,.109)
  if(detail)for(let j=0;j<9;j++)reveal.box(2.02,1.19+j*1.63,.176,3.76,.086,.085,zinc)

  stair(m,f,detail)
  // Upper landing, blue glazed stair hall and a short transparent canopy.
  box(10.66,9.45,-9.57,6.84,9.64,.25,0x315871,'glass')
  for(const s of [-1,1])box(10.66+3.61*s,9.53,-9.36,.43,9.65,.73,cream,'plaster')
  box(10.66,14.42,-9.34,7.65,.52,.76,cream,'plaster')
  box(10.66,7.67,-8.73,6.88,.12,1.99,0x7096a9,'glass')
  for(let i=0;i<=8;i++)box(7.30+.842*i,9.51,-9.40,.079,9.53,.085,zinc)
  for(let i=0;i<8;i++)box(10.66,4.86+i*1.30,-9.385,6.79,.09,.086,zinc)
  for(const s of [-1,1]){
    line([10.66+3.23*s,9.92,-9.39],[10.66+3.23*s,7.76,-7.82],.047,zinc)
  }
  if(detail){
    for(let j=0;j<=5;j++)box(7.43+j*1.29,7.595,-8.68,.082,.086,1.90,dark)
    box(10.66,6.07,-9.31,2.62,2.6,.14,0x263f48,'glass')
    for(const s of [-1,0,1])box(10.66+1.28*s,6.07,-9.20,.079,2.64,.128,zinc)
    box(6.65,6.57,-9.58,.81,1.18,.106,0xfaf9ea)
    m.sign('入口',p(6.65,6.56,-9.51),.79,.52,f.yaw,red)
  }
  for(let j=0;j<4;j++){
    const y=1.93+3.73*j
    ribbon(f,detail,30.91,y,-9.61,30.64,3.01,10,0x33516c,cream,.58)
    if(j===3)box(30.86,y-.98,-9.43,30.89,.58,.18,dark)
  }

  // The upper beam is independent of the cantilever, leaving a slit of sky.
  box(17.51,5.92,-5.33,1.14,11.84,8.70,cream,'plaster')
  for(const x of [41.7,44.1,46.81])box(x,5.93,-5.28,x>46?1.75:.52,11.86,8.92,cream,'plaster')
  box(32.31,11.81,-1.31,30.74,1.17,1.02,cream,'plaster')
  box(32.31,11.86,-8.94,30.69,1.06,1.48,cream,'plaster')
  for(let j=0;j<=9;j++){
    const x=18.15+3.10*j
    box(x,11.79,-5.05,.54,1.05,7.26,cream,'plaster')
    box(x,12.62,-5.07,.52,.53,6.68,blue,'glass')
  }
  for(let j=0;j<6;j++){
    box(20.87+3.32*j,2.48,-3.52,.525,4.96,2.07,cream,'plaster')
  }
  box(29.84,7.50,-6.35,19.88,5.44,6.71,umber,'plaster')
  box(29.84,5.11,-2.27,19.88,.72,1.48,umber,'plaster')
  box(29.84,9.79,-2.27,19.88,.92,1.48,umber,'plaster')
  box(20.49,7.4,-2.27,1.18,3.90,1.48,umber,'plaster')
  box(38.40,7.4,-2.27,2.76,3.90,1.48,umber,'plaster')
  for(const x of [21.13,36.96])box(x,7.395,-2.26,.138,3.88,1.44,red,'plaster')
  ribbon(f,detail,29.04,7.4,-2.93,15.85,3.87,7,0x42677c,zinc,.118)
  grille(f,detail,29.84,10.24,-1.58,19.71,.90)
  if(detail){
    for(let i=0;i<4;i++)box(29.09,5.64+1.14*i,-2.80,15.82,.069,.079,zinc)
    for(let j=0;j<6;j++)box(21.87+j*3.11,4.735,-2.6,.805,.062,.18,0xf6e7b6,'lit')
    box(38.42,9.0,-1.496,1.32,.55,.12,ivory)
    for(let k=0;k<3;k++)box(38.42,8.9+.112*k,-1.415,1.13,.047,.069,basalt)
  }
}

/** Each level is a complete replacement. IDs are the OSM footprints in layout.json. */
export function canteen(m:Model,b:Building,detail:boolean) {
  switch(b.id){
    case 'w599571305': return westOne(m,b,detail)
    case 'w599579626': return westTwo(m,b,detail)
    case 'w914373394': return eastThree(m,b,detail)
  }
}
