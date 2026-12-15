import type { Building, Point, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// Four public exterior silhouettes. The school plan and online map
// give a group name and only limited detail for individual wings. No building labels are applied here.
const annex='w1054316582',north='w599534384',west='w599534385',court='w599534387'
const warm=0xe4dfd3,ivory=0xf3f0e8,pale=0xe2e5e4,sand=0xc7bdad,flint=0x7c8589
const sill=0xd0d3d1,metal=0xa8b5bc,slate=0x45525c,coal=0x34424b,blue=0x7491a9
const glass=[0x557389,0x47677e,0x607e95,0x526d82,0x496079]
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

export function isNorthwestLab(b:Building):boolean {
  return b.kind==='lab'&&(b.id===annex||b.id===north||b.id===west||b.id===court)
}

// Use the most northerly corner as the last vertex on all four plans.
function ordered(b:Building):Ring{
  const a=b.plan[0],n=a.length
  const j=a.reduce((i,p,k)=>p[1]<a[i][1]?k:i,0)
  const dir=a[(j+1)%n][0]<a[(j-1+n)%n][0]?1:-1
  return a.map((_,i)=>a[(j+(i+1)*dir+n)%n])
}

function wall(m:Model,a:Point,b:Point,detail:boolean){
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  const {p,q}=frame(a,yaw)
  const quad=(a:Vec,b:Vec,c:Vec,d:Vec,tone:number,k:Surface='stone')=>
    m.quad(p(...a),p(...b),p(...c),p(...d),tone,k)
  const panel=(l:number,r:number,y:number,h:number,v:number,tone:number,k:Surface='metal')=>
    quad([l,y,v],[r,y,v],[r,h,v],[l,h,v],tone,k)
  const box=(l:number,r:number,y:number,h:number,v:number,d:number,tone:number,k:Surface='stone')=>
    m.box(p((l+r)/2,(h+y)/2,(v+d)/2),[r-l,h-y,d-v],tone,yaw,k)
  return {w,p,q,detail,panel,box,quad}
}
type Wall=ReturnType<typeof wall>

// Separate prisms preserve the exact jogs of the eight-sided block,
// the angled sides of the annex and the differing roof levels.
function volume(m:Model,r:Ring,h:number,paint:number,deck:number,detail:boolean,trim=sill){
  m.prism([r],0,.41,flint)
  m.prism([r],.41,h-.87,paint,'plaster')
  m.prism([r],h-.46,.07,deck,'roof')
  for(const [i,a] of r.entries()){
    const f=wall(m,a,r[(i+1)%r.length],detail)
    // Keep the exterior on the ground outline even on a shared roof edge.
    f.box(.001,f.w-.001,h-.39,h-.07,-.173,0,paint,'plaster')
    f.box(.001,f.w-.001,h-.07,h,-.205,.031,trim,'metal')
    if(detail)f.panel(.01,f.w-.01,h-.39,h-.31,.014,flint)
  }
}

function pane(f:Wall,x:number,w:number,y:number,h:number,n:number,seed:number){
  const {panel,quad,detail}=f
  const l=x-w/2,r=x+w/2,v=.033,d=.124
  panel(l,r,y,h,v,glass[seed%glass.length],seed%17===0?'lit':'glass')
  if(!detail)return
  // Connect the exposed trim to the masonry and return to the glass.
  quad([l-.031,y,0],[l-.031,y,d],[l-.031,h,d],[l-.031,h,0],sill)
  quad([r+.031,y,d],[r+.031,y,0],[r+.031,h,0],[r+.031,h,d],sill)
  quad([l-.04,h+.067,d],[r+.04,h+.067,d],[r+.04,h+.067,0],[l-.04,h+.067,0],pale)
  quad([l-.04,y-.087,0],[r+.04,y-.087,0],[r+.04,y-.087,d+.008],[l-.04,y-.087,d+.008],flint)
  quad([l,y,d],[l,y,v],[l,h,v],[l,h,d],metal)
  quad([r,y,v],[r,y,d],[r,h,d],[r,h,v],metal)
  quad([l,y,d],[r,y,d],[r,y,v],[l,y,v],ivory)
  quad([l,h,v],[r,h,v],[r,h,d],[l,h,d],flint)
  panel(l-.04,r+.04,y-.087,y,d+.008,sill)
  panel(l-.04,r+.04,h,h+.067,d,metal)
  for(let i=0;i<=n;i++){
    const u=l+i*w/n
    panel(u-.031,u+.031,y,h,i===0||i===n?d:v+.017,i===0||i===n?flint:metal)
  }
  panel(l,r,h-.505,h-.452,v+.011,metal)
}

function entry(f:Wall,x:number,w:number,depth:number,tone:number){
  const {panel,box,detail}=f
  const a=x-w/2,b=x+w/2
  panel(a,b,.008,2.91,.048,coal,'darkGlass')
  for(const u of [a,b])box(u-.109,u+.109,0,3.1,-.01,.19,tone)
  box(a-.21,b+.21,2.99,3.15,-.01,depth,tone)
  if(!detail)return
  box(a-.225,b+.225,3.15,3.201,-.01,depth+.02,metal,'metal')
  box(x-.52,x+.52,2.95,2.99,.26,.43,0xe3d9bc,'lit')
  panel(a,b,.05,.25,.079,flint)
  panel(a,b,2.32,2.39,.079,sill)
  panel(a,b,2.9,2.992,.098,slate)
  panel(x-.038,x+.038,.1,2.9,.09,sill)
  for(const s of [-1,1]){
    const u=x+s*w*.307
    panel(u-.035,u+.035,.1,2.9,.087,metal)
    const g=x+s*.124
    box(g-.022,g+.022,.88,1.49,.053,.155,metal,'metal')
  }
}

// Blue-gray ceramic spandrels alternate with glass in the full-height
// bays on the south face. The corner strips return onto the short sides.
function strip(f:Wall,x:number,w:number,high:number){
  const {panel,detail}=f,l=x-w/2,r=x+w/2
  panel(l,r,.43,high,.045,blue)
  for(const y of [1.04,4.78])panel(l,r,y,y+2.22,.072,0x7393ad,'glass')
  if(!detail)return
  for(const u of [l,r])f.box(u-.054,u+.054,.415,high,0,.143,sill)
  for(const y of [1.04,2.78,3.26,4.78,6.52,7])
    panel(l,r,y-.035,y+.035,.091,metal)
  panel(l,r,3.87,3.96,.094,slate)
}

function frontAndHall(m:Model,r:Ring,h:number,d:boolean){
  const [a,b,c,e]=r
  const l=mix(b,a,.302),z=mix(c,e,.302)
  const hall=8.2
  volume(m,[l,b,c,z],h,pale,0xbbb7ac,d,blue)
  volume(m,[a,l,z,e],hall,warm,0xbcb8ab,d,blue)
  const f=wall(m,b,c,d),x=f.w/2
  entry(f,x,2.65,.84,slate)
  pane(f,x,3.3,8.6,10.96,3,9)
  for(const side of [-1,1]){
    for(const u of [5.17,8.19,11.21])strip(f,x+side*u,1.71,7.34)
    for(let k=0;k<4;k++)pane(f,x+side*(4.39+2.33*k),1.64,8.6,10.96,2,k+4)
  }
  if(d){
    f.box(.12,f.w-.12,7.73,7.85,-.014,.122,ivory)
    f.panel(x-1.8,x+1.8,3.75,7.48,.02,0xd6d8d5,'plaster')
  }
  for(const [i,t] of [wall(m,l,b,d),wall(m,c,z,d)].entries()){
    const at=(x:number)=>i===0?t.w-x:x
    for(const k of [1.48,9.88]){
      const x=at(k)
      t.panel(x-1.01,x+1.01,.42,h-.47,.046,blue)
      if(d)for(const j of [-.86,0,.86])t.box(x+j-.042,x+j+.042,.42,h-.47,.046,.118,metal,'metal')
    }
    if(d)for(const k of [3.3,7.82])t.box(at(k)-.084,at(k)+.084,.41,h-.45,-.008,.114,sill)
  }
  // The high front ends in a plain wall above the lower roof.
  const back=wall(m,z,l,d)
  if(d)back.panel(.19,back.w-.19,hall+.15,hall+.24,.016,metal)
  for(const t of [wall(m,a,l,d),wall(m,z,e,d),wall(m,e,a,d)]){
    const pitch=t.w/4
    for(let k=0;k<4;k++){
      const u=pitch*(k+.5)
      pane(t,u,3.46,5.0,6.24,3,k+7)
      if(k%2===0)pane(t,u,2.15,1.3,3.16,2,k+3)
    }
    t.panel(.09,t.w-.09,hall-.74,hall-.47,.035,blue)
    if(d)for(const k of [1,2,3])t.box(pitch*k-.074,pitch*k+.074,.42,hall-.76,0,.086,sill)
  }
  if(d)for(const p of [.16,.33,.50,.67,.84]){
    const s=mix(l,z,p),t=mix(a,e,p)
    const f=wall(m,s,t,d)
    f.box(.3,f.w-.29,hall-.389,hall-.358,-.039,.039,0x9b9b95,'metal')
  }
}

function stepped(m:Model,r:Ring,h:number,d:boolean){
  const [a,b,c,e,g,j,k,t]=r
  const cut=mix(k,t,.24)
  volume(m,[a,b,g,cut,t],h,0xd0c6b7,0xaba495,d)
  volume(m,[b,c,e,g],8.4,warm,0xb7afa0,d)
  volume(m,[g,j,k,cut],7.76,pale,0xbcb4a8,d)
  const f=wall(m,j,k,d),pitch=f.w/15
  for(let i=0;i<15;i++){
    const x=pitch*(i+.5)
    if(i===7)entry(f,x,2.42,.89,flint)
    else pane(f,x,1.19,1.06,2.87,1,i+5)
    pane(f,x,1.17,4.58,6.47,1,i+22)
  }
  f.panel(.05,f.w-.05,3.64,3.78,.041,sill)
  for(const z of [wall(m,g,j,d),wall(m,k,cut,d)]){
    for(const y of [1.06,4.58])for(const u of [.28,.72])pane(z,u*z.w,1.24,y,y+1.86,1,8)
  }
  // The blue east return and the narrow white south strip read as
  // separate masses in both versions of the university drawing.
  const u=wall(m,cut,t,d),x=u.w*.62
  u.box(x-4.58,x+4.58,.418,h-.438,0,.236,blue,'metal')
  if(d){
    for(let i=-3;i<=3;i++)u.panel(x+i*1.39-.034,x+i*1.39+.034,.43,h-.47,.249,0x91aaba)
    for(const y of [h/3,2*h/3])u.panel(x-4.58,x+4.58,y,y+.09,.262,0x667e94)
    for(const a of [x-4.63,x+4.63])u.box(a-.075,a+.075,.41,h-.445,0,.28,metal,'metal')
  }
  for(const j of [0,1,2])pane(u,3.23,1.15,j*h/3+1.32,j*h/3+3.12,1,4)
  const back=wall(m,t,a,d)
  for(let i=0;i<6;i++){
    const p=(i+.5)*back.w/6
    for(const j of [0,1,2])pane(back,p,2.19,j*h/3+1.54,j*h/3+3.2,2,4+i)
  }
  for(const z of [wall(m,b,c,d),wall(m,c,e,d),wall(m,e,g,d)])
    for(let i=0;i<3;i++)for(const y of [1.1,4.92])pane(z,(i+.5)*z.w/3,2.22,y,y+1.95,2,i+8)
}

function wings(m:Model,r:Ring,h:number,d:boolean,isWest:boolean){
  volume(m,r,h,isWest?ivory:warm,isWest?0x909e9f:0x969f9c,d)
  const face=isWest?2:3
  for(let i=0;i<4;i++){
    const f=wall(m,r[i],r[(i+1)%4],d)
    const long=isWest?i%2===0:i%2===1
    const n=long?(isWest?11:7):3
    if(!isWest&&i===2){
      // A plain buff end wall with only a few narrow lights.
      for(const x of [.19,.81])pane(f,x*f.w,1.34,4.82,6.37,1,9)
      continue
    }
    for(let j=0;j<n;j++){
      const x=(j+.5)*f.w/n,width=isWest?2.11:2.89
      if(i===face&&j===Math.floor(n/2))entry(f,x,isWest?2.92:3.23,isWest?1.07:1.18,flint)
      else pane(f,x,width,1.19,3.01,isWest?2:3,i*17+j+2)
      pane(f,x,width,h-3.22,h-1.46,isWest?2:3,i*11+j+4)
    }
    if(d){
      f.panel(.05,f.w-.05,h/2-.065,h/2+.052,.046,sill)
      if(long)for(let j=1;j<n;j+=2){
        const x=j*f.w/n
        f.box(x-.075,x+.075,.41,h-.46,-.01,.088,isWest?sill:sand)
      }
    }
  }
  if(isWest){
    const f=wall(m,r[2],r[3],d),x=f.w*.62
    const block:Ring=[f.q(x-3.22,-8.87),f.q(x-3.22,-3.8),f.q(x+3.22,-3.8),f.q(x+3.22,-8.87)]
    m.prism([block],h-.39,2.43,pale,'plaster')
    f.box(x-3.29,x+3.29,h+2.04,h+2.16,-8.93,-3.74,0xbec2be,'roof')
  }
}

// Both levels of detail have the same outline and door positions. The
// shallow overhangs are above head height. Keep all four Ground polygons.
export function northwestLab(m:Model,b:Building,detail:boolean){
  if(!isNorthwestLab(b))return
  const r=ordered(b)
  if(b.id===annex)frontAndHall(m,r,b.height,detail)
  else if(b.id===north)stepped(m,r,b.height,detail)
  else wings(m,r,b.height,detail,b.id===west)
}
