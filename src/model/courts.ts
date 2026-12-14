import type { Area, Campus, Point, Polygon, Vec } from '../core/types'
import { frame, type Model } from './api'

// All dimensions in metres. Each campus parcel uses its mapped outline.
// The site plan supports the layout, not exact positions of small equipment.
const PI=Math.PI, paint=0xfff9e6, grey=0x78868b, fence=0x27625c, post=0x25757c
const sides=[-1,1]
const deck=.103, lineY=.126
const yawById:Record<string,number>={
  w599562720:.008,w599562722:.245,w599640324:.234,w599640325:.254,
  w599640330:.240,w604464166:.65,'e-east-basketball':.646,'e-south-court-sport':.663
}
type Site={m:Model|undefined,yaw:number,p:(x:number,y:number,z:number)=>Vec,barriers:Polygon[]}
function site(a:Area,m:Model|undefined,yaw:number,barriers:Polygon[]):Site{
  // Reconstruct the centre of the oriented envelope. Centroids put the
  // steps in the boundary of the mixed court area in the wrong place.
  const axes=frame([0,0],yaw),ring=a.plan[0].map(axes.local)
  const middle=(i:number)=>{
    const values=ring.map(q=>q[i])
    return (Math.min(...values)+Math.max(...values))*.5
  }
  return {m,yaw,barriers,p:frame(axes.q(middle(0),middle(1)),yaw).p}
}
function at(s:Site,x:number,z:number,across=false):Site {
  const [e,,n]=s.p(x,0,z),yaw=s.yaw+(across?PI*.5:0)
  return {m:s.m,yaw,barriers:s.barriers,p:frame([e,n],yaw).p}
}
function block(s:Site,x:number,z:number,w:number,d:number) {
  if(s.m)return
  const points:Point[]=[]
  for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
    const [u,,v]=s.p(x+a*w/2,0,z+b*d/2)
    points.push([u,v])
  }
  s.barriers.push([points])
}
// Flat stripes are pairs of triangles sharing the same material. Do not
// turn each line, especially the arcs, into a separate extruded mesh.
function pad({m,p}:Site,x:number,z:number,w:number,d:number,tint:number,y=deck) {
  if(!m)return
  const a=x-w*.5,b=x+w*.5,c=z-d*.5,f=z+d*.5
  m.quad(p(a,y,f),p(b,y,f),p(b,y,c),p(a,y,c),tint,'plaster')
}
function edge(s:Site,w:number,d:number,line=.11,tint=paint){
  for(const sign of sides){
    pad(s,sign*w/2,0,line,d,tint,lineY)
    pad(s,0,sign*d/2,w+line,line,tint,lineY)
  }
}
function arc({m,p}:Site,x:number,z:number,r:number,from:number,span:number,n:number,width=.11,tint=paint,y=lineY) {
  if(!m)return
  const point=(a:number,k:number)=>p(x+Math.cos(a)*k,y,z+Math.sin(a)*k)
  const lo=r-width/2,hi=r+width/2
  let a=point(from,lo),b=point(from,hi)
  for(let i=1;i<=n;i++){
    const t=from+span*i/n,c=point(t,lo),d=point(t,hi)
    m.quad(a,c,d,b,tint,'plaster')
    a=c;b=d
  }
}
function lamp(s:Site,x:number,z:number,dir:number,tall=false){
  const {m,p,yaw}=s,h=tall?19:10
  block(s,x,z,.52,.52)
  if(!m)return
  m.cylinder(p(x,h/2,z),tall?.19:.114,h,grey,'metal',tall?.135:.084,7)
  m.box(p(x,.33,z),[.52,.66,.52],0xadaba1,yaw,'stone')
  const n=tall?4:2
  m.box(p(x,h,z),[n*.72,.16,.17],grey,yaw,'metal')
  for(let k=0;k<n;k++){
    const u=x+(k-(n-1)/2)*.72
    m.box(p(u,h+.23,z),[.55,.44,.33],0x4d6065,yaw,'metal')
    m.quad(p(u-.245,h+.444,z+dir*.18),p(u+.245,h+.444,z+dir*.18),
           p(u+.245,h+.035,z+dir*.31),p(u-.245,h+.035,z+dir*.31),0xffefc8,'lit')
  }
}
function screen(s:Site,[x,z]:Point,[u,v]:Point,height=3.2) {
  const {m,p}=s
  block(s,(x+u)/2,(z+v)/2,Math.abs(u-x)+.078,Math.abs(v-z)+.078)
  if(!m)return
  const n=Math.ceil(Math.hypot(u-x,v-z)/5)
  for(let i=0;i<=n;i++){
    const a=x+(u-x)*i/n,b=z+(v-z)*i/n
    // Two intersecting fins keep the slender posts visible edge-on.
    for(const dx of [0,.039]){
      const dz=.039-dx
      m.quad(p(a-dx,.08,b-dz),p(a+dx,.08,b+dz),p(a+dx,height+.08,b+dz),p(a-dx,height+.08,b-dz),fence,'metal')
    }
  }
  for(const h of [.24,height*.5,height])
    m.beam(p(x,h,z),p(u,h,v),.063,.068,fence,'metal')
  // Open ball-stop wires, not opaque panels across all the sight lines.
  for(let i=1;i<14;i++){
    if(i===7)continue
    const y=.15+i*(height-.15)/14
    m.quad(p(x,y,z),p(u,y,v),p(u,y+.016,v),p(x,y+.016,z),0x346e65,'metal')
  }
}
function surround(s:Site,x:number,z:number,height=3.2) {
  for(const d of sides){
    screen(s,[-x,d*z],[x,d*z],height)
    // Ground-level openings at the centre of each long side.
    for(const k of sides)screen(s,[d*x,k*2.1],[d*x,k*z],height)
  }
}
function goal(s:Site,dir:number,z:number){
  const {m,p}=s
  const a=dir*z,b=a+dir*1.84,h=2.56
  block(s,0,(a+b)*.5,7.44,1.96)
  if(!m)return
  for(const x of [-3.66,3.66]){
    m.beam(p(x,.1,a),p(x,h,a),.12,.12,paint,'metal')
    m.beam(p(x,.17,b),p(x,h,a),.075,.075,paint,'metal')
    m.beam(p(x,.15,a),p(x,.15,b),.072,.07,grey,'metal')
  }
  m.beam(p(-3.72,h,a),p(3.72,h,a),.12,.12,paint,'metal')
  m.beam(p(-3.7,.16,b),p(3.7,.16,b),.068,.06,grey,'metal')
  for(let i=1;i<24;i++){
    const x=-3.66+i*.305
    m.quad(p(x,.18,b),p(x,h,a),p(x+.027,h,a),p(x+.027,.18,b),paint,'plaster')
  }
  for(let j=1;j<10;j++){
    const y=.18+(h-.18)*j/10,v=b+(a-b)*j/10
    m.quad(p(-3.66,y,v),p(3.66,y,v),p(3.66,y+.025,v),p(-3.66,y+.025,v),paint,'plaster')
  }
}
function pitch(s:Site,w:number,d:number){
  edge(s,w,d,.153)
  pad(s,0,0,w,.15,paint,lineY)
  arc(s,0,0,9.15,0,PI*2,44,.15)
  arc(s,0,0,.13,0,PI*2,8,.24)
  const a=Math.asin(5.5/9.15)
  for(const dir of sides){
    const end=d*dir/2
    for(const [depth,width] of [[16.5,40.32],[5.5,18.32]]){
      pad(s,0,end-dir*depth,width,.14,paint,lineY)
      for(const k of sides)pad(s,k*width/2,end-dir*depth/2,.14,depth,paint,lineY)
    }
    arc(s,0,end-dir*11,.115,0,PI*2,8,.2)
    arc(s,0,end-dir*11,9.15,(dir===1?PI:0)+a,PI-2*a,16,.14)
    for(const k of sides){
      const start=dir===1?(k===1?PI:PI*1.5):(k===1?PI*.5:0)
      arc(s,k*w*.5,end,1,start,PI/2,6,.13)
      s.m?.box(s.p(k*w*.5,.89,end),[.045,1.61,.045],paint,0,'metal')
      s.m?.box(s.p(k*(w*.5+.19),1.55,end),[.38,.28,.018],0xf6a83b,s.yaw,'plaster')
    }
    goal(s,dir,d/2)
  }
}
function football(s:Site) {
  // The eastern site has two separate transverse training fields.
  for(const sign of sides){
    const field=at(s,0,sign*39,true)
    for(let i=0;i<16;i++)pad(field,0,(i-7.5)*6.93,73,6.93,i%2?0x739d46:0x55914a)
    pitch(field,68,105)
    for(const x of [-54,0,54])lamp(s,x,sign*79.1,-sign,true)
  }
  surround(s,57,80,4)
}
// Lane numerals are painted on the track. A small set of segments avoids
// one canvas, material and draw call for every number.
function numeral(s:Site,x:number,z:number,n:number){
  const bars=['','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg'][n]
  for(const b of bars) {
    if('agd'.includes(b))pad(s,x,z+('agd'.indexOf(b)-1)*.45,.47,.076,paint,lineY)
    else pad(s,x+('fe'.includes(b)?-.197:.197),z+('fb'.includes(b)?-.225:.225),.076,.45,paint,lineY)
  }
}
function stadium(s:Site) {
  // The mapped perimeter is irregular. Fit the two straightaways and arcs
  // inside it, leaving the original aprons around the finish unchanged.
  s=at(s,0,.27)
  const straight=42,r=36.63,lane=.99
  const rows=26,step=2*(straight+r)/rows
  const extent=(z:number)=>Math.sqrt(Math.max(.001,r*r-Math.max(0,Math.abs(z)-straight)**2))
  // Cut mowing stripes at the oval, using finer subdivisions at the ends.
  if(s.m)for(let i=0;i<rows;i++){
    const start=(i-rows*.5)*step
    const count=Math.abs(start+step*.5)>straight-step?6:1
    for(let j=0;j<count;j++){
      const z=start+step*j/count,v=z+step/count,a=extent(z),b=extent(v)
      s.m.quad(s.p(-b,deck,v),s.p(b,deck,v),s.p(a,deck,z),s.p(-a,deck,z),i%2?0x689c50:0x73a95b,'plaster')
    }
  }
  for(let i=0;i<=8;i++){
    const radius=r+i*lane
    for(const d of sides) {
      arc(s,0,d*straight,radius,d===1?0:PI,PI,42,.092)
      pad(s,d*radius,0,.092,straight*2,paint,lineY)
    }
    if(i===8)continue
    const mid=radius+lane/2,angle=PI+i*2*PI*lane/mid
    // Staggered start markers on the curve, finish on the west straight.
    const x=Math.cos(angle),z=Math.sin(angle)
    if(s.m){
      const point=(t:number,d:number)=>s.p(x*t-z*d,lineY,-straight+z*t+x*d)
      s.m.quad(point(radius,-.067),point(radius,.067),point(radius+lane,.067),point(radius+lane,-.067),paint,'plaster')
      numeral(s,-mid,-straight+1.35,i+1)
    }
  }
  pad(s,-r-4*lane,-straight,lane*8,.21,paint,lineY+.002)
  pitch(s,66,103)
  for(const d of sides)for(const k of sides)lamp(s,d*45.12,k*44,-k,true)
}
function basket(s:Site,sign:number,end:number) {
  const {m,p,yaw}=s,b=sign*(end-1.2),base=sign*(end+.74),h=3.16
  block(s,0,base,.72,1.04)
  if(!m)return
  m.box(p(0,.35,base),[.72,.52,1.04],0x214c57,yaw,'metal')
  m.beam(p(0,.48,base),p(0,h+.18,base-sign*.54),.22,.22,post,'metal')
  m.beam(p(0,h,base-sign*.54),p(0,h+.41,b),.16,.21,post,'metal')
  m.beam(p(0,1.94,base-sign*.3),p(0,h+.25,b+sign*.44),.083,.094,post,'metal')
  m.box(p(0,h+.44,b),[1.8,1.05,.072],0xe8f0ed,yaw,'plaster')
  const red=0xe64c26
  const stripe=(x:number,y:number,w:number,h:number)=>{
    const z=b-sign*.044
    m.quad(p(x-w/2,y-h/2,z),p(x+w/2,y-h/2,z),p(x+w/2,y+h/2,z),p(x-w/2,y+h/2,z),red,'plaster')
  }
  for(const d of sides){
    stripe(d*.298,h+.24,.044,.47)
    stripe(0,h+.24+d*.214,.61,.046)
  }
  const rim=b-sign*.38
  m.box(p(0,h,b-sign*.122),[.16,.043,.18],red,yaw,'metal')
  // Inclined strips give each ring thickness from court level and above.
  const ring=(i:number,r:number,y:number)=>p(Math.cos(i*PI/7)*r,y,rim+Math.sin(i*PI/7)*r)
  for(let i=0;i<14;i++)m.quad(ring(i,.247,h-.018),ring(i+1,.247,h-.018),
                              ring(i+1,.21,h+.019),ring(i,.21,h+.019),red,'metal')
  for(let i=0;i<10;i++){
    const a=i*.2*PI,x=Math.cos(a),z=Math.sin(a)
    m.quad(p(.221*x,h,rim+.221*z),p(.23*x-.019*z,h,rim+.23*z+.019*x),
           p(.15*x-.019*z,h-.37,rim+.15*z+.019*x),p(.15*x,h-.37,rim+.15*z),paint,'plaster')
  }
}
function basketball(s:Site,length=28,paintCourt=0x537e9b,paintKey=0xca7654){
  const end=length/2
  pad(s,0,0,16.9,length+1.8,paintCourt)
  edge(s,15,length,.097)
  arc(s,0,0,1.8,0,PI*2,22,.094)
  pad(s,0,0,15,.094,paint,lineY)
  const a=Math.acos(6.6/6.75),rise=1.575+6.75*Math.sin(a)
  for(const d of sides){
    const key=d*(end-5.8)
    pad(s,0,d*(end-2.9),4.9,5.8,paintKey,deck+.01)
    pad(s,0,key,4.9,.093,paint,lineY)
    for(const k of sides){
      pad(s,k*2.45,d*(end-2.9),.096,5.8,paint,lineY)
      pad(s,k*6.6,d*(end-rise/2),.095,rise,paint,lineY)
    }
    arc(s,0,key,1.8,d===1?PI:0,PI,13,.095)
    arc(s,0,d*(end-1.575),6.75,(d===1?PI:0)+a,PI-2*a,19,.097)
    basket(s,d,end)
  }
}
type Racket='tennis'|'volleyball'|'badminton'
function net(s:Site,w:number,h:number,sag:number,drop:number){
  const {p,m}=s
  for(const d of sides)block(s,d*w/2,0,.09,.09)
  if(!m)return
  for(const d of sides){
    const x=d*w/2
    m.box(p(x,h*.5+.13,0),[.09,h+.1,.09],post,s.yaw,'metal')
    for(let i=0;i<9;i++){
      const y=h+.104-drop*i/8,t=i===0?.069:.028
      m.quad(p(0,y-sag,0),p(x,y,0),p(x,y-t,0),p(0,y-sag-t,0),i===0?paint:0x263d42,'plaster')
    }
  }
}
function racket(s:Site,type:Racket,south=false) {
  const tennis=type==='tennis',volley=type==='volleyball'
  const w=tennis?10.97:volley?9:6.1,d=tennis?23.77:volley?18:13.4
  pad(s,0,0,w+(tennis?2.5:2),d+2.7,south?0xbf664a:volley?0x448d88:0x899b91)
  pad(s,0,0,w,d,south?0x439377:volley?0xe29a60:0xb66249,deck+.01)
  edge(s,w,d,.095)
  for(const k of sides){
    if(!volley)pad(s,k*(tennis?4.115:2.59),0,.094,d,paint,lineY)
    pad(s,0,k*(tennis?6.4:volley?3:1.98),tennis?8.23:w,.093,paint,lineY)
    if(type==='badminton')pad(s,0,k*5.94,w,.089,paint,lineY)
  }
  if(tennis)pad(s,0,0,.091,12.8,paint,lineY)
  else if(volley)pad(s,0,0,w,.09,paint,lineY)
  else for(const d of sides)pad(s,0,d*4.34,.09,4.72,paint,lineY)
  net(s,w+(tennis?1.82:volley?1.42:.13),tennis?1.07:volley?2.43:1.55,tennis?.154:.04,tennis?.99:volley?1:.76)
}
function pool(s:Site) {
  const {m,p,yaw}=s
  block(s,0,0,22,50)
  if(!m)return
  pad(s,0,0,23.4,51.4,0xf0e7ce)
  for(let i=0;i<8;i++){
    const x=(i-3.5)*2.75
    pad(s,x,0,2.75,50,i%2?0x44b7cf:0x48bfd4,deck+.009)
    pad(s,x,0,.21,46,0x2385a9,lineY)
    for(const d of sides){
      pad(s,x,d*23,1.5,.21,0x2385a9,lineY)
      m.box(p(x,.342,d*25.4),[.43,.48,.41],0xe1e0ce,yaw,'plaster')
      m.box(p(x,.596,d*25.4),[.56,.073,.54],0x498bba,yaw,'metal')
    }
    if(i===7)continue
    pad(s,x+1.375,0,.117,40,0xf8dd73,lineY)
    for(const d of sides)pad(s,x+1.375,d*22.5,.117,5,0xdc5845,lineY)
  }
  for(const d of sides) {
    const x=d*11.24
    for(const v of [-16,16]){
      for(const k of sides){
        const z=v+k*.27
        m.box(p(x,.535,z),[.048,.86,.048],grey,yaw,'metal')
        m.box(p(x-d*.23,.95,z),[.48,.049,.05],grey,yaw,'metal')
        m.box(p(x-d*.45,.538,z),[.05,.86,.05],grey,yaw,'metal')
      }
    }
  }
}
function exercise(s:Site) {
  const {m,p,yaw}=s
  pad(s,0,0,35.7,20,0x899b93)
  for(let i=0;i<6;i++){
    const x=(i-2.5)*5.45,h=2.04+(i%3)*.19
    for(const d of sides) {
      block(s,x+d*1.1,-5,.114,.114)
      if(m)m.box(p(x+d*1.1,h*.5+.1,-5),[.114,h,.114],post,yaw,'metal')
      for(const z of [2,5]){
        block(s,x+d*.28,z,.092,.092)
        if(m)m.box(p(x+d*.28,.806,z),[.092,1.42,.092],post,yaw,'metal')
      }
      if(m)m.box(p(x+d*.28,1.54,3.5),[.065,.067,3.6],0xe2c56b,yaw,'metal')
    }
    if(m)m.box(p(x,h+.1,-5),[2.28,.068,.068],0xe4c06a,yaw,'metal')
  }
}
function table(s:Site) {
  const {m,p,yaw}=s
  block(s,0,0,1.53,2.74)
  if(!m)return
  m.box(p(0,.834,0),[1.53,.06,2.74],0x326798,yaw,'plaster')
  m.box(p(0,.94,0),[1.83,.152,.026],0x233d4f,yaw,'metal')
  m.box(p(0,1.016,0),[1.83,.019,.028],paint,yaw,'metal')
  pad(s,0,0,.015,2.73,paint,.868)
  for(const d of sides)m.box(p(0,.464,d*.94),[1.23,.72,.137],0x42616c,yaw,'metal')
}
function westernCourts(s:Site) {
  // Step back eastwards from the road. Two rows of hoops occupy the
  // wide south end, and the shorter last bay holds a single court.
  for(let i=0;i<4;i++)for(const z of [11.3,42.4])basketball(at(s,-45+i*19.6,z))
  basketball(at(s,39.5,38.5))
  exercise(at(s,-36.1,-49.3))
  for(let j=0;j<3;j++)racket(at(s,-49.35+j*12.4,-20.5),'volleyball')
  for(let j=0;j<2;j++)racket(at(s,-13.1+j*9.2,-20.5),'badminton')
  for(const d of sides){
    lamp(s,-54.1,d*32,-d)
    lamp(s,21.5,29+d*27,-d)
  }
  screen(s,[-54.6,-34.1],[1.4,-34.1],2.8)
  screen(s,[-54.6,-34.1],[-54.6,21.2],3.2)
  screen(s,[-54.6,26.1],[-54.6,58.25],3.2)
  screen(s,[-54.6,58.25],[54,58.25],3.2)
  screen(s,[54,58.25],[54,24.2],3.2)
}
function draw(data:Campus,m?:Model) {
  const barriers:Polygon[]=[]
  for(const a of data.areas){
    if(a.layer!=='sport'||yawById[a.id]===undefined)continue
    const s=site(a,m,yawById[a.id],barriers)
    switch(a.id){
      case 'w599562720':
        pool(at(s,-15,-35.6))
        pool(at(s,25.4,-35.6))
        pool(at(s,-15,33.4))
        for(const x of [-28,39])lamp(s,x,-63,1)
        lamp(s,-28,62,-1)
        break
      case 'w599562722':
        for(const d of sides)for(let i=-2;i<=2;i++)racket(at(s,i*17.39,d*18),'tennis')
        surround(s,44,35.7,3.45)
        for(const d of sides)for(const j of sides)lamp(s,d*43,j*33,-j)
        break
      case 'w599640324':
        for(let i=0;i<5;i++){
          for(const z of [-44.5,-17])racket(at(s,-44+i*18,z),'tennis')
          for(const z of [12.5,43.5])basketball(at(s,(i-2)*20.5,z))
          for(const x of [39,48])table(at(s,x,-51+i*10))
        }
        for(const d of sides)for(const z of [-56,-2,56])lamp(s,d*52,z,z>0?-1:1)
        surround(s,53.4,59.1)
        break
      case 'w599640325': stadium(s);break
      case 'w599640330': westernCourts(s);break
      case 'w604464166': football(s);break
      case 'e-east-basketball':
      case 'e-south-court-sport':{
        const south=a.id==='e-south-court-sport'
        if(south){
          // SCUPI March 2026: two colours of basketball surfacing and
          // a low net. Allocation within the estimated parcel is schematic.
          basketball(at(s,-19,0),25,0x5883a7,0xd17b57)
          basketball(at(s,0,0),25,0x4f937b,0xc87955)
          racket(at(s,19,0),'tennis',true)
          block(s,19,0,12.79,.08)
        }else for(const x of [-19,0,19])basketball(at(s,x,0),27)
        surround(s,29.5,south?14.1:15,south?4.21:3.2)
        for(const d of sides)lamp(s,d*28.4,d*12,-d)
        break
      }
    }
  }
  return barriers
}

export function courts(m:Model,data:Campus):void { draw(data,m) }
/** Solid footprints only. The walking controller adds its own camera radius. */
export function courtBarriers(data:Campus):Polygon[] {return draw(data)}
