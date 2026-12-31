import {angle, anchor, span, depth, peak, fall, overhang, lower, upper, side, face} from '../../data/canal-display.json'
import {frame,type Model} from './api'
import {at, type Pass} from './placeFrame'
import {canalAxis,canalYaw} from './canalPlan'

// The first post faces the roundabout. Positive local z points over the
// lawn. The face and the roof are estimated from the same single panorama.
const origin=canalAxis.q(anchor[0],anchor[1])
const yaw=canalYaw-Math.PI/2-angle
export const displayRow=frame(origin,yaw)
export const displayCentre=displayRow.q(span/2,0)

// This thin batch belongs to both levels of the visible case. It stays
// in the normal camera layer for the first step, a turn and the full view.
export function displayPictures(m:Model){
  const {p}=displayRow,bay=span/3
  const y=lower+.045,h=upper-.196,r=bay*.5-side-.042
  for(let i=0;i<3;i++){
    const u=bay*(i+.5)
    for(const s of [-1,1]){
      const x=u-s*r,b=u+s*r,z=(face+.009)*s
      m.quad(p(x,y,z),p(b,y,z),p(b,h,z),p(x,h,z),
        0xffffff,'canalPrint',[(i+.002)/3,.006,(i+.998)/3,.994],[1.12,1.12,.91,.91])
    }
  }
}

const iron=0x34414c,edge=0x637277,brass=0xaa8652
export function canalDisplay(pass:Pass){
  const {barrier,volume,box,beam,p}=at(pass,origin,yaw)
  const {detail,m}=pass
  const mid=span*.5,half=depth*.5,top=peak-fall,bay=span/3
  const lip=.11,rise=peak-lip*.5
  const under=(s:number,x:number)=>rise-fall*(s<0?.075:1)*x/half
  // Heads pass below the roof. At eye height only the cases and posts
  // are solid. Keep the grass and the complete kerb passable on both sides.
  barrier(mid,0,span+.36,.36,upper+.14)
  for(let i=0;i<=3;i++){
    volume(i*bay,0,.246,.235,0,peak)
    volume(i*bay,0,.15,1.54,2.56,peak)
  }
  volume(mid,0,span+2*overhang,depth,top-lip-.11,peak+.048)
  if(!m)return
  for(let i=0;i<=3;i++){
    const u=i*bay
    box(u,.15,0,.36,.31,.36,0x777d78)
    box(u,(rise+.24)*.5,0,.218,rise-.24,.214,iron,'metal')
    for(const s of [-1,1])beam([u,rise-.096,0],[u,under(s,half)-.096,s*half],.137,iron,.114)
    if(!detail)continue
    box(u,.342,0,.292,.092,.30,edge,'metal')
    box(u,.419,0,.229,.05,.234,brass,'metal')
    for(const s of [-1,1]){
      beam([u,2.62,0],[u,under(s,.727)-.037,s*.727],.071,edge,.093)
      box(u,1.84,.109*s,.058,2.71,.009,edge,'metal')
    }
  }
  for(const h of [lower-.061,upper+.063,top-.173])
    box(mid,h,0,span,.126,.151,iron,'metal')

  // Two readable panels, a third bay inferred behind a tree. No lettering.
  for(let i=0;i<3;i++){
    const u=bay*(i+.5),w=bay-side*2
    box(u,(lower+upper)*.5,0,bay-.17,upper-lower,.172,iron,'metal')
    for(const s of [-1,1]){
      const z=face*s
      box(u,(lower+upper)*.5,(face-.02)*s,w,upper-lower,.04,[0xa9c8d0,0x9cc1c6,0xbed0cb][i])
      box(u,upper-.091,z+.009*s,w,.182,.018,0x84443b,'metal')
      if(!detail)continue
      for(const sign of [-1,1]){
        box(u+w*.5*sign,(lower+upper)*.5,z,.056,upper-lower,.064,edge,'metal')
        box(u,sign<0?lower+.023:upper-.023,z,w,.046,.06,edge,'metal')
      }
    }
  }

  // Raised centre seam, folded outer edges and a slightly warm roof.
  const begin=-overhang,end=span+overhang
  const strip=(a:number,b:number,c:number,d:number,h:number,k:number,tint:number)=>{
    const A=p(a,h,c),B=p(b,h,c),C=p(b,k,d),D=p(a,k,d)
    m.quad(A,D,C,B,tint,'metal')
    m.quad(p(a,h-lip,c),p(b,h-lip,c),p(b,k-lip,d),p(a,k-lip,d),0x727574,'metal')
  }
  const width=(end-begin)/14
  for(const s of [-1,1]){
    const n=detail?14:1
    for(let j=0;j<n;j++){
      const a=begin+(end-begin)*j/n,b=begin+(end-begin)*(j+1)/n
      const colour=[0xe9d7b4,0xded7bd,0xe5d2ac,0xeee2c9][j%4]
      if(s>0)strip(a,b,0,half,peak,top,colour)
      else strip(a,b,-half,0,peak-fall*.075,peak,colour)
    }
    box(mid,(s<0?peak-fall*.075:top)-lip/2,s*half,span+overhang*2,lip+.021,.062,edge,'metal')
    if(detail)for(let j=0;j<=14;j++){
      const x=begin+j*width
      beam([x,peak+.006,0],[x,(s<0?peak-fall*.075:top)+.006,s*half],.035,brass,.035)
    }
  }
  for(const x of [begin,end]){
    beam([x,peak-.066,0],[x,top-.065,half],.06,edge,.14)
    beam([x,peak-.066,0],[x,peak-fall*.075-.065,-half],.06,edge,.14)
  }
  box(mid,peak+.012,0,end-begin+.08,.064,.109,edge,'metal')
}
