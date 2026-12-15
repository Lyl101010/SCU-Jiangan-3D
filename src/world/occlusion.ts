import * as T from 'three'
import type {Polygon} from '../core/types'
import type {Surface} from '../model/api'

type Screen={
  cx:number;cz:number;tx:number;tz:number;width:number;base:number;top:number
  bounds:T.Sphere;score:number
}
const maxScreens=10

/** A large opaque wall casts a perspective volume behind its four edges.
 * Use only actual vertical faces present in BOTH moving LODs. A courtyard,
 * an open porch and a glass canopy must never turn into solid boxes here. */
export class Occlusion {
  private walls:Screen[]=[]
  private candidates:Screen[]=[]
  private planes=new Float64Array(20*maxScreens)
  count=0
  add(plan:Polygon,base:number,height:number,surface?:Surface){
    if(height<3||surface==='cafeGlass'||surface==='skylight'||surface==='tile'||surface==='grass'||
      surface==='asphalt'||surface==='paving'||surface==='marketPaving'||surface==='youthPaving')return
    for(const ring of plan)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,z]=ring[j],[a,b]=ring[i],width=Math.hypot(a-x,b-z)
      if(width<4||width*height<24)continue
      const cx=(a+x)/2,cz=(b+z)/2,tx=(a-x)/width,tz=(b-z)/width
      this.walls.push({cx,cz,tx,tz,width,base,top:base+height,score:0,
        bounds:new T.Sphere(new T.Vector3(cx,base+height/2,cz),Math.hypot(width,height)/2)})
    }
  }
  select(camera:T.PerspectiveCamera,frustum:T.Frustum){
    this.count=0
    const eye=camera.position
    if(eye.y>46)return
    const candidates=this.candidates
    candidates.length=0
    for(const w of this.walls){
      const dx=eye.x-w.cx,dz=eye.z-w.cz
      const distance=dx*dx+dz*dz
      if(distance>135*135||!frustum.intersectsSphere(w.bounds))continue
      const perpendicular=Math.abs(dx*w.tz-dz*w.tx)
      if(perpendicular<.42)continue
      // Prefer broad faces close to the eye, especially at walking height.
      const dy=eye.y-w.bounds.center.y
      const d2=distance+dy*dy
      w.score=w.width*(w.top-w.base)*perpendicular/(d2*Math.sqrt(d2))
      if(w.score>.026)candidates.push(w)
    }
    candidates.sort((a,b)=>b.score-a.score)
    const m=camera.matrixWorldInverse.elements
    let slot=0
    const plane=(x:number,y:number,z:number,offset=0)=>{
      const a=this.planes
      a[slot++]=x;a[slot++]=y;a[slot++]=z
      a[slot++]=-eye.x*x-eye.y*y-eye.z*z-offset
    }
    for(const w of candidates){
      const {tx,tz,cx,cz}=w
      // Trim the wall to its portion in front of the near plane. Evaluate
      // depth at the less favourable of the two vertical extremes.
      const depth=-m[2]*cx-m[10]*cz-m[14]-m[6]*(m[6]>0?w.top:w.base)
      const slope=-m[2]*tx-m[10]*tz
      const clip=camera.near+.2-depth
      let lo=-w.width/2,hi=w.width/2
      if(slope>1e-7)lo=Math.max(lo,clip/slope)
      else if(slope< -1e-7)hi=Math.min(hi,clip/slope)
      else if(clip>0)continue
      if(hi-lo<1)continue
      const dx=cx-eye.x,dz=cz-eye.z
      const side=dx*tz-dz*tx>0?1:-1
      const nx=side*tz,nz=-side*tx
      const d=dx*nx+dz*nz,center=dx*tx+dz*tz
      // Strictly behind the opaque plane, and inside all four planes
      // through the eye and the inset wall edges (five centimetres).
      const left=center+lo+.05,right=center+hi-.05
      const low=w.base+.05-eye.y,high=w.top-.05-eye.y
      plane(nx,0,nz,d+.22)
      plane(d*tx-left*nx,0,d*tz-left*nz)
      plane(right*nx-d*tx,0,right*nz-d*tz)
      plane(-low*nx,d,-low*nz)
      plane(high*nx,-d,high*nz)
      if(++this.count===maxScreens)break
    }
  }
  /** A complete run must be inside ONE such convex volume. Evaluating the
   * lowest corner per half-space covers every vertex and edge of the box. */
  hidden(box:Float32Array,j:number){
    const a=this.planes
    outer:for(let i=0;i<20*this.count;i+=20){
      for(let k=i;k<i+20;k+=4){
        const x=a[k],y=a[k+1],z=a[k+2]
        if(x*box[j+(x>=0?0:3)]+y*box[j+(y>=0?1:4)]+z*box[j+(z>=0?2:5)]+a[k+3]<=0)continue outer
      }
      return true
    }
    return false
  }
}
