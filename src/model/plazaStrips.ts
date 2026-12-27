import type {Polygon} from '../core/types'
import type {Triangles} from '../core/geometry'

// Approximate joint spacing read from SCU 1702. The two ribbons are
// already separate mapped surfaces, each about 54 cm across.
export const stripPitch=.62,stripWidth=.54,stripTiles=8

/** Keep the original clipped corners. Rotate the UV frame to the longest
 * side of each ribbon, including the five-corner end by the roundabout. */
export function layStrip(g:Triangles,plan:Polygon,y:number){
  const ring=plan[0]
  let dx=0,dz=0,length=0
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length]
    const r=Math.hypot(u-x,v-z)
    if(r<=length)continue
    const scale=(u-x-(v-z)*.25<0?-1:1)/r
    dx=(u-x)*scale
    dz=(v-z)*scale
    length=r
  }
  const first=g.positions.length/3
  g.face(plan,y,0xffffff)
  let start=Infinity,edge=Infinity
  for(let i=first;i<g.positions.length/3;i++){
    const x=g.positions[3*i],z=g.positions[3*i+2]
    const u=x*dx+z*dz,v=z*dx-x*dz
    g.uvs[2*i]=u
    g.uvs[2*i+1]=v
    start=Math.min(start,u)
    edge=Math.min(edge,v)
  }
  // A different row for adjacent stones without moving the actual joints.
  const row=Math.abs(Math.round(edge*3))%stripTiles
  for(let i=first;i<g.positions.length/3;i++){
    g.uvs[2*i]-=start
    g.uvs[2*i+1]+=row*stripWidth-edge
  }
}
