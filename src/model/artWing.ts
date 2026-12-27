import type {Polygon} from '../core/types'
import type {Model,Surface} from './api'

// East edge of the three-storey studio block. Two-storey loggia
// behind the stone wall, three-storey open frame at the back.
// See College of Arts photo 4 and scripts/geo/fit_hanya_stairs.py.
export const studioEast=-583.12
export const loggia=-576.6
const bank=-574.18
const start=114.8,end=138.03
const screen=122.16,low=7.52,high=12.85
const opening=-579.54,edge=-574.60
const white=0xacaeb2,soffit=0x8f908f,steel=0x737d82

export function wingVolumes(add:(p:Polygon,bottom:number,top:number)=>void){
  const box=(a:number,b:number,c:number,d:number,y:number,t:number)=>
    add([[[a,c],[b,c],[b,d],[a,d]]],y,t)
  box(-601.35,studioEast,start,end,0,high+.11)
  box(studioEast,loggia,start,end,0,low)
  box(loggia,bank,start,end,3.28,low)
  box(studioEast,opening,start,screen,low,high)
  box(edge,bank,start,screen,low,high)
  box(opening,edge,start,screen,11.44,high)
}

export function artWing(m:Model,detail:boolean){
  const block=(a:number,b:number,c:number,d:number,y:number,t:number,
               color:number,surface:Surface='plaster')=>
    m.box([(a+b)/2,(y+t)/2,(c+d)/2],[b-a,t-y,d-c],color,0,surface)
  block(studioEast,loggia,start,end,.09,low,0x5a5c5d)
  block(loggia,bank,start,end,3.34,3.91,0xa3a5a4)
  block(loggia,bank,start,end,7.25,low,white)
  // Shade the underside rather than painting black windows on the
  // outside of the recess.
  block(loggia,bank,start,end,3.28,3.34,0x868984)
  // Narrow strip of high courtyard windows. Leave the balcony and the
  // underside open south of the wall, beside the first flight.
  const wall=(z:number,q:number,y:number,t:number)=>
    block(bank-.29,bank,z,q,y,t,white)
  wall(121.94,133.60,3.91,5.74)
  wall(start,end,5.98,7.25)
  wall(133.60,end,4.67,5.98)
  wall(start,121.94,4.23,5.98)
  block(bank-.23,bank+.003,114.70,120.92,5.98,7.50,0xaaaeb0)
  let prev=121.94
  for(let k=0;k<7;k++){
    const z=122.27+1.66*k
    wall(prev,z,5.74,5.98)
    block(bank-.24,bank-.19,z,z+.91,5.74,5.98,0x45515b,'glass')
    if(detail)block(bank-.31,bank+.022,z-.013,z+.923,5.703,5.743,steel,'metal')
    prev=z+.91
  }
  wall(prev,133.60,5.74,5.98)
  // Tall open rectangle above the parapet. The opening must remain
  // visible through the front plane from the stair camera.
  block(studioEast,opening,start,screen,low,high,0xf9f8f7)
  block(edge,bank,start,screen,11.44,high,0xfaf9f5)
  block(edge,bank,start,screen-1.28,low,11.44,0xa5a7aa)
  block(edge,bank,screen-1.28,screen,low,11.44,0xfaf9f5)
  block(opening,edge,start,screen,12.45,high,0xf9f8f5)
  block(opening,edge,screen-.36,screen,11.44,12.45,0xfdfdfa)
  block(opening,edge,start,start+.48,11.44,12.45,soffit)
  block(opening,edge,start,start+2.32,7.51,8.06,0xc5c7c4)
  block(opening,edge,start,start+2.32,11.58,12,0xc5c7c4)
  const rail=(u:number,c:number,d:number,h:number)=>{
    block(u-.033,u+.033,c,d,h+.985,h+1.05,steel,'metal')
    if(detail)block(u-.026,u+.026,c,d,h+.09,h+.13,steel,'metal')
    const count=Math.ceil((d-c)/(detail ? .167:1.26))
    for(let i=0;i<=count;i++){
      const z=c+(d-c)*i/count,w=i%7===0||i===count ? .024:.013
      m.quad([u,h,z+w],[u,h,z-w],[u,h+1,z-w],[u,h+1,z+w],steel,'metal')
    }
  }
  rail(bank-.065,133.60,end-.09,3.91)
  block(opening,edge,start+2.21,start+2.29,9.045,9.107,steel,'metal')
  for(let j=0;j<=(detail?29:5);j++){
    const x=opening+(edge-opening)*j/(detail?29:5)
    block(x-.014,x+.014,start+2.23,start+2.27,8.06,9.05,steel,'metal')
  }
  if(!detail)return
  for(const z of [start+2.32,start+4.63])
    block(opening,edge,z-.118,z+.118,11.63,12.45,soffit)
  for(const u of [-578.04,-576.22])
    block(u-.106,u+.106,start+2.32,screen-.36,11.69,12.45,soffit)
  // Reveals on the lower wall. No indoor walkable floor is assumed.
  for(const z of [116.43,118.27,122.05,130.07,134.04]){
    for(const y of [.14,3.94]){
      block(loggia+.008,loggia+.049,z,z+1.28,y,y+2.63,0x52646b,'glass')
      for(const v of [z,z+.64,z+1.28])
        block(loggia+.045,loggia+.116,v-.028,v+.028,y,y+2.65,steel,'metal')
      block(loggia+.045,loggia+.121,z,z+1.28,y+2.13,y+2.18,steel,'metal')
    }
  }
  block(bank-.28,bank+.006,screen,end,low-.016,low+.018,0xc4c5c5,'metal')
}
