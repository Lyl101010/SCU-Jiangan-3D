import * as T from 'three'
import type {Polygon,Ring} from '../core/types'
import type {WaterPlanes} from '../core/elevation'
import {snapshotWalk,snapshotLift} from './lakeSnapshot'
import {mirrorScale} from './reflections'

const band=2
const row=(z:number)=>Math.floor(z/band)

/** Conservative cover of the openings in the main ground slab. For each
 * two-metre band, include every boundary segment inside the band, plus
 * the interior at its midline. A vertical segment from any point in an
 * opening to the midline either reaches that interior or hits an edge.
 * Ignore islands and keep the union even across narrow strips of soil. */
class Openings {
  private readonly rows:number[][]=[]
  private readonly first:number
  constructor(holes:Polygon){
    const depths=holes.flat().map(p=>p[1])
    const first=this.first=row(Math.min(...depths))
    const spans=Array.from({length:row(Math.max(...depths))-first+1},():number[][]=>[])
    for(const ring of holes){
      const crossings=new Map<number,number[]>()
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const [x,z]=ring[j],[u,v]=ring[i]
        const a=Math.min(z,v),b=Math.max(z,v)
        const at=(h:number)=>x+(h-z)*(u-x)/(v-z)
        for(let k=row(a);k<=row(b);k++){
          const lo=k*band,mid=lo+band/2,hi=lo+band
          const l=a===b?x:at(Math.max(a,lo)),r=a===b?u:at(Math.min(b,hi))
          spans[k-first].push([Math.min(l,r),Math.max(l,r)])
          if(a<=mid&&mid<b){
            if(!crossings.has(k))crossings.set(k,[])
            crossings.get(k)!.push(at(mid))
          }
        }
      }
      for(const [k,xx] of crossings){
        xx.sort((a,b)=>a-b)
        for(let i=0;i<xx.length;i+=2)spans[k-first].push([xx[i],xx[i+1]??Infinity])
      }
    }
    for(const intervals of spans){
      const out:number[]=[]
      for(const [x,y] of intervals.sort((a,b)=>a[0]-b[0])){
        const i=out.length-1
        if(i>=0&&out[i]+.1>=x)out[i]=Math.max(out[i],y)
        else out.push(x,y)
      }
      this.rows.push(out)
    }
  }
  intersects(x0:number,x1:number,z0:number,z1:number){
    const lo=Math.max(0,row(z0)-this.first),hi=Math.min(row(z1)-this.first,this.rows.length-1)
    for(let k=lo;k<=hi;k++){
      const spans=this.rows[k]
      for(let j=0;j<spans.length;j+=2){
        if(spans[j]>x1)break
        if(spans[j+1]>=x0)return true
      }
    }
    return false
  }
}

// A diagonal four-sided pond is only a few metres wide. At grade,
// the projection must still intersect the very same hole. Work along
// its edge normals to avoid a loose rectangular bound across the canal.
function stripBounds(ring:Ring){
  return ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)
    const nx=(v-z)/length,nz=(x-u)/length
    const d=ring.map(([a,b])=>a*nx+b*nz)
    return {nx,nz,min:Math.min(...d),max:Math.max(...d)}
  })
}

/** In a ground-level view a large water box can intersect the frustum
 * even if all water lies below solid ground. Reject only when neither the
 * current view nor a subsequent LakeSnapshot can sample the reflection.
 * Never query the GPU or change the geometry submitted for the main view. */
export class WaterSight {
  private readonly openings?:Openings
  private readonly view=new T.Matrix4()
  private readonly projection=new T.Matrix4()
  private readonly wider=new T.Matrix4()
  private readonly sweep=new T.Frustum()
  private readonly eye=new T.Vector3()
  private readonly vertices:T.TypedArray
  private readonly indices:T.TypedArray
  private readonly strips=new Map<number,ReturnType<typeof stripBounds>>()
  private answer=true
  private walk=0
  private lift=0
  private sides:T.Plane[]=[]
  constructor(earth:Polygon[],geometry:T.BufferGeometry,private readonly planes:WaterPlanes){
    this.vertices=geometry.getAttribute('position').array
    this.indices=geometry.index!.array
    if(!(earth[0]?.length>1))return
    const holes=earth[0].slice(1)
    this.openings=new Openings(holes)
    const v=this.vertices,id=this.indices
    for(const ring of holes){
      if(ring.length!==4)continue
      const bounds=stripBounds(ring)
      const corner=(a:number)=>ring.some(([x,z])=>Math.fround(x)===v[3*a]&&Math.fround(z)===v[3*a+2])
      for(let j=0;j<id.length;j+=3){
        if(corner(id[j])&&corner(id[j+1])&&corner(id[j+2]))this.strips.set(j,bounds)
      }
    }
  }
  // The ground uses the river outline, which also contains the
  // narrower exposed channel. Island interiors stay on the safe side.
  nearOpening(x:number,z:number,r:number){
    return !this.openings||this.openings.intersects(x-r,x+r,z-r,z+r)
  }
  possible(camera:T.PerspectiveCamera,f:T.Frustum){
    const {position:p,projectionMatrix:projection,matrixWorldInverse:view}=camera
    if(!this.openings||p.y<1.45||p.y>18||camera.near>2)return true
    if(this.view.equals(view)&&this.projection.equals(projection))return this.answer
    this.view.copy(view)
    this.projection.copy(projection)
    this.eye.copy(p)
    return this.answer=this.check(f)
  }
  private check(f:T.Frustum){
    const {x,y,z}=this.eye
    const level=this.planes.nearest(x,z)
    const walk=snapshotWalk(y-level),lift=snapshotLift(y-level)
    // Retain all nearby water, including when the near plane can cut
    // through the ground. No culling for arrivals or while reusing a map.
    const r=36+walk
    if(this.nearOpening(x,z,r))return true
    this.sides=f.planes
    this.walk=this.lift=0
    if(this.scan(level))return true

    // Reflecting the camera reverses screen X. In direct view coordinates
    // the same side planes apply, enlarged for overscan and reprojection.
    // No near/far rejection for reuse. See docs/PERFORMANCE.md.
    const projection=this.wider.copy(this.projection)
    for(const i of [0,5,8,9])projection.elements[i]*=mirrorScale
    const sides=this.sweep.setFromProjectionMatrix(projection.multiply(this.view)).planes
    const pad=Math.hypot(walk,lift)+.4
    this.sides=sides.slice(0,4)
    for(const s of this.sides)s.constant+=pad
    this.walk=walk
    this.lift=lift
    return this.scan(level)
  }
  private scan(level:number){
    const v=this.vertices,index=this.indices
    for(let i=0;i<index.length;i+=3){
      const a=3*index[i],b=3*index[i+1],c=3*index[i+2],h=v[a+1]
      // The moving shader fades to zero at .35 for different levels.
      if(this.lift&&Math.abs(h-level)>.356*(this.eye.y+this.lift-h))continue
      const strips=this.strips.get(i)
      if(strips&&this.blocked(strips,h))continue
      if(this.probe(v[a],v[a+2],v[b],v[b+2],v[c],v[c+2],h))return true
    }
    return false
  }
  private blocked(strips:ReturnType<typeof stripBounds>,y:number){
    const e=this.eye,t=-y/(e.y+this.lift-y),pad=.55+this.walk*t
    for(const {nx,nz,min,max} of strips){
      const center=t*(nx*e.x+nz*e.z)
      if((1-t)*max+center<min-pad||(1-t)*min+center>max+pad)return true
    }
    return false
  }
  private probe(ax:number,az:number,bx:number,bz:number,cx:number,cz:number,y:number):boolean{
    for(const plane of this.sides){
      const n=plane.normal,k=-plane.constant-n.y*y-.1
      if(n.x*ax+n.z*az<k&&n.x*bx+n.z*bz<k&&n.x*cx+n.z*cz<k)return false
    }
    const x0=Math.min(ax,bx,cx),x1=Math.max(ax,bx,cx)
    const z0=Math.min(az,bz,cz),z1=Math.max(az,bz,cz)
    // Every unobstructed ray to the water must remain inside the ground
    // openings between the water and y=0. terrain() closes each edge with
    // a wall down to -2.52. A miss at just ONE height is sufficient.
    const e=this.eye,top=-y/(e.y+this.lift-y)
    for(let k=13;k>=1;k--){
      const t=top*(k/13),s=1-t,r=1.1+t*this.walk
      if(!this.openings!.intersects(s*x0+t*e.x-r,s*x1+t*e.x+r,s*z0+t*e.z-r,s*z1+t*e.z+r))return false
    }
    // Split long oblique triangles only when necessary. Both halves must
    // be proven hidden. At the resolution limit keep the reflection.
    const ab=(ax-bx)**2+(az-bz)**2,bc=(bx-cx)**2+(bz-cz)**2,ca=(cx-ax)**2+(cz-az)**2
    if(Math.max(ab,bc,ca)<4)return true
    if(ab>=bc&&ab>=ca)return this.split(ax,az,bx,bz,cx,cz,y)
    if(bc>=ca)return this.split(bx,bz,cx,cz,ax,az,y)
    return this.split(cx,cz,ax,az,bx,bz,y)
  }
  private split(ax:number,az:number,bx:number,bz:number,cx:number,cz:number,y:number):boolean{
    const x=(ax+bx)/2,z=(az+bz)/2
    return this.probe(ax,az,x,z,cx,cz,y)||this.probe(x,z,bx,bz,cx,cz,y)
  }
}
