import type {Polygon} from '../core/types'
import {frame,type Model} from './api'
import {lanePoint,lawnGrade,westLane,westLaneYaw} from './westLanePlan'

const {furnishings,panels}=westLane
function fixture(data:number[],width:number,depth:number,setback=0){
  const [u,s,top,turn]=data
  const center=lanePoint(u-setback,s),yaw=westLaneYaw+turn
  const {p,q}=frame(center,yaw)
  const base=lawnGrade(center)
  const rect=(x:number,w:number,d:number):Polygon=>[[
    q(x-w,-d),q(x+w,-d),q(x+w,d),q(x-w,d)
  ]]
  const shape=rect(0,width/2,depth/2)
  return {p,q,center,base,top,yaw,shape,rect}
}
const board=fixture(furnishings.board,.181,.159)
const marker=fixture(furnishings.redPost,.289,.19)
const bin=fixture(furnishings.bin,.395,.37,westLane.binSetback)
export const gardenFixtures={board,marker,bin}
export const panelBoxes=panels.map(([x,y,w,h])=>({
  shape:board.rect(x,w/2,.063),low:y-h/2,high:y+h/2
}))

const trim=0xe3e4db,edge=0x989fa0,green=0xbbc973,blue=0x86b2c6
// One continuous rounded casing per panel. The lettering cannot be
// recovered from the photograph. Use the two dominant colours only.
function panel(m:Model,detail:boolean,[u,y,w,h]:number[],color:number){
  const {p,yaw}=board
  const point=(x:number,v:number,z:number)=>p(u+x,y+v,z)
  if(!detail){
    m.box(point(0,0,0),[w,h,.113],trim,yaw,'metal')
    m.box(point(0,0,.057),[w-.085,h-.085,.009],color,yaw,'plaster')
    return
  }
  const a=w*.5,b=h*.5,r=.064
  // Perimeter from the upper right, counterclockwise in the front plane.
  const rim=(i:number,d:number,z:number)=>{
    i%=20
    const t=(Math.floor(i/5)+(i%5)/4)*Math.PI*.5
    const x=(i<5||i>=15?1:-1)*(a-r)
    const v=(i<10?1:-1)*(b-r)
    return point(x+(r-d)*Math.cos(t),v+(r-d)*Math.sin(t),z)
  }
  const strip=(d:number,z:number,e:number,t:number,c:number)=>{
    for(let i=0;i<20;i++)m.quad(rim(i,d,z),rim(i+1,d,z),rim(i+1,e,t),rim(i,e,t),c,'metal')
  }
  strip(.012,-.061,0,-.049,edge)
  strip(0,-.049,0,.044,0xbac1bf)
  strip(0,.044,.015,.061,trim)
  strip(.015,.061,.043,.061,0xf4f4ec)
  strip(.043,.061,.05,.052,edge)
  // Fill the coloured insert and the back in horizontal bands ending at
  // the same perimeter vertices as the bevel, including all four corners.
  const fill=(rear:boolean)=>{
    const d=rear?.012:.05,z=rear?-.061:.052
    const rows=[[14,15],[13,16],[12,17],[11,18],[10,19],[9,0],[8,1],[7,2],[6,3],[5,4]]
    for(let j=1;j<rows.length;j++){
      const [l,r]=rows[j-1],[k,s]=rows[j]
      const a=rim(l,d,z),b=rim(r,d,z),c=rim(s,d,z),f=rim(k,d,z)
      if(rear)m.quad(b,a,f,c,0xb6bbbb,'metal')
      else m.quad(a,b,c,f,color,'plaster')
    }
  }
  fill(false)
  fill(true)
}

function notices(m:Model,detail:boolean){
  const {p,base,top,yaw}=board
  m.box(p(0,(top+base)/2-.015,0),[.159,top-base-.022,.139],0xad6833,yaw,'metal')
  m.box(p(0,top-.015,0),[.181,.03,.159],0x614638,yaw,'metal')
  if(detail){
    m.box(p(0,base+.056,0),[.176,.117,.154],0x775239,yaw,'metal')
    for(const x of [-.066,.066])m.box(p(x,(base+top)/2,.07),[.011,top-base-.13,.006],0xc58849,yaw,'metal')
  }
  for(const row of panels){
    const [x,y]=row,side=Math.sign(x)
    panel(m,detail,row,x<0?blue:green)
    for(const dy of [-.239,.239]){
      m.box(p(side*.106,y+dy,0),[.126,.043,.062],0x694d39,yaw,'metal')
      if(detail)m.box(p(side*.058,y+dy,.073),[.025,.024,.012],edge,yaw,'metal')
    }
  }
}

function redPost(m:Model,detail:boolean){
  const {p,base,top,yaw}=marker
  const crimson=0xab3430,burgundy=0x7a2928
  const tube=(y:number,h:number,a:number,b:number,c:number)=>
    m.cylinder(p(0,y+h*.5,0),a,h,c,'metal',b,detail?12:6)
  tube(base-.006,top-base-.073,.068,.06,crimson)
  tube(top-.082,.055,.081,.038,0xc44a40)
  tube(top-.03,.03,.026,.026,burgundy)
  m.box(p(0,top-.184,0),[.266,.09,.092],crimson,yaw,'metal')
  if(!detail)return
  tube(base-.01,.05,.094,.094,burgundy)
  tube(base+.049,.028,.079,.079,0xcc4c3a)
  tube(top-.116,.036,.083,.083,burgundy)
  for(const s of [-1,1])m.box(p(s*.128,top-.184,0),[.033,.107,.107],burgundy,yaw,'metal')
}

function litterBin(m:Model,detail:boolean){
  const {p,base,top,yaw}=bin
  const steel=0x989f9b,charcoal=0x41484b
  m.box(p(0,base+.037,0),[.31,.082,.305],charcoal,yaw,'metal')
  m.box(p(0,(base+top-.046)/2,0),[.35,top-base-.177,.337],steel,yaw,'metal')
  m.box(p(0,top-.115,0),[.353,.012,.336],0x272e30,yaw,'metal')
  m.box(p(0,top-.018,0),[.395,.036,.37],charcoal,yaw,'metal')
  for(const s of [-1,1]){
    m.box(p(0,top-.08,s*.144),[.347,.11,.027],0x626b6d,yaw,'metal')
    if(!detail)continue
    m.box(p(s*.178,base+.248,0),[.009,.329,.312],0xb6bcb7,yaw,'metal')
    m.box(p(s*.181,top-.28,0),[.006,.099,.122],0x738581,yaw,'metal')
    for(const v of [-1,1])m.box(p(s*.177,base+.259,v*.161),[.027,.49,.029],0x596265,yaw,'metal')
  }
}

export function westFixtures(m:Model,detail:boolean){
  notices(m,detail)
  redPost(m,detail)
  litterBin(m,detail)
}
