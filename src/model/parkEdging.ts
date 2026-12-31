import type {Point,Polygon} from '../core/types'
import {pavingLevel} from '../core/elevation'
import {Triangles,signedArea} from '../core/geometry'

// The walking plans leave a small centimetre-grid allowance between the
// asphalt and the curb top. A darker splayed edge meets the lower drive.
// Use the same strip to close the outside against the lower lawn.
export function parkEdging(g:Triangles,plan:Polygon){
  const y=pavingLevel.curb
  g.face(plan,y,0xbbb8af)
  const poly=plan[0]
  const points=signedArea(poly)>0?[...poly].reverse():poly
  const n=points.length
  const normals:Point[]=points.map(([x,z],i)=>{
    const [u,v]=points[(i+1)%n]
    const d=Math.hypot(x-u,z-v)
    return [(z-v)/d,(u-x)/d]
  })
  // Intersect the two offset lines at a bend. Trim the reach at the ends.
  const rim:Point[]=points.map(([x,z],i)=>{
    const [a,b]=normals[(i+n-1)%n],[c,d]=normals[i]
    const k=.066/Math.max(.9,1+a*c+b*d)
    return [x+k*(a+c),z+k*(b+d)]
  })
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    const [a,b]=rim[i],[c,d]=rim[j]
    const [x,z]=points[i],[u,v]=points[j]
    g.quad([a,.039,b],[c,.039,d],[u,y,v],[x,y,z],0x80786d)
    g.quad([a,-.004,b],[c,-.004,d],[c,.039,d],[a,.039,b],0x59534a)
  }
}
