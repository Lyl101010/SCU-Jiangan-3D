import { exposed,inside } from './polygon'
import type { Area, Point } from './types'

/** Relative to nominal paving grade, not bathymetry. See docs/SHORE.md.
 * The long northern channel touches Mingyuan Lake and the western river.
 * Separate ornamental pools have no evidence for this change. */
export const lakeLevel = -2.1
export const poolLevel = -.6
export function waterHeight(a:Area){
  return a.id==='r9454822'||a.id==='w291753949'||
    (a.id==='streams'&&a.plan[0].some(([x])=>x< -200))?lakeLevel:poolLevel
}

/** Choose one reflection camera for the closer water system. Interpolate
 * between systems when far from both to avoid sudden changes in a pan.
 * The nearest bank is measured in the horizontal plane, including islands. */
export class WaterPlanes {
  private readonly areas:{shape:Area['plan'],level:number,loX:number,hiX:number,loZ:number,hiZ:number}[]
  constructor(data:Area[]){
    this.areas=data.filter(a=>a.layer==='water').map(a=>{
      const shape=exposed(a)
      const x=shape[0].map(p=>p[0]),z=shape[0].map(p=>p[1])
      return {shape,level:waterHeight(a),loX:Math.min(...x),hiX:Math.max(...x),loZ:Math.min(...z),hiZ:Math.max(...z)}
    })
  }
  nearest(x:number,z:number){
    const pt:Point=[x,z]
    let deep=Infinity,shallow=Infinity
    for(const {shape,level,loX,loZ,hiX,hiZ} of this.areas){
      const dx=Math.max(loX-x,x-hiX,0),dz=Math.max(loZ-z,z-hiZ,0)
      let best=level===lakeLevel?deep:shallow
      if(dx*dx+dz*dz>=best)continue
      if(!dx&&!dz&&inside(pt,shape))return level
      for(const ring of shape)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const u=ring[i][0]-ring[j][0],v=ring[i][1]-ring[j][1]
        const a=x-ring[j][0],b=z-ring[j][1]
        const t=Math.max(0,Math.min(1,(a*u+b*v)/(u*u+v*v||1)))
        const px=a-t*u,pz=b-t*v
        best=Math.min(best,px*px+pz*pz)
      }
      if(level===lakeLevel)deep=best
      else shallow=best
    }
    if(shallow>=4*deep)return lakeLevel
    if(deep>=4*shallow)return poolLevel
    const f=(Math.sqrt(deep/shallow)-.5)/1.5
    return lakeLevel+(poolLevel-lakeLevel)*f*f*(3-2*f)
  }
}
