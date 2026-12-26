import type {Building,Point,Polygon,Ring,Vec} from '../core/types'
import {frame,type Model} from './api'
import {direction,ribbon,wall,type Face} from './wingFrame'
import type {Wing} from './wingRoof'

const pale=0xd5d6d3,white=0xe4e2d8,concrete=0xadaca4
const glass=0x374d59,grey=0x82878a,metal=0xb4bbb8
const beam=0x596060
export const backRoom={B:14.68,C:14.39,D:15.02}
const boxRoom={left:.83,right:7.62,back:-3.73,front:-.268,rise:2.62}
type Post={u:number,z:number,rise:number,kind:'mast'|'branch'|'column'|'tank',radius:number}
const posts:Record<Wing,Post[]>={
  D:[{u:12.39,z:-8.63,rise:13.92,kind:'mast',radius:.31},
     {u:12.58,z:-3.79,rise:3.43,kind:'branch',radius:.32}],
  C:[{u:.69,z:-10.72,rise:6.79,kind:'column',radius:.24},
     {u:12.53,z:-10.52,rise:6.21,kind:'column',radius:.24},
     {u:26.68,z:-9.66,rise:6.16,kind:'tank',radius:.58}],
  B:[]
}
// Positions only. The imagery does not establish the function of each unit.
const units:Record<Wing,Point[]>={
  D:[[7.86,-10.27],[9.36,-10.35],[11.4,-47.31],[12.79,-48.19]],
  C:[[7.23,-11.14],[8.67,-11.29],[9.32,-9.8]],
  B:[[10.16,-13.75],[10.47,-15.28],[11.87,-15.37],[11.19,-51.74],[12.61,-49.8]]
}
const position=(ring:Ring)=>frame(ring.at(-1)!,direction(ring.at(-1)!,ring[0]))
export function endRoom(ring:Ring){
  const {q}=frame(ring[10],direction(ring[10],ring[11]))
  const {left:a,right:b,back:c,front:d}=boxRoom
  const plan:Polygon=[[q(a,c),q(b,c),q(b,d),q(a,d)]]
  return plan
}

export function wingRoofBlocks(b:Building,k:Wing,add:(p:Polygon,a:number,b:number)=>void){
  const h=b.height,r=b.plan[0],{q}=position(r)
  const rect=(x:number,z:number,rad:number,y:number,base=h-.29)=>{
    add([[q(x-rad,z-rad),q(x+rad,z-rad),q(x+rad,z+rad),q(x-rad,z+rad)]],base,y)
  }
  if(k==='B')add(endRoom(r),h-.42,h+boxRoom.rise)
  for(const {u,z,rise,kind,radius} of posts[k]){
    const bottom=h-.42
    rect(u,z,radius,bottom+rise)
    const extra=(a:number,b:number,r:number)=>rect(u,z,r,bottom+b,bottom+a)
    extra(0,.61,kind==='tank'?.98:.74)
    if(kind==='mast'){
      extra(6.53,8.02,1.34)
      extra(9.28,11.66,1.14)
      extra(12.14,13.68,.82)
    }
    if(kind==='branch')extra(1.83,3.37,1.14)
  }
  for(const [x,z] of units[k])rect(x,z,.684,h+.67)
}

/** Small room above the two-slot blank wall. Both short front windows
 * are in the plane of the shore wall, not the street facade. */
function lakeRoom(m:Model,ring:Ring,h:number,detail:boolean){
  const {left:a,right:b,back:c,front:d,rise}=boxRoom
  const {box,panel}=wall(m,ring[10],ring[11])
  const y=h+rise
  box(a,b,h-.42,y-.236,c,d,pale,'plaster')
  box(a,b,y-.237,y-.104,c,d,0x5e5a54,'roof')
  const ledge=.134
  for(const x of [a,b-ledge])box(x,x+ledge,y-.13,y,c,d,white)
  for(const z of [c,d-ledge])box(a+ledge,b-ledge,y-.13,y,z,z+ledge,white)
  for(const x of [a+1.66,a+4.01]){
    panel(x-.095,x+1.283,h+.495,h+1.672,d+.01,grey)
    panel(x,x+1.17,h+.57,h+1.61,d+.037,glass,'darkGlass')
    if(detail){
      panel(x+.535,x+.609,h+.57,h+1.61,d+.057,metal)
      panel(x,x+1.17,h+1.32,h+1.374,d+.063,metal)
      box(x-.108,x+1.286,h+.508,h+.569,d-.025,d+.122,concrete)
    }
  }
  if(detail){
    box(a+.81,a+1.89,h-.4,h+1.774,c-.054,c+.032,0x677478,'metal')
    box(a+.84,a+1.85,h+.47,h+1.49,c-.069,c-.043,glass,'glass')
    box(b-.29,b-.14,h-.412,y-.29,d,d+.129,grey,'metal')
  }
}

function machines(s:Face,k:Wing,deck:number,detail:boolean){
  const {m,p,box}=s
  for(const [i,[x,z]] of units[k].entries()){
    const paint=i===3?0x73919f:i%2?0xb7c1c1:0xe1ded5
    const top=deck+(i%3===1?.97:.789)
    box(x-.65,x+.65,deck,deck+.119,z-.57,z+.56,0x484b4b)
    box(x-.59,x+.59,deck+.12,top,z-.526,z+.512,paint,'metal')
    if(!detail)continue
    box(x-.53,x+.49,deck+.223,top-.086,z+.512,z+.53,beam,'metal')
    for(let j=0;j<5;j++){
      const v=deck+.21+j*.09
      box(x-.532,x+.501,v,v+.027,z+.52,z+.556,metal,'metal')
    }
    m.cylinder(p(x,top+.016,z),.377,.033,0x565c5e,'metal',.357,10)
    m.cylinder(p(x,top+.045,z),.118,.031,grey,'metal',.118,8)
    for(let j=-1;j<=1;j++)box(x-.32,x+.32,top+.035,top+.054,z+j*.14-.012,z+j*.14+.012,metal,'metal')
  }
  if(!detail)return
  const [[u,z],[v,c]]=units[k]
  for(const d of [-.166,.135]){
    m.beam(p(u,deck+.22,z+d),p(v,deck+.22,c+d),.064,.088,0x868e8d)
    m.beam(p(u,deck+.094,z+d),p(u-2.36,deck+.094,z+d),.105,.091,metal)
  }
}

function upright(s:Face,item:Post,deck:number,detail:boolean){
  const {m,box,p,yaw}=s
  const {u:x,z,rise,kind}=item
  const y=deck+rise,wide=kind==='tank'
  const point=(u:number,t:number,d:number):Vec=>p(x+u,deck+t,z+d)
  const column=(a:number,b:number,r:number,r1:number,c:number)=>
    m.cylinder(point(0,(a+b)/2,0),r,b-a,c,'metal',r1,detail?9:6)
  const base=wide?.854:.598
  box(x-base,x+base,deck,deck+.223,z-base,z+base,0x646465)
  box(x-.291,x+.291,deck+.212,deck+.38,z-.291,z+.291,metal,'metal')
  column(.344,rise-.066,wide?.185:.119,.067,beam)
  if(wide||kind==='column'){
    const r=wide?.482:.155
    column(rise-(wide?2.42:2.16),rise,r,r,white)
    column(rise-.018,rise+.032,r+.019,r+.022,concrete)
    if(detail){
      column(rise+.03,rise+.056,.12,.11,beam)
      for(const sign of [-1,1]){
        const u=sign*base*.793
        m.beam(point(u,.16,.014),point(u*.23,wide?3.98:1.783,.061),.062,.055,grey)
        m.beam(point(.011,.16,u),point(.024,wide?3.98:1.783,u*.23),.062,.055,grey)
      }
    }
    return
  }
  const mast=kind==='mast'
  if(detail){
    for(const i of [-1,1])for(const j of [-1,1]){
      const a=point(i*.52,.205,j*.52)
      m.beam(a,point(.104*i,mast?4.92:1.79,.104*j),.061,.058,grey)
    }
    for(let t=.57;t<rise-.46;t+=1.73)column(t,t+.124,.158,.158,grey)
  }
  const array=(t:number,dist:number,h:number,n:number,angle:number)=>{
    for(let j=0;j<n;j++){
      const a=angle+(j-(n-1)*.5)*Math.min(1.72,3.88/n)
      const xx=Math.sin(a)*dist,zz=Math.cos(a)*dist
      m.beam(point(0,t,0),point(xx,t,zz),.078,.091,beam)
      m.box(point(xx,t+h*.17,zz),[.28,h,.18],white,yaw+a,'metal')
      if(detail){
        m.box(point(xx,t-h*.31,zz),[.297,.091,.207],grey,yaw+a,'metal')
        m.beam(point(0,t-.353,0),point(xx,t,zz),.041,.047,grey)
      }
    }
  }
  if(mast){
    array(7.22,1.24,1.014,detail?6:4,1.37)
    array(10.11,.972,1.84,3,3.46)
    array(12.72,.65,.875,3,2.62)
  }else array(2.526,1.07,1.028,detail?5:3,1.19)
  column(rise-.113,rise,.09,.056,grey)
}

/** Upper terraces. The end shelf crosses the opening below the top
 * beam. The two short blocks are inset from the glass court walls. */
function terraceEnds(s:Face,k:Wing,h:number,f:number,detail:boolean){
  const {m,q,box}=s
  const deck=h-.42
  const lip=(feet:Ring,base:number)=>{
    const path=feet.map(([x,z])=>q(x,z))
    m.prism([path],base,deck-base,0xc3c3bb,'plaster')
    m.prism([path],deck,.098,0x625d58,'roof')
    const {strip}=ribbon(m,path.concat([path[0]]))
    strip(deck+.093,h+.027,.008,.008,0xd2d3cb,'plaster')
    strip(h+.027,h+.027,.017,-.173,white)
    strip(h+.027,deck+.092,-.154,-.154,grey)
  }
  const room=backRoom[k],wallEnd=k==='B'?-16.82:k==='C'?-13.57:-12.85
  const near=wall(m,q(room,0),q(room,wallEnd))
  const window=(face:Face,x:number,w:number,door:boolean)=>{
    const a=door?f*4+.11:f*4+1.16,t=h-1.26
    face.panel(x-.084,x+w+.081,a-.05,t+.081,.073,grey)
    face.panel(x,x+w,a,t,.096,0x354550,'darkGlass')
    if(detail){
      for(const s of [.036,.475,.971])face.panel(x+s*w-.03,x+s*w+.034,a,t,.117,metal)
      face.panel(x,x+w,t-.58,t-.513,.119,grey)
      face.box(x-.062,x+w+.077,a-.089,a,.058,.24,concrete)
    }
  }
  window(near,k==='B'?10.24:1.12,1.78,false)
  window(near,k==='B'?14.28:4.39,k==='B'?2.09:1.16,true)
  if(k==='B'){
    lip([[25.74,-.11],[30.41,-.11],[26.57,-9.15],[22.04,-9.15]],h-1.22)
    const body=[[24.65,-2.65],[29.32,-2.65],[26.57,-9.15],[22.04,-9.15]] as Point[]
    m.prism([body.map(([u,z])=>q(u,z))],4*f,h-1.221-4*f,0xc8c7c1,'plaster')
    const side=wall(m,q(22.04,-9.15),q(24.65,-2.65))
    window(side,1.29,1.48,false)
    return
  }
  const d=k==='D'
  const a=d?25.23:24.57,b=d?29.79:29.08
  const front=d?-7.45:-7.99,back=d?-10.87:-11.55
  lip([[a,front],[b,front],[b,back],[a,back]],4*f)
  const side=wall(m,q(a,back),q(a,front))
  window(side,.78,1.64,true)
  lip(d?[[33.37,-.1],[38.47,-.1],[34.93,-7.4],[30.02,-7.4]]:
    [[32.07,-.09],[37.84,-.09],[33.92,-7.96],[29.18,-7.96]],h-1.237)
  const t=20.05,end=d?20.28:20.13,base=d?-10.28:-12.21
  box(room,end,t-.127,t,base,-7.36,d?0x955547:0xc9c1ac,'metal')
  for(const z of [base+.037,-7.401]){
    box(end-.116,end,4*f,t,z-.04,z+.044,grey,'metal')
    if(detail)box(room,end+.059,t-.187,t+.043,z-.059,z+.06,metal,'metal')
  }
  if(detail){
    for(let j=1;j<5;j++){
      const u=room+(end-room)*j/5
      box(u-.041,u+.041,t,t+.058,base,-7.36,grey,'metal')
    }
    for(const x of [room+1.17,room+2.35]){
      box(x-.47,x+.47,4*f+.037,4*f+1.05,-1.93,-1.05,metal,'metal')
      box(x-.414,x+.414,4*f+.187,4*f+.89,-1.98,-1.91,beam,'metal')
    }
  }
}

export function roofPlant(m:Model,ring:Ring,k:Wing,h:number,f:number,detail:boolean){
  const s=wall(m,ring.at(-1)!,ring[0])
  if(k==='B')lakeRoom(m,ring,h,detail)
  terraceEnds(s,k,h,f,detail)
  machines(s,k,h-.42,detail)
  for(const post of posts[k])upright(s,post,h-.42,detail)
}
