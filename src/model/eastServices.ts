import type { Building, Point, Ring } from '../core/types'
import { frame, type Model, type Surface } from './api'

// Two *additional* anonymous low roofs beyond Qizhi Road. The historical
// group label cannot establish either building's present name or use.
// e-east-services and e-east-annex keep their independent generic models.
export function isEastService(b:Building) {
  return (b.id==='e-east-grove-w'||b.id==='e-east-grove-e') &&
    b.plan.length===1 && b.plan[0].length===4
}

const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const length=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])

// Put the edge facing the outer campus path first. Keep the small shear in
// the two ground plans. All roof corners follow the corresponding wall.
function corners(r:Ring):Ring {
  const along=([x,z]:Point)=>.8*x-.6*z, across=([x,z]:Point)=>.6*x+.8*z
  const sorted=[...r].sort((a,b)=>across(a)-across(b))
  const byWidth=(a:Point,b:Point)=>along(a)-along(b)
  return [...sorted.slice(2).sort(byWidth),...sorted.slice(0,2).sort(byWidth).reverse()]
}

function roof(m:Model,r:Ring,base:number,top:number,detail:boolean) {
  const [a,b,c,d]=r, w=length(a,b), depth=length(a,d)
  function inset(t:number):Ring {
    const p=(x:number,z:number)=>lerp(lerp(a,b,x/w),lerp(d,c,x/w),z/depth)
    return [p(t,t),p(w-t,t),p(w-t,depth-t),p(t,depth-t)]
  }
  const lip=detail?.12:0
  m.prism([r],base,top-base-lip,0xb5b5b0,'roof')
  if(detail){
    m.prism([inset(-.045),inset(.15).reverse()],top-lip,lip,0xdfdcd1,'plaster')
    m.prism([inset(-.022),inset(.07).reverse()],base+.025,.048,0x948e85,'plaster')
  }
}

// Only the broad colours and one row of small openings are supported by
// the oblique illustration. The sill, frames and rear bays are estimates.
function wall(m:Model,a:Point,b:Point,places:number[],rear:boolean,detail:boolean) {
  const w=length(a,b), yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  const {p}=frame(a,yaw)
  const panel=(x:number,y:number,width:number,h:number,z:number,color:number,s:Surface='plaster')=>{
    const l=x-width*.5,r=x+width*.5
    m.quad(p(l,y,z),p(r,y,z),p(r,y+h,z),p(l,y+h,z),color,s)
  }
  if(detail)panel(w/2,.30,w,.09,.018,0xd3c8b9)
  for(const f of places){
    const x=w*f
    const width=w>10?1.28:1.08,y=1.22,h=1.42
    if(detail)panel(x,y-.08,width+.18,h+.18,.028,0xe9d9cb)
    panel(x,y,width,h,.045,0x474d50)
    if(!detail)continue
    panel(x,y+.074,width-.14,h-.14,.06,0x516675,'darkGlass')
    panel(x,y+.025,.046,h-.05,.079,0xa2aca9)
    panel(x,y+h-.42,width-.07,.048,.084,0x9da8a9)
    m.box(p(x,y-.048,.072),[width+.25,.096,.162],0xc2b9a9,yaw,'stone')
  }
  if(rear){
    const x=w*.49
    panel(x,.035,1.54,2.52,.038,0x4a5052)
    if(detail){
      for(const t of [-1,1])panel(x+t*.348,.09,.681,2.38,.056,0x7e8988)
      m.box(p(x,2.61,.055),[1.82,.13,.15],0xe6dacc,yaw,'stone')
    }
  }
}

export function eastService(m:Model,b:Building,detail:boolean) {
  if(!isEastService(b))return
  const west=b.id==='e-east-grove-w', r=corners(b.plan[0]), [a,c,d,e]=r
  const lower=b.height-(west?.48:.63)
  const wallColor=west?0xd5aa9d:0xdfb2a0
  m.prism([r],0,.32,0x918880,'stone')
  m.prism([r],.32,lower-.56,wallColor,'plaster')
  roof(m,r,lower-.24,lower,detail)

  // A short raised band on the west silhouette and a longer left-hand
  // step on the east. Neither is interpreted as an extra floor.
  const u=west?.36:.49,t=west?.15:.28
  const q=(x:number,z:number)=>lerp(lerp(a,c,x),lerp(e,d,x),z)
  const raised=[q(.035,t),q(u,t),q(u,.965),q(.035,.965)]
  const base=lower-(detail?.12:0)
  m.prism([raised],base,b.height-base-.19,wallColor,'plaster')
  roof(m,raised,b.height-.19,b.height,detail)

  const bays=west
    ?[[.17,.36,.76,.89],[.31,.69],[.19,.81],[.42]]
    :[[.17,.5,.83],[.22,.49,.77],[.20,.80],[.28,.73]]
  for(let i=0;i<4;i++)wall(m,r[i],r[(i+1)%4],bays[i],i===2,detail)
}
