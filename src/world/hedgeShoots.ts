import * as T from 'three'
import type {Vec} from '../core/types'

/** Broadleaf sprays from the existing tree atlas. Different beds share
 * geometry construction but retain their own frames, seeds and colours. */
export function hedgeShoots(p:(x:number,y:number,z:number)=>Vec,random:()=>number) {
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const tint=new T.Color()
  function shoot(x:number,y:number,z:number,w:number,az:number,tilt:number,hue:number,strength:number){
    const cs=Math.cos(az),sn=Math.sin(az),a=Math.cos(tilt),b=Math.sin(tilt)
    const base=position.length/3,cell=Math.floor(random()*3)
    tint.setHex(hue)
    const value=strength*(.81+.84*random())
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const dx=w*(u-.5),dy=w*1.062*(v-.5)
      position.push(...p(x+cs*dx-sn*dy*b,y+dy*a,z+sn*dx+cs*dy*b))
      uv.push((cell+.019+.962*u)*.25,(1.012+.976*v)*.5)
      const level=(.68+v*.83)*value
      color.push(level*tint.r,level*tint.g,level*tint.b)
    }
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  return {shoot,geometry:{position,uv,color,indices}}
}
