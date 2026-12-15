import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// The campus drawing shows one long mass and a taller, clipped end.
// Retain both mapped footprints and the street between them. No lettering.
const west='w599652564',east='w599652565'
const pale=0xe6e6e0,ivory=0xf2f0e9,stone=0xbdbeb9,skirt=0x737879
const zinc=0x858e93,edge=0xb0bbc0,steel=0x515e68,shadow=0x343e43
const panes=[0x56778f,0x59778a,0x45627b,0x638198,0x506c7e]
const pierOffset=2.46,pierHalf=.17,pierDepth=1.32

export function isHydraulics(b:Building):boolean {
  return b.kind==='lab'&&(b.id===west||b.id===east)
}

function line(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
function layout(b:Building){
  const r=b.plan[0]
  // The northernmost point is the west end of each back wall.
  const i=r.reduce((j,p,i)=>p[1]<r[j][1]?i:j,0)
  const dir=r[(i+1)%4][0]<r[i][0]?1:-1
  const [nw,sw,se,ne]=r.map((_,j)=>r[(i+j*dir+4)%4])
  const end=b.id===east
  const mix=(a:Point,b:Point,t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
  const ring:Ring=end?[nw,sw,se,mix(se,ne,.625),mix(ne,nw,.27)]:[nw,sw,se,ne]
  const sides=ring.map((a,j)=>line(a,ring[(j+1)%ring.length]))
  const front=sides[1],door=front.w*(end?.78:.5)
  return {ring,sides,front,door,end}
}
type Site=ReturnType<typeof layout>

// Ground skips the original EAST rectangle only. The two other polygons
// are the side piers of the lower wing's canopy.
export function hydraulicsBarriers(blocks:Building[]):Polygon[] {
  const out:Polygon[]=[]
  for(const b of blocks)if(isHydraulics(b)){
    const {end,ring,front:{q},door}=layout(b)
    if(end)out.push([ring])
    else for(const x of [door-pierOffset,door+pierOffset])
      out.push([[q(x-pierHalf,0),q(x-pierHalf,pierDepth),q(x+pierHalf,pierDepth),q(x+pierHalf,0)]])
  }
  return out
}

// Offset both edges equally, including the oblique corner of the parapet.
function inset(ring:Ring,d:number):Ring {
  return ring.map(([x,z],i)=>{
    const [a,b]=ring[(i+ring.length-1)%ring.length],[c,e]=ring[(i+1)%ring.length]
    const l=Math.hypot(x-a,z-b),r=Math.hypot(c-x,e-z)
    const u=(z-b)/l,v=(a-x)/l,U=(e-z)/r,V=(x-c)/r
    const s=d/(1+u*U+v*V)
    return [x+(u+U)*s,z+(v+V)*s]
  })
}

function face(m:Model,f:ReturnType<typeof line>,detail:boolean){
  const {p,yaw}=f
  const quad=(a:Vec,b:Vec,c:Vec,d:Vec,tone:number,k:Surface='stone')=>
    m.quad(p(...a),p(...b),p(...c),p(...d),tone,k)
  const panel=(l:number,r:number,y:number,h:number,v:number,tone:number,k:Surface='metal')=>
    quad([l,y,v],[r,y,v],[r,h,v],[l,h,v],tone,k)
  const box=(l:number,r:number,y:number,h:number,v:number,V:number,tone:number,k:Surface='stone')=>
    m.box(p((l+r)/2,(y+h)/2,(v+V)/2),[r-l,h-y,V-v],tone,yaw,k)
  return {...f,detail,quad,panel,box}
}
type Face=ReturnType<typeof face>

type Opening={x:number,width:number,sill:number,head:number,lights:number,seed:number,stool?:boolean}

// Deep reveals are cut out of the near mesh. Only the distant mesh uses
// a pane laid directly on the wall. Frames sit back from the outside edge.
function opening(f:Face,o:Opening){
  const {x,width,sill:y,head:h,lights,seed}=o
  const {detail,panel,quad,box}=f
  const gate=y===0,l=x-width/2,r=x+width/2
  const v=detail?(gate?-.245:-.145):.034
  const glass=gate?0x394f60:panes[seed%panes.length]
  panel(l,r,y,h,v,glass,gate?'darkGlass':seed%17===0?'lit':'glass')
  if(o.stool)box(l-.075,r+.075,y-.23,y-.016,0,.173,0xdac4aa)
  if(!detail)return
  quad([l,y,0],[l,y,v],[l,h,v],[l,h,0],stone)
  quad([r,y,v],[r,y,0],[r,h,0],[r,h,v],stone)
  quad([l,h,v],[r,h,v],[r,h,0],[l,h,0],skirt)
  quad([l,y,0],[r,y,0],[r,y,v],[l,y,v],edge)
  const cross=h-(gate?.65:.48),d=v+.032
  panel(l,r,cross-.035,cross+.035,d,steel)
  panel(l,r,h-.065,h,d,zinc)
  panel(l,r,y,y+(gate?.2:.064),d,zinc)
  for(let i=0;i<=lights;i++){
    const u=l+i*width/lights
    panel(Math.max(l,u-.037),Math.min(r,u+.037),y,h,d+.008,i>0&&i<lights?edge:steel)
  }
  if(gate){
    for(const u of [x-.114,x+.114]){
      box(u-.02,u+.02,.91,1.47,d+.062,d+.103,edge,'metal')
      for(const a of [.992,1.375])box(u-.016,u+.016,a,a+.035,v,d+.062,zinc,'metal')
    }
    panel(l,r,cross+.046,h-.09,v+.014,0x556b75,'glass')
    box(l-.095,r+.095,h,h+.125,-.01,.108,stone)
  }else{
    // Shallow, outward-sloping sill. Keep the retaining lip below the glass.
    const out=o.stool?.193:.094
    quad([l,y,0],[l,y-.026,out],[r,y-.026,out],[r,y,0],ivory)
    panel(l,r,y-.098,y-.026,out,stone)
  }
}

function row(f:Face,low:number,high:number,paint:number,holes:Opening[]){
  const fill=(l:number,r:number,y:number,h:number)=>{
    if(h<=y||r<=l)return
    if(y<.45)f.panel(l,r,y,Math.min(h,.45),0,skirt,'stone')
    if(h>.45)f.panel(l,r,Math.max(y,.45),h,0,paint,'plaster')
  }
  if(!f.detail){
    fill(0,f.w,low,high)
    for(const o of holes)opening(f,o)
    return
  }
  let cursor=0
  for(const o of holes){
    const l=o.x-o.width/2,r=o.x+o.width/2
    fill(cursor,l,low,high)
    fill(l,r,low,o.sill)
    fill(l,r,o.head,high)
    opening(f,o)
    cursor=r
  }
  fill(cursor,f.w,low,high)
}

function canopy(f:Face,x:number,end:boolean){
  const {box,detail}=f
  const w=end?1.95:2.84,d=end?.9:1.83,y=end?3.18:3.54
  if(!end)for(const u of [x-pierOffset,x+pierOffset]){
    box(u-pierHalf,u+pierHalf,detail?.45:0,y,0,pierDepth,pale,'plaster')
    if(detail)box(u-pierHalf-.01,u+pierHalf+.01,0,.45,0,pierDepth+.01,skirt)
  }
  box(x-w,x+w,y,y+.165,0,d,ivory)
  box(x-w-.02,x+w+.02,y+.165,y+.23,0,d+.035,zinc,'metal')
  if(detail){
    box(x-w+.085,x+w-.085,y+.23,y+.25,.03,d-.09,skirt,'metal')
    for(const side of [-1,1]){
      const u=x+side*(end?.99:1.58)
      box(u-.25,u+.25,y-.044,y,.43*d,.53*d,0xe9e2cc,'lit')
    }
  }
}

// Lower, longer wall. At the ends the number of bays is reduced and
// the bottom windows start higher to leave a substantial solid plinth.
function longWall(f:Face,i:number,top:number,door:number){
  const {w,box,detail,panel}=f
  const across=i%2===0,n=across?4:9,pitch=w/n
  for(let j=0;j<2;j++){
    const holes:Opening[]=[]
    for(let k=0;k<n;k++){
      const gate=i===1&&k===4&&j===0
      const x=gate?door:(k+.5)*pitch
      holes.push({x,width:gate?4.05:across?2.94:j?4.41:3.78,
        sill:gate?0:j?5.65:across?2.06:1.28,head:gate?3.21:j?7.79:3.69,
        lights:gate?4:across?3:4,seed:1+i*43+j*13+k*5+k%3})
    }
    row(f,j?4.61:0,j?top:4.61,pale,holes)
  }
  panel(.02,w-.02,4.43,4.57,.046,zinc)
  if(detail){
    box(.02,w-.02,4.58,4.71,-.015,.108,ivory)
    for(let k=1;k<n;k++){
      const u=k*pitch
      box(u-.117,u+.117,.45,top-.12,-.012,.082,stone)
      panel(u-.085,u+.085,.46,top-.14,.088,pale,'plaster')
    }
  }
  if(i===1)canopy(f,door,false)
}

function endWall(f:Face,i:number,top:number,door:number){
  const {w,detail,box,panel}=f
  for(let j=0;j<3;j++){
    const holes:Opening[]=[]
    const base=j*4.02
    function window(x:number,width:number,lights=2){
      holes.push({x,width,sill:base+.93,head:base+3.04,lights,stool:i===2,seed:1+i*19+j*11+holes.length})
    }
    function gate(x:number,width:number,lights:number){
      holes.push({x,width,sill:0,head:2.95,lights,seed:0})
    }
    if(i===1){
      for(const t of [.082,.236,.385,.57])window(t*w,2.02)
      if(!j)gate(door,2.92,4)
      else window(door,2.15)
      window(.927*w,1.55)
    }else if(i===2){
      // The east wall has a plain central panel above the small door.
      if(!j)gate(.5*w,1.89,2)
      else for(const t of [.105,.895])window(t*w,1.59)
    }else{
      const n=i===0?5:i===3?2:4
      for(let k=0;k<n;k++)window((k+.5)*w/n,i===3?1.83:2.12)
    }
    row(f,base,j===2?top:base+4.02,ivory,holes)
    if(detail&&j&&i!==2){
      panel(0,w,base-.08,base+.018,.027,stone)
      box(.02,w-.02,base+.02,base+.087,-.008,.064,pale)
    }
  }
  if(i===1){
    for(const t of [.31,.681]){
      const a=t*w
      box(a-.125,a+.125,.42,top,-.01,.15,skirt,'metal')
      if(detail)panel(a-.076,a+.076,.445,top-.035,.158,zinc)
    }
    canopy(f,door,true)
  }
}

function roof(m:Model,site:Site,h:number,detail:boolean){
  const {ring,front,end}=site
  const deck=h-.56
  m.prism([ring],deck-.11,.11,0xb2aea4,'roof')
  m.prism([ring,inset(ring,.185)],deck,.485,end?ivory:pale,'plaster')
  m.prism([inset(ring,-.038),inset(ring,.224)],h-.075,.075,0xc8cccc,'metal')
  if(detail){
    // Narrow seams on the roof stay inside the parapet and clear the bevel.
    const {p,w}=front
    for(let u=4.4;u<w-1;u+=4.4){
      const back=end?(u>15?16:19.9):21.44
      m.quad(p(u,deck+.018,-.4),p(u+.054,deck+.018,-.4),
        p(u+.054,deck+.018,-back),p(u,deck+.018,-back),0x94948f,'metal')
    }
  }
  if(!end)return
  // Small, south-offset rooftop enclosure with a recessed top.
  const {q,w}=front,x=.736*w
  const cap:Ring=[q(x-2.45,-5.35),q(x-2.45,-.69),q(x+2.45,-.69),q(x+2.45,-5.35)]
  m.prism([cap],deck,3.08,pale,'plaster')
  m.prism([cap],deck+3.08,.075,0xa6a397,'roof')
  m.prism([cap,inset(cap,.18)],deck+3.155,.305,pale,'plaster')
  m.prism([inset(cap,-.038),inset(cap,.211)],deck+3.46,.1,ivory)
  if(detail){
    const f=face(m,line(cap[3],cap[0]),detail)
    f.panel(1.36,3.54,deck+1.91,deck+2.58,.024,shadow)
    for(let i=0;i<5;i++){
      const y=deck+1.94+.13*i
      f.box(1.34,3.56,y,y+.045,.025,.106,zinc,'metal')
    }
  }
}

export function hydraulics(m:Model,b:Building,detail:boolean){
  if(!isHydraulics(b))return
  const site=layout(b),top=b.height-.67
  for(const [i,s] of site.sides.entries()){
    const f=face(m,s,detail)
    if(site.end)endWall(f,i,top,site.door)
    else longWall(f,i,top,site.door)
  }
  roof(m,site,b.height,detail)
}
