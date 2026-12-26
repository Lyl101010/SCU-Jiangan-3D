import type {Model,Surface} from './api'
import type {Building,Vec} from '../core/types'

type Front={
  x:number[]
  narrow:number[]
  pitch:number
  first:number
  wide:number
  stair:number
}

// Local axes follow the original ring. The first visible row is above
// the ground floor. Projected centres and uncertainties in docs/RESIDENCE.md.
const front6:Front={x:[2.03,5.65,9.26],narrow:[2],pitch:3.11,first:5.045,wide:1.3,stair:.78}
const flank6:Front={x:[4.12,7,10.37,13.29],narrow:[0,3],pitch:3.06,first:5.04,wide:1.27,stair:.9}
const front7:Front={x:[1.64,4.82,8.17],narrow:[0],pitch:2.99,first:5.505,wide:1.22,stair:.76}

const casement=0x6c8695,inner=0x526773,china=0xeeeae4
const panes=[0x4f677b,0x748b9a,0x496479,0x556c7d,0x698191]

/** The two end walls have mirrored stair windows and white surrounds only
 * at the uppermost broad openings. Four closer bays look onto the lane. */
export function westWindows(m:Model,b:Building,edge:number,detail:boolean,
    {p,yaw}:{p:(x:number,y:number,z:number)=>Vec;yaw:number}){
  const front=b.id==='w599579627'?(edge===5?front6:edge===6?flank6:null):
    b.id==='w599579630'&&edge===7?front7:null
  if(!front)return false
  const panel=(l:number,r:number,lo:number,hi:number,d:number,c:number,s:Surface)=>
    m.quad(p(l,lo,d),p(r,lo,d),p(r,hi,d),p(l,hi,d),c,s)
  const trim=(x:number,y:number,w:number,h:number,d:number,c:number)=>
    m.box(p(x,y,d*.5-.005),[w,h,d+.01],c,yaw,'plaster')
  for(const [j,x] of front.x.entries()){
    const small=front.narrow.includes(j)
    const width=small?front.stair:front.wide,height=small?1.12:1.68
    const l=x-width/2,r=x+width/2
    for(let k=0;k<b.floors;k++){
      // Both entrance bays retain their separate glazed doors and steps.
      if(!k&&front!==flank6&&j===1)continue
      const y=front.first+(k-1)*front.pitch+(small?.25:0)
      const lo=y-height/2,hi=y+height/2
      const tint=panes[(edge*4+2*j+k*3)%panes.length]
      const lit=(k+j*3+edge)%5===0
      panel(l,r,lo,hi,.12,tint,lit?'lit':'darkGlass')
      if(!detail)continue
      // Blue transom, lower sliding lights and the four inside edges
      // of the reveals. The thin projecting sill has a visible top.
      const bar=hi-height*(small?.28:.255)
      panel(l,r,bar-.032,bar+.032,.144,casement,'metal')
      if(!small)panel(x-.028,x+.028,lo,bar-.032,.144,casement,'metal')
      const cap=!small&&k===b.floors-1&&front!==flank6
      const jamb=cap?.25:.062
      for(const sign of [-1,1]){
        const edgeX=x+sign*width*.5
        panel(edgeX-.022,edgeX+.022,lo,hi,.14,inner,'metal')
        trim(edgeX+sign*jamb*.5,y,jamb,height,.18,cap?china:0xb6c5b8)
      }
      trim(x,lo-.075,width+.09,.15,.225,china)
      const head=small?.062:.18
      trim(x,hi+head*.5,width+.09,head,.18,small?0xb6c5b8:china)
    }
  }
  return true
}
