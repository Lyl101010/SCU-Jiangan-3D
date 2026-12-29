import type {Point,Polygon,Vec} from '../core/types'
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

type Edge=[Point,Point]

/** 34851 shows a dark line between the two stone courses. Follow the
 * actual inside edges of each pair, including the one clipped by the
 * road. The 16 mm recess and the small chamfers are estimates. */
export function layStripJoints(g:Triangles,plans:Polygon[],y:number){
  const edges:Edge[]=[]
  for(const [ring] of plans)for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    const x=b[0]-a[0],z=b[1]-a[1]
    if(Math.hypot(x,z)<10)continue
    edges.push(x-z*.25>0?[a,b]:[b,a])
  }
  const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  let count=0
  // A slanted return can stagger the matched ends by 25.5 cm along
  // the edge. Only facing edges are within a half-width at both ends.
  for(let i=0;i<edges.length;i++)for(let j=0;j<i;j++){
    const a=edges[i],b=edges[j]
    if(distance(a[0],b[0])>stripWidth/2||distance(a[1],b[1])>stripWidth/2)continue
    const dx=a[1][0]-a[0][0],dz=a[1][1]-a[0][1]
    const side=dx*(b[0][1]-a[0][1])-dz*(b[0][0]-a[0][0])
    const [left,right]=side>0?[b,a]:[a,b]
    const length=Math.hypot(dx,dz)
    const course=(t:number,drop:number):[Vec,Vec]=>{
      const at=(k:number):Vec=>{
        const [x,z]=left[k],[u,v]=right[k]
        return [x+(u-x)*t,y-drop,z+(v-z)*t]
      }
      return [at(0),at(1)]
    }
    const l=course(0,0),r=course(1,0)
    const p=course(.17,.016),q=course(.83,.016)
    g.quad(l[0],l[1],p[1],p[0],0xbdbcb6,1,[0,.12,length,.14])
    g.quad(p[0],p[1],q[1],q[0],0x554f4b,1,[0,.14,length,.21])
    g.quad(q[0],q[1],r[1],r[0],0xbdbcb6,1,[0,.21,length,.23])
    count++
  }
  return count
}
