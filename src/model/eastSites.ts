import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// Only the centre has both a verifiable location and exterior references.
// The two nearby estimates e-east-services and e-east-annex remain generic.
export function isEastSite(b:Building) {
  return b.id==='w923747041' && b.kind==='lab'
}

const origin:Point=[357.72,-474.74], back:Point=[404.65,-512.49]
const yaw=Math.atan2(origin[1]-back[1],back[0]-origin[0])
const site=frame(origin,yaw)
const ash=0x69584f, fired=0x664d40, plinth=0x514846, basalt=0x3b3634
const seam=0x383e48, slate=0x526070, zinc=0x919590, iron=0x42454a
const smoked=0x253444, glass=0x415467, bronze=0x76533a, granite=0xb9b4a5
const eave=6.4, wing=3.78
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

// Extend a real wall line across a joined wing until it meets edge a-b.
function meet(a:Point,b:Point,c:Point,d:Point){
  const x=d[0]-c[0],z=d[1]-c[1]
  return mix(a,b,((c[0]-a[0])*z-(c[1]-a[1])*x)/((b[0]-a[0])*z-(b[1]-a[1])*x))
}

// Preserve the bends in the 14-corner OSM outline, including the short
// link between the halls. The starting vertex and winding may vary.
function outline(b:Building) {
  const r=b.plan[0]
  const dist=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  const i=r.reduce((best,p,j)=>dist(p,origin)<dist(r[best],origin)?j:best,0)
  const at=(j:number)=>r[(i+j+r.length)%r.length]
  const dir=dist(at(-1),back)<dist(at(1),back)?1:-1
  return r.map((_,j)=>at(dir*j))
}

function edge(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}

function wall(m:Model,a:Point,b:Point){
  const f=edge(a,b),{p,yaw}=f
  const panel=(x:number,X:number,y:number,Y:number,d:number,c:number,k:Surface='metal')=>
    m.quad(p(x,y,d),p(X,y,d),p(X,Y,d),p(x,Y,d),c,k)
  const side=(x:number,y:number,Y:number,a:number,b:number,c:number)=>
    m.quad(p(x,y,a),p(x,y,b),p(x,Y,b),p(x,Y,a),c,'metal')
  const box=(x:number,X:number,y:number,Y:number,d:number,D:number,c:number,k:Surface='metal')=>
    m.box(p((x+X)/2,(y+Y)/2,(d+D)/2),[X-x,Y-y,D-d],c,yaw,k)
  return {...f,panel,box,side}
}
type Wall=ReturnType<typeof wall>

// Split triangular gable panels into three nondegenerate quads.
function triangle(m:Model,a:Vec,b:Vec,c:Vec,tone:number,k:Surface){
  const mid=(p:Vec,q:Vec):Vec=>[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2]
  const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a)
  const o:Vec=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3]
  m.quad(a,ab,o,ca,tone,k)
  m.quad(b,bc,o,ab,tone,k)
  m.quad(c,ca,o,bc,tone,k)
}

function gable(m:Model,f:Wall,ridge:number,detail:boolean){
  const {p,panel,w}=f
  const rise=ridge-eave
  const height=(x:number)=>eave+rise*(1-Math.abs(2*x/w-1))
  triangle(m,p(0,eave,0),p(w,eave,0),p(w/2,ridge,0),fired,'brick')
  const n=w>20?8:6,step=w/(n+2)
  for(let j=0;j<n;j++){
    const x=step*(j+1.5),r=step*.28
    const a=x-r,b=x+r,ha=height(a)-.46,hb=height(b)-.46
    m.quad(p(a,3.67,.043),p(b,3.67,.043),p(b,hb,.043),p(a,ha,.043),j%3===1?glass:smoked,'darkGlass')
    if(!detail)continue
    panel(x-.046,x+.046,3.67,(ha+hb)/2,.086,iron)
    panel(a,b,5.77,5.87,.078,iron)
    for(const u of [a,b]){
      const h=height(u)-.45
      m.quad(p(u,3.64,.044),p(u,3.64,.22),p(u,h,.22),p(u,h,.044),basalt,'brick')
      panel(u-.09,u+.09,3.54,h+.03,.22,bronze,'wood')
    }
  }
  panel(0,w,3.48,3.65,.073,plinth,'stone')
  if(detail)f.box(0,w,3.46,3.53,0,.23,basalt)
}

// A roof follows the two actual end lines. The projecting verge has its own
// fascia rather than a flat texture. The roof cap includes the ridge height.
function hall(m:Model,ring:Ring,peak:number,detail:boolean){
  const [a,b,c,d]=ring,front=wall(m,a,b),rear=wall(m,c,d)
  const ridge=peak-.07
  m.prism([ring],wing,eave-wing,fired,'brick')
  gable(m,front,ridge,detail)
  gable(m,rear,ridge,detail)
  const end=(f:Wall,flip:boolean,t:number,h=0)=>{
    const x=t*f.w
    return f.p(flip?f.w-x:x,eave+(ridge-eave)*(1-Math.abs(2*t-1))+h,.55)
  }
  const near=(t:number,h=0)=>end(front,false,t,h)
  const far=(t:number,h=0)=>end(rear,true,t,h)
  for(const [l,r] of [[-.028,.5],[.5,1.028]]){
    m.quad(near(l),near(r),far(r),far(l),slate,'roof')
    for(const p of [near,far]){
      m.quad(p(l,-.2),p(r,-.2),p(r),p(l),zinc,'metal')
      if(detail)m.beam(p(l,-.22),p(r,-.22),.09,.071,seam,'metal')
    }
    if(detail){
      const count=Math.round(front.w*.6)
      for(let j=1;j<count;j++){
        const t=l+(r-l)*j/count
        m.beam(near(t,.008),far(t,.008),.034,.033,seam,'metal')
      }
    }
  }
  for(const t of [-.028,1.028]){
    m.quad(near(t),far(t),far(t,-.2),near(t,-.2),iron,'metal')
    if(detail)m.beam(near(t,-.18),far(t,-.18),.17,.17,seam,'metal')
  }
  m.beam(near(.5),far(.5),.29,.14,iron,'metal')
}

function bays(f:Wall,n:number,y:number,h:number,detail:boolean,wide=false,start=0,stop=f.w){
  const pitch=(stop-start)/n
  for(let i=0;i<n;i++){
    const x=start+pitch*(i+.5),r=pitch*(wide ? .39 : .235)
    f.panel(x-r,x+r,y,y+h,.038,i%3?smoked:glass,i%9===6?'lit':'darkGlass')
    if(!detail)continue
    f.panel(x-.041,x+.041,y,y+h,.07,iron)
    f.panel(x-r,x+r,y+h*.72,y+h*.72+.068,.072,iron)
    for(const u of [x-r,x+r]){
      const a=u<x ? .13 : .035,b=u<x ? .035 : .13
      f.panel(u-.067,u+.067,y-.04,y+h+.04,.13,bronze,'wood')
      // Return into the glazed recess without a hidden solid window frame.
      f.side(u,y,y+h,a,b,basalt)
    }
    f.panel(x-r-.07,x+r+.07,y-.098,y,.139,plinth,'stone')
  }
}

function entry(f:Wall,detail:boolean){
  // Courtyard approach, facing the lawn and the inscribed stone.
  const x=9.9
  f.panel(x-3.64,x+3.64,.03,3.82,.061,basalt,'metal')
  for(let j=-2;j<2;j++){
    const a=x+j*1.44
    f.panel(a+.055,a+1.385,.14,2.89,.097,glass,'glass')
    f.panel(a+.055,a+1.385,3.01,3.57,.097,smoked,'darkGlass')
    if(detail)f.panel(a-.048,a+.048,.14,3.61,.129,bronze,'wood')
  }
  f.box(x-4.1,x+4.1,3.78,4.02,-.04,2.15,iron)
  f.box(x-3.8,x+3.8,.012,.098,0,1.94,granite,'stone')
  if(!detail)return
  for(const s of [-1,1]){
    const t=x+3.34*s
    f.box(t-.22,t+.22,.1,3.78,.014,.28,bronze,'wood')
    f.box(t-.41,t+.41,3.732,3.77,.83,1.18,0xf2dfb5,'lit')
    const u=x+.18*s
    f.box(u-.03,u+.03,.92,1.67,.105,.21,zinc)
  }
}

const stoneFace=frame(site.q(65.1,25.7),yaw+Math.PI/2)
const base:Ring=[[-2.44,.61],[-2.08,.91],[1.75,.91],[2.06,.72],[2.31,.13],[1.53,-.85],[-.48,-.93],[-1.93,-.68]]
const lamps:Point[]=[[71.6,18.86],[59,36.88],[54.2,41.56]]
function stone(m:Model,detail:boolean){
  const {p}=stoneFace
  const bottom=base.map(([x,z])=>p(x,.014,z))
  const shoulder=[p(-2.09,1.23,.48),p(-1.67,1.61,.76),p(1.44,1.61,.76),p(1.79,1.28,.62),
    p(1.91,1.38,.08),p(1.37,1.52,-.57),p(-.37,1.78,-.83),p(-1.48,1.64,-.62)]
  const crown=[p(-1.28,1.68,.21),p(-.81,1.88,.42),p(.74,2.25,.39),p(1.25,1.91,.34),
    p(1.26,1.78,-.03),p(.84,2.15,-.39),p(.21,2.27,-.47),p(-.83,1.88,-.23)]
  const pebble=[0xbdb49b,0xd3cdb4,0xaea896,0xaaa99b,0xd4ceb3,0xb5b09b,0xc8c4b9,0xded7bc]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    m.quad(bottom[i],bottom[j],shoulder[j],shoulder[i],pebble[i],'stone')
    m.quad(shoulder[i],shoulder[j],crown[j],crown[i],pebble[7-i],'stone')
  }
  for(let i=0;i<3;i++)m.quad(crown[i],crown[i+1],crown[6-i],crown[7-i],pebble[7-i],'stone')
  if(detail)m.sign('喜马拉雅文化及宗教研究中心',p(-.105,1.09,.829),3.04,.236,yaw+Math.PI/2,0x693322,'serif',.094)
}

// The photo shows the repeated fins and soft turn of a dark screen.
// Keep the collision footprint and the model on the same curve.
function screenPanel(i:number){
  const t=i/22
  return site.q(59.83+t*(12+5*t),16.42-4.16*(1-t)**3)
}
function garden(m?:Model,detail=false){
  const out:Polygon[]=[[base.map(([x,z])=>stoneFace.q(x,z))]]
  for(let i=0;i<22;i++){
    const f=edge(screenPanel(i),screenPanel(i+1))
    const {q,p,w,yaw}=f
    if(!m){
      out.push([[q(0,-.095),q(w,-.095),q(w,.095),q(0,.095)]])
      out.push([[q(0,.095),q(.113,.095),q(.113,.54),q(0,.54)]])
      continue
    }
    if(!detail){
      m.quad(p(0,0,0),p(w,0,0),p(w,3.865,0),p(0,3.865,0),iron,'metal')
      m.quad(p(0,3.69,.54),p(w,3.69,.54),p(w,4.035,.54),p(0,4.035,.54),seam,'metal')
      m.quad(p(0,4.035,.54),p(w,4.035,.54),p(w,4.035,-.18),p(0,4.035,-.18),seam,'metal')
      m.quad(p(0,0,.54),p(.113,0,.54),p(.113,3.69,.54),p(0,3.69,.54),zinc,'metal')
      continue
    }
    m.box(p(w/2,1.87,0),[w,3.74,.19],i%4===2?smoked:0x37363a,yaw,i%4===2?'darkGlass':'metal')
    m.box(p(.0565,1.87,.3075),[.113,3.74,.465],iron,yaw,'metal')
    m.box(p(w/2,3.865,.191),[w+.032,.34,.746],seam,yaw,'metal')
    m.box(p(w/2,.147,.13),[w,.16,.185],plinth,yaw,'stone')
  }
  for(const [x,z] of lamps){
    const {q,p}=site
    out.push([[q(x-.1,z-.1),q(x+.1,z-.1),q(x+.1,z+.1),q(x-.1,z+.1)]])
    m?.box(p(x,.308,z),[.2,.616,.2],iron,yaw,'metal')
    if(detail)m?.box(p(x,.529,z),[.21,.115,.21],0xf3e4c8,yaw,'lit')
  }
  return out
}

export function eastSiteBarriers(blocks:Building[]):Polygon[]{
  return blocks.some(isEastSite)?garden():[]
}

export function eastSite(m:Model,b:Building,detail:boolean){
  if(!isEastSite(b))return
  const r=outline(b)
  m.prism(b.plan,0,.44,plinth,'stone')
  const rear=meet(r[0],r[13],r[2],r[3]),front=meet(r[5],r[6],r[9],r[8])
  const shoulder=meet(r[10],r[9],r[5],r[4])
  hall(m,[r[1],r[2],rear,r[0]],9.08,detail)
  hall(m,[r[5],front,r[9],shoulder],9.8,detail)
  const cap=(ring:Ring,top:number)=>{
    m.prism([ring],wing,top-wing,slate,'roof')
  }
  const a=mix(r[11],r[12],.53),c=mix(rear,r[13],.55)
  const d=mix(front,r[6],.33),e=mix(r[8],r[7],.33)
  cap([rear,r[3],r[4],shoulder,r[10],r[11],a,c],4.04)
  cap([front,d,e,r[8]],4.04)
  cap([a,r[12],r[13],c],4.33)
  cap([d,r[6],r[7],e],4.33)

  for(let i=0;i<r.length;i++){
    const f=wall(m,r[i],r[(i+1)%r.length])
    f.panel(0,f.w,.44,wing,0,ash,'brick')
    switch(i){
      case 0:case 4:
        bays(f,9,3.98,1.98,detail)
        bays(f,5,1.2,1.61,detail,false,3,f.w-3)
        break
      case 5:bays(f,11,.81,2.51,detail,true,24);break
      case 6:bays(f,4,.87,2.36,detail);break
      case 7:bays(f,10,.73,2.56,detail,true);break
      case 8:
        bays(f,7,4.21,1.79,detail)
        bays(f,2,.82,2.44,detail,true,0,5.8)
        bays(f,3,.82,2.44,detail,true,14.2)
        entry(f,detail)
        break
      case 9:bays(f,6,1.14,1.88,detail,false,0,23.15);break
      case 11:bays(f,12,.89,2.48,detail,true);break
      case 12:bays(f,3,.93,2.27,detail);break
      case 13:bays(f,11,1.09,2,detail,false,0,43);break
      default:if(i===2||i===3||i===10)bays(f,2,.96,2.19,detail)
    }
  }

  const paving=(ring:Ring)=>m.prism([ring.map(([x,z])=>site.q(x,z))],.002,.037,0xc5c0b4,'paving')
  const threshold=(z:number)=>meet(site.local(r[8]),site.local(r[9]),[0,z],[1,z])
  paving([[86.95,19.65],[67.83,19.65],[67.83,37.82],threshold(37.82),
    threshold(40.48),[70.49,40.48],[70.49,22.31],[86.95,22.31]])
  paving([site.local(r[1]),[.19,61.28],[21.88,61.28],[21.88,28.85],site.local(r[3]),site.local(r[2])])
  garden(m,detail)
  stone(m,detail)
}
