import * as T from 'three'
import type {Campus,Point} from '../core/types'
import type {Plant} from './planting'

type Frame={
  local:(p:Point)=>Point
  p:(x:number,y:number,z:number)=>[number,number,number]
}
export type WindowStrip={
  name:string,exclude:string
  frame:Frame,yaw:number,light:T.Vector3
  a:number,b:number,height:number,depth:number,tilt:number
  radius:number,samples:number,treeSplit?:number
  separateTrees?:ReadonlySet<Plant>
}
// One horizontal fan per station on the glass. Encode the skyline, first
// facade and tree line separately so high floors can appear above a low roof.
// The vertical viewing angle and the actual eye are applied in the shader.
export const bearings=1024
const pi=Math.PI
const bin=(a:number)=>Math.min(bearings,Math.max(0,Math.ceil((a/pi+.5)*bearings-.5)))
const phase=(u:number,v:number)=>Math.atan2(u,v)
export function* projectWindows(data:Campus,plants:Plant[],strip:WindowStrip,samples=strip.samples){
  const {a:left,b:right,height:glassHeight,depth:glassZ,frame,yaw,light,treeSplit}=strip
  const layers=treeSplit?4:3
  const count=samples*bearings
  const position=(i:number)=>left+i*(right-left)/(samples-1)
  let work=0
  const image=new Uint8Array(4*count*layers)
  const skyline=new Float32Array(count).fill(-Infinity)
  const front=new Float32Array(count).fill(Infinity)
  const line=new Float32Array(count*(layers-2)).fill(-Infinity)
  const east=light.x*Math.cos(yaw)-light.z*Math.sin(yaw)
  const north=light.x*Math.sin(yaw)+light.z*Math.cos(yaw)
  const x=new Float64Array(bearings),z=new Float64Array(bearings)
  for(let i=0;i<bearings;i++){
    const a=pi*((i+.5)/bearings-.5)
    x[i]=Math.sin(a)
    z[i]=Math.cos(a)
  }
  const record=(i:number,slope:number,range:number,strength:number)=>{
    const j=i*4
    // Keep the fractional elevation in alpha. A single channel moves
    // the canteen roof above the reflected sightline from the bridge.
    // Distance is non-zero for every hit, so it doubles as occupancy.
    const q=Math.round((255*256)*(.5+Math.atan(4*slope)/pi))
    image[j]=q>>8
    image[j+1]=Math.round(255*110/(110+range))
    image[j+2]=Math.round(255*strength)
    image[j+3]=q&255
  }
  for(const b of data.buildings){
    if(b.kind===strip.exclude||b.id===strip.exclude)continue
    const outline=b.plan[0].map(frame.local)
    for(let i=0;i<outline.length;i++){
      if((++work&15)===0)yield
      let [u,v]=outline[i],[r,t]=outline[(i+1)%outline.length]
      v-=glassZ;t-=glassZ
      if(v<1&&t<1)continue
      // Clip at the window before computing angles which straddle ±π.
      if(v<1){u+=(r-u)*(1-v)/(t-v);v=1}
      if(t<1){r+=(u-r)*(1-t)/(v-t);t=1}
      const du=r-u,dv=t-v,w=Math.hypot(du,dv)
      if(w<.001)continue
      for(let k=0;k<samples;k++){
        const start=u-position(k)
        const a=bin(phase(start,v)),end=bin(phase(start+du,t))
        const det=start*dv-v*du
        const lit=Math.max(0,(du*north-dv*east)*Math.sign(det)/w)
        for(let j=Math.min(a,end);j<Math.max(a,end);j++){
          const d=det/(x[j]*dv-z[j]*du)
          if(d<1||d>1200)continue
          const at=k*bearings+j,h=(b.height-glassHeight)/d
          if(h>skyline[at]){
            skyline[at]=h
            record(at,h,d,lit)
          }
          if(d<front[at]){
            front[at]=d
            record(at+count,h,d,lit)
          }
        }
      }
    }
  }
  for(const plant of plants){
    if(strip.separateTrees?.has(plant))continue
    const [px,pz,height]=plant
    if((++work&63)===0)yield
    const [centre,normal]=frame.local([px,pz])
    const ahead=normal-glassZ,radius=height*.25
    if(ahead<radius||ahead>750||centre<left-750||centre>right+750)continue
    for(let k=0;k<samples;k++){
      const side=centre-position(k),d=Math.sqrt(side*side+ahead*ahead)
      if(d>750||d<4)continue
      // A high eye on the library can look below a distant crown and
      // still see leaves in the foreground. Keep the two depths apart.
      const row=k*bearings+(treeSplit&&d>treeSplit?count:0)
      const angle=phase(side,ahead),half=Math.asin(radius/d)
      const last=bin(angle+half)
      for(let j=bin(angle-half);j<last;j++){
        const off=(x[j]*ahead-z[j]*side)/radius
        const crown=Math.sqrt(Math.max(0,1-off*off))
        const h=(height*(.77+.23*crown)-glassHeight)/d,at=row+j
        if(h>line[at]){
          line[at]=h
          record(at+count*2,h,d,crown)
        }
      }
    }
  }
  const tex=new T.DataTexture(image,bearings,layers*samples)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.name=strip.name
  tex.needsUpdate=true
  return tex
}

// Project only in the vicinity of the glass. Release the GPU copy
// when travelling away and keep the small array for later re-entry.
export class WindowProfile {
  private subject:T.Sphere
  private surface:T.Plane
  readonly texture={value:null as T.DataTexture|null}
  pending=false
  private wanted=false
  private image?:T.DataTexture
  constructor(private data:Campus,private plants:Plant[],private strip:WindowStrip){
    const {frame,a,b,height,depth,radius,yaw,tilt}=strip
    this.subject=new T.Sphere(new T.Vector3(...frame.p((a+b)*.5,height,depth)),radius)
    const normal=new T.Vector3(Math.sin(yaw),tilt,Math.cos(yaw)).normalize()
    this.surface=new T.Plane().setFromNormalAndCoplanarPoint(normal,this.subject.center)
  }
  detail(camera:T.PerspectiveCamera,frustum:T.Frustum,changed:()=>void,enabled=true){
    const d=camera.position.distanceToSquared(this.subject.center)
    if(!enabled||d>445*445){
      this.wanted=false
      if(this.texture.value){
        this.texture.value.dispose()
        this.texture.value=null
      }
      return
    }
    if(this.texture.value)return
    if(d>300*300||camera.position.y>58||this.surface.distanceToPoint(camera.position)<.2||!frustum.intersectsSphere(this.subject))return
    this.wanted=true
    if(this.pending)return
    if(this.image){
      this.image.needsUpdate=true
      this.texture.value=this.image
      return
    }
    this.pending=true
    const steps=projectWindows(this.data,this.plants,this.strip)
    const run=()=>{
      if(!this.wanted){this.pending=false;return}
      const end=performance.now()+4
      do{
        const step=steps.next()
        if(step.done){
          this.pending=false
          this.texture.value=this.image=step.value
          changed()
          return
        }
      }while(performance.now()<end)
      setTimeout(run,0)
    }
    run()
  }
}
