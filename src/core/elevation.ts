import { exposed,inside } from './polygon'
import type { Area, Point } from './types'

/** Rendered top faces. The walking grid rounds these heights separately. */
export const pavingLevel={plaza:.056,curb:.079} as const

/** Relative to nominal paving grade, not bathymetry. See docs/SHORE.md.
 * The long northern channel touches Mingyuan Lake and the western river.
 * The axial canal is shallower. Its water almost reaches the second
 * tread in the ground panoramas. The fountain pools keep their own datum. */
export const lakeLevel = -2.1
export const poolLevel = -.6
export const canalWater = -.318
export const poolIds=['w953475819','w604526845']
export function waterHeight(a:Area){
  if(poolIds.includes(a.id))return canalWater
  return a.id==='r9454822'||a.id==='w291753949'||
    (a.id==='streams'&&a.plan[0].some(([x])=>x< -200))?lakeLevel:poolLevel
}

// Distances are squared. Use a single mirror near each basin, with a
// smooth blend only far enough away to see several at comparable scale.
function blend(a:number,b:number,h:number,k:number){
  if(b>=4*a)return h
  if(a>=4*b)return k
  const t=(Math.sqrt(a/b)-.5)/1.5
  return h+(k-h)*t*t*(3-2*t)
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
    let deep=Infinity,shallow=Infinity,axial=Infinity
    for(const {shape,level,loX,loZ,hiX,hiZ} of this.areas){
      const dx=Math.max(loX-x,x-hiX,0),dz=Math.max(loZ-z,z-hiZ,0)
      let best=level===lakeLevel?deep:level===canalWater?axial:shallow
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
      else if(level===canalWater)axial=best
      else shallow=best
    }
    const high=blend(shallow,axial,poolLevel,canalWater)
    return blend(deep,Math.min(shallow,axial),lakeLevel,high)
  }
}
