import * as T from 'three'
import type { Point, Polygon, QuadUV, Ring, Vec, LetterPlane } from './types'
import { inside } from './polygon'
export { inside, insideRing } from './polygon'

/** A thin strip with several holes can admit a bad bridge in Earcut.
 * Keep the original vertices and indices. If the area check fails, change
 * only the axes used to choose diagonals, retaining the winding. */
function triangulate(points:T.Vector2[][]){
  let faces=T.ShapeUtils.triangulateShape(points[0],points.slice(1))
  if(points.length<2)return faces
  const flat=points.flat()
  const expected=points.reduce((a,r,i)=>a+(i?-1:1)*Math.abs(T.ShapeUtils.area(r)),0)
  const error=(indices:number[][])=>{
    let area=0
    for(const [i,j,k] of indices){
      const a=flat[i],b=flat[j],c=flat[k]
      area+=Math.abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))
    }
    return Math.abs(area*.5-expected)
  }
  const tolerance=1e-8+Math.abs(expected)*1e-10
  let delta=error(faces)
  if(delta<=tolerance)return faces
  for(const [c,s] of [[0,1],[-1,0],[0,-1],[1,1],[-1,1]]){
    const rotated=points.map(r=>r.map(({x,y})=>new T.Vector2(c*x-s*y,s*x+c*y)))
    const next=T.ShapeUtils.triangulateShape(rotated[0],rotated.slice(1))
    const candidate=error(next)
    if(candidate<delta){faces=next;delta=candidate}
    if(delta<=tolerance)break
  }
  return faces
}

/** Shared packed triangle buffer. Separate walls, reveal edges and roofs
 * can share a draw while preserving per-vertex sRGB input colours. */
export class Triangles {
  positions:number[]=[]
  colors:number[]=[]
  uvs:number[]=[]
  indices:number[]=[]
  private color=new T.Color()
  vertex(x:number,y:number,z:number,u:number,v:number,c:number,k=1) {
    const tint=this.color.setHex(c)
    this.positions.push(x,y,z)
    this.colors.push(tint.r*k,tint.g*k,tint.b*k)
    this.uvs.push(u,v)
  }
  private joined?:WeakMap<Vec,number>
  /** Only share explicit neighbours within this material. Keep separate
   * point objects where UVs, colour or normals must be discontinuous. */
  smoothQuad(a:Vec,b:Vec,c:Vec,d:Vec,color:number,uv:Extract<QuadUV,{length:8}>,
             shade:[number,number,number,number]){
    const points=this.joined??=new WeakMap<Vec,number>()
    const [i,j,k,l]=[a,b,c,d].map((p,n)=>{
      const existing=points.get(p)
      if(existing!==undefined)return existing
      const slot=this.positions.length/3
      this.vertex(...p,uv[2*n],uv[2*n+1],color,shade[n])
      points.set(p,slot)
      return slot
    })
    // A closed pole collapses one edge to a single vertex.
    if(i!==j&&j!==k&&i!==k)this.indices.push(i,j,k)
    if(i!==k&&k!==l&&i!==l)this.indices.push(i,k,l)
  }
  quad(a:Vec,b:Vec,c:Vec,d:Vec,color:number,shade=1,uv?:QuadUV) {
    const i=this.positions.length/3
    if(uv?.length===8){
      this.vertex(...a,uv[0],uv[1],color,shade)
      this.vertex(...b,uv[2],uv[3],color,shade)
      this.vertex(...c,uv[4],uv[5],color)
      this.vertex(...d,uv[6],uv[7],color)
      this.indices.push(i,i+1,i+2,i,i+2,i+3)
      return
    }
    const [u,v,s,t]=uv ?? [0,0,Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])]
    this.vertex(...a,u,v,color,shade)
    this.vertex(...b,s,v,color,shade)
    this.vertex(...c,s,t,color)
    this.vertex(...d,u,t,color)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  face(plan:Polygon,y:number,c:number,invert=false) {
    const points=plan.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
    const triangles=triangulate(points)
    const i=this.positions.length/3
    for(const ring of points)for(const {x,y:z} of ring)this.vertex(x,y,z,x,z,c)
    // Earcut returns counterclockwise triangles in XZ, whose normal points down.
    for(const [a,b,c] of triangles)this.indices.push(i+a,i+(invert?b:c),i+(invert?c:b))
  }
  sides(plan:Polygon,base:number,top:number,c:number,ao=.82) {
    plan.forEach((ring,r)=>{
      const rev=(signedArea(ring)>0)!==(r>0)
      for(let i=0; i<ring.length; i++) {
        const j=(i+1)%ring.length
        const [x,z]=ring[rev?j:i], [x2,z2]=ring[rev?i:j]
        this.quad([x,base,z],[x2,base,z2],[x2,top,z2],[x,top,z],c,ao)
      }
    })
  }
  solid(plan:Polygon,base:number,top:number,wall:number,roof=wall) {
    this.face(plan,top,roof)
    if(base===top)return
    if(base>.25)this.face(plan,base,wall,true)
    this.sides(plan,base,top,wall)
  }
  /** Turn the triangulated stroke upright before computing normals.
   * XY faces point south. ZY faces point west, with depth to the east.
   * A zero depth keeps the front (including counters) in distant views. */
  upright(plan:Polygon,front:number,depth:number,color:number,edge:number,faceLight?:Vec,plane:LetterPlane=false){
    if(plane===true)front=-front
    const start=this.positions.length
    this.face(plan,-front,color,true)
    if(depth>0)this.face(plan,depth-front,color)
    // Optional linear illumination at the painted faces only. The edge
    // and the inside wall of every hole retain the darker side finish.
    if(faceLight)for(let i=start;i<this.colors.length;i+=3){
      for(let j=0;j<3;j++)this.colors[i+j]*=faceLight[j]
    }
    if(depth>0){
      this.sides(plan,-front,depth-front,edge)
    }
    const p=this.positions
    for(let i=start+1;i<p.length;i+=3){
      const z=-p[i]
      p[i]=p[i+1]
      if(typeof plane==='function'){
        const [x,y,v]=plane(p[i-1],p[i],z)
        p[i-1]=x
        p[i]=y
        p[i+1]=v
      }else if(plane){
        // Map (u,y,front) onto (-front,y,u), with a -X front normal.
        p[i+1]=p[i-1]
        p[i-1]=-z
      }else p[i+1]=z
    }
  }
  bake(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}
export function signedArea(ring:Ring){
  let sum=0
  for(let i=0,j=ring.length-1;i<ring.length;j=i++)sum+=(ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1])
  return sum/2
}
export function nearSegment(x:number,z:number,a:Point,b:Point,padding:number){
  const x0=a[0],z0=a[1],x1=b[0],z1=b[1]
  if(x<Math.min(x0,x1)-padding||x>Math.max(x0,x1)+padding||z<Math.min(z0,z1)-padding||z>Math.max(z0,z1)+padding)return false
  const dx=x1-x0,dz=z1-z0
  const u=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz||1)))
  return (x-x0-dx*u)**2+(z-z0-dz*u)**2<=padding*padding
}
/** Clearance is measured from both the outer walls and courtyard edges. */
export function touches(p:Point,shape:Polygon,padding:number){
  if(inside(p,shape))return true
  if(padding<=0)return false
  for(const ring of shape)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    if(nearSegment(p[0],p[1],ring[j],ring[i],padding))return true
  }
  return false
}
export function seeded(n:number) {
  return function(){
    n=(Math.imul(1664525,n)+1013904223)>>>0
    return n/4294967296
  }
}
