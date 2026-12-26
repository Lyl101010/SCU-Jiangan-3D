import type {BufferGeometry} from 'three'
import type {Building,Point,Polygon} from '../core/types'
import {frame} from './api'

export const sixEnd={l:.28,r:7.69,depth:.46,wall:0xadb9b2,x:5.08,span:4.89,front:-4,rise:1.65}
export const sevenEnd={l:2.82,r:9.58,depth:.36,wall:0xa8b5ae,x:6.21,span:4.49,front:-4.5,rise:1.53}
export const laundry={outer:-1.71,z:-3.64,run:4.23,first:3.28,pitch:2.82}

export function westOverhangs(b:Building,add:(p:Polygon,base:number,top:number)=>void){
  const six=b.id==='w599579627'
  if(!six&&b.id!=='w599579630')return
  const i=six?5:7,ring=b.plan[0],a=ring[i],end=ring[(i+1)%ring.length]
  const {q}=frame(a,Math.atan2(a[1]-end[1],end[0]-a[0]))
  const rect=(l:number,r:number,v:number,w:number):Polygon=>[[q(l,v),q(l,w),q(r,w),q(r,v)]]
  const {l,r,depth,x,span,front,rise}=six?sixEnd:sevenEnd
  add(rect(l,r,0,depth),3.13,b.height)
  add(rect(x-span/2-.055,x+span/2+.055,front-3.36,front+.06),b.height-.27,b.height+rise+.084)
  if(six)return
  const {outer,z,run,first,pitch}=laundry
  add(rect(outer-.022,0,z-run,z+.002),first-.07,first+5*pitch+.36)
}


// Only the upper facade is split, leaving the walkable footprint and
// ground-floor entrance unchanged. Keep the new vertices on the OSM edge.
export function westReveals(r:Point[],six:boolean){
  const i=six?5:7,[x,z]=r[i],[u,v]=r[(i+1)%r.length]
  const w=Math.hypot(u-x,v-z)
  const offsets=six?[sixEnd.r,sixEnd.r+.73]:[sevenEnd.l-.73,sevenEnd.l]
  const cuts=offsets.map<Point>(d=>[x+(u-x)*d/w,z+(v-z)*d/w])
  return [...r.slice(0,i+1),...cuts,...r.slice(i+1)]
}

/** Local tile coordinates and soft ambient shade next to the two steps.
 * The lower wall, roof and West 2 are not part of this colour adjustment.
 * Axes follow the mapped edges in public/data/layout.json. */
export function westTiles(g:BufferGeometry){
  const {position:p,normal:n,uv,color}=g.attributes
  for(let i=0;i<p.count;i++){
    let u=uv.getX(i)
    const v=uv.getY(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(Math.abs(n.getY(i))<.02&&Math.abs(y-v-3.13)<.002&&y<18.77){
      const six=x< -844
      const c=six?.969299:.972528,s=six?.245885:.232786
      const dx=x+(six?861.06:835.55),dz=z-(six?581.32:568.11)
      const a=dx*c-dz*s,b=dx*s+dz*c
      if(Math.abs(b)<.002&&n.getZ(i)>.94&&a>-.01&&a<10.55){
        u=a
        const gap=Math.abs(a-(six?sixEnd.r:sevenEnd.l))
        const k=1.-(six?.27:.083)*Math.max(0,1-gap/(six?1.83:.82))
        color.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k)
      }else if(six&&n.getX(i)>.94&&Math.abs(a-10.53)<.06&&b>-20.1&&b<.01){
        // Slightly warmer light on the east return. Retain directional
        // lighting for sun and shadow and avoid imprinting the old sky.
        const k=1-.0024*b
        color.setXYZ(i,color.getX(i)*1.17*k,color.getY(i)*1.108*k,color.getZ(i)*1.089*k)
      }
    }
    // 28 courses per 2.16 metre atlas, about 48 mm per tile here.
    uv.setXY(i,u*1.6,v*1.6)
  }
}
