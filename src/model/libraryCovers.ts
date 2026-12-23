import spec from '../../data/library-covers.json'
import westTop from '../../data/library-west-cover.json'
import type {Vec} from '../core/types'
import type {frame,Model} from './api'

type Axes=ReturnType<typeof frame>&{yaw:number}
const deck=25.79
// Choose the three finishes using the same sun and afternoon cameras.
// The pale cross strips belong only on the light cover.
const blue=0x3079f9,paired=0x2a76fa,farBlue=0x2769f7,pale=0xe5ded1
const white=0xd6dadd,trim=0x434c50

/** SCU aerial view in the library frame. The shape of the near and far
 * ends differs. Do not copy the paired blue lids onto the empty side.
 * All five envelopes are retained in the distance model. */
export function libraryCovers(m:Model,{p,yaw}:Axes,detail:boolean){
  const sheet=(x:number,z:number,y:number,w:number,d:number,h:number,c:number)=>
    m.box(p(x,y-h/2,z),[w,h,d],c,yaw,'metal')
  // Cream shell, shallow overhang and one narrow seam at the join of
  // the two covers in front. Keep the vent grilles off the roof deck.
  function lid([x,z,y,w,d]:number[],colour:number,front=false){
    const bottom=y-.124
    sheet(x,z,bottom,w-.135,d-.128,bottom-deck,front?white:0xb5bdc0)
    sheet(x,z,y,w,d,.124,colour)
    if(!detail)return
    sheet(x,z,bottom-.056,w-.044,d-.067,.066,trim)
    const fins=front?3:5
    for(let j=1;j<=fins;j++){
      const along=z+d*(j/(fins+1)-.5)
      sheet(x,along,y+.026,w-.054,.035,.026,colour===pale?0xd8d6cb:0x5896eb)
    }
  }
  lid(spec.blue,blue)
  lid(spec.far,farBlue)
  lid(spec.pale,pale)
  const [u,v,h,w,d]=spec.pair
  for(const s of [-1,1]){
    lid([u,v+s*(d+.07)/4,h,w,(d-.07)/2],paired,true)
  }
  sheet(u,v,h+.071,w+.035,.281,.183,0xd5cbc2)
  if(detail){
    const x=u-w/2+.058
    sheet(x,v,h-.063,.066,.22,h-.063-deck,0xadaba4)
    sheet(x,v-3.28,h-.506,.059,.451,.41,trim)
    for(let i=0;i<3;i++)sheet(x-.034,v-3.28,h-.571-.126*i,.041,.407,.024,0x758789)
  }

  // The near parapet has a dark, recessed centre visible even in the
  // aerial view. The contents of the recess are only estimated.
  const [x,z,y,a,b]=spec.near
  // Two independent constraints, a tiny light area in the aerial and
  // a shaded opening below the band in the west view. The length of
  // the dark return, its cross section and its use remain uncertain.
  const [left,rear,right,end,high]=westTop.estimate
  const span=right-left,centre=(left+right)*.5,join=z-b*.5
  sheet(centre,(rear+join)*.5,high-.092,span,join-rear,high-.092-deck,0x454849)
  sheet(centre,(rear+end)*.5,high,span,end-rear,.092,0x99a3a7)
  sheet(centre,(end+join)*.5,high-.014,span,join-end,.078,0x454444)
  const floor=y-.54
  m.box(p(x,(deck+floor)/2,z),[a,floor-deck,b],0xd5b899,yaw,'stone')
  const lip=.255
  for(const s of [-1,1]){
    sheet(x+s*(a-lip)/2,z,y,lip,b,y-floor,0xcab394)
    sheet(x,z+s*(b-lip)/2,y,a-2*lip,lip,y-floor,0xcab394)
  }
  sheet(x,z,floor+.026,a-.52,b-.52,.026,0x454748)
  if(detail){
    const side=x-a/2
    for(let j=1;j<4;j++)sheet(side,z,deck+.802*j,.033,b-.05,.027,0x977e71)
    sheet(side-.022,z+2.87,deck+2.65,.058,1.64,1.175,0x3d4241)
    sheet(side-.022,z+1.032,deck+2.15,.06,.925,2.15,0xafb7b6)
    sheet(x+.201,z+b/2,deck+2.59,2.45,.052,1.65,0x604a39)
    sheet(x,z-.95,y-.095,2.76,3.76,.419,0x747879)
    for(let j=0;j<4;j++)sheet(x,z-2.11+.766*j,y-.047,2.633,.236,.048,trim)
    sheet(x+.58,z+2.31,y-.204,1.64,1.9,.31,0x6d7069)
  }

  // Join the two offset end walls with a low two-sided blue-grey roof.
  // Its two long edges are straight in plan. Both ends meet the walls.
  const [fx,fz,,fw]=spec.far
  const near=x+a/2,far=fx-(fw-.135)/2
  const roof=(t:number,k:number,level=27.496+.302*(1-Math.abs(k))):Vec=>
    p(near+t*(far-near),level,z+(fz-z)*t+3.966*k)
  for(const side of [-1,1]){
    const lo=side<0?-1:0,hi=lo+1
    m.quad(roof(0,lo),roof(0,hi),roof(1,hi),roof(1,lo),side<0?0x516a7b:0x627d8d,'metal')
    const t=side<0?1:0,e=1-t
    m.quad(roof(t,side,deck),roof(e,side,deck),roof(e,side),roof(t,side),0x3d4a50,'metal')
    if(detail)for(const level of [26.115,27.273,27.49])
      m.beam(roof(0,side,level),roof(1,side,level),.087,.072,0x839299,'metal')
  }
  if(detail){
    for(const k of [-.667,-.333,0,.333,.667])
      m.beam(roof(0,k),roof(1,k),k===0?.102:.05,.049,0x445663,'metal')
    for(let i=1;i<9;i++)for(const sign of [-1,1])
      m.beam(roof(i/9,sign),roof(i/9,0),.043,.048,0x475d65,'metal')
  }
}
