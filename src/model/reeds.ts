import type { Campus,Point } from '../core/types'
import { inside,seeded } from '../core/geometry'
import { bridgeFrame } from './axial'

/** A few patches of low emergent foliage, on the water side of the
 * mapped edge. Shoreline stations use the same rings as shore.ts. */
const stations=[
  [0,18],[0,21],[0,26],[0,31],[0,43],[0,53],[0,66],[0,78],[0,82],
  [0,89],[0,93],[0,98],[0,105],[0,110],[0,113],[0,117],[0,122],
  [0,129],[0,137],[0,143],[0,146],[0,151],[0,194],[0,202],[0,206],
  [0,212],[0,215],[0,220],[0,227],[0,234],[1,1],[1,5],[1,13],
  [1,16],[1,20],[2,5],[2,7],[2,12],[2,20]
]
export function reeds(data:Campus) {
  const lake=data.areas.find(a=>a.id==='r9454822')?.plan
  const spots:{x:number,z:number,h:number,k:number,spin:number}[]=[]
  if(!lake)return spots
  const rand=seeded(9454822)
  for(const [r,i] of stations){
    const ring=lake[r]
    if(!ring?.[i+1])continue
    const [x,z]=ring[i],[u,v]=ring[i+1]
    const length=Math.hypot(u-x,v-z)
    if(length<.48)continue
    const dx=(u-x)/length,dz=(v-z)/length
    const offset=(t:number,d:number):Point=>[x+t*dx+dz*d,z+t*dz-dx*d]
    const mid=length*(.33+.32*rand())
    const side=inside(offset(mid,.5),lake)?1:-1
    const width=Math.min(length*.84,3+rand()*5)
    const height=.73+rand()*.73
    for(let n=0;n<width*4;n++){
      const at=rand()-.5
      const distance=.40+rand()**1.7*(1.11-2.5*at*at)
      const spot=offset(mid+width*at,side*distance)
      if(!inside(spot,lake))continue
      const [along,across]=bridgeFrame.local(spot)
      if(along>-386&&along<6&&Math.abs(across)<16)continue
      const h=height*(.76+.32*rand())*(1.-at*at*1.61)*(1.18-distance*.23)
      spots.push({x:spot[0],z:spot[1],h,k:rand()<.6?6:7,spin:rand()*Math.PI})
    }
  }
  return spots
}
