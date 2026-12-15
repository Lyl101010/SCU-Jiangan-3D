import * as T from 'three'
import { Triangles } from '../core/geometry'
import type { Polygon, Vec } from '../core/types'
import type { Model, Surface } from '../model/api'

interface Range {
  coarse:T.Group
  bounds:T.Sphere
  first:number
  end:number
  far:boolean
}

function sq(a:Vec,b:Vec){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  return x*x+y*y+z*z
}

/** Run the original building recipes at their existing low level once, on
 * software drivers only. Keep every extruded footprint, courtyard and roof.
 * Eliminate fine trim only where it will be less than a pixel across. */
export class DistantBuildings implements Model {
  private shapes=new Triangles()
  private kind:number[]=[]
  private ranges:Range[]=[]
  private indices!:Uint16Array|Uint32Array
  private output!:T.BufferAttribute
  readonly mesh=new T.Mesh<T.BufferGeometry,T.ShaderMaterial>()
  constructor(material:T.ShaderMaterial){
    this.mesh.name='移动远景建筑'
    this.mesh.material=material
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.layers.set(1)
  }
  private paint(key?:Surface){
    const type=key==='lit'?3:key==='darkGlass'||key==='glass'?2:key==='grass'?4:key==='tile'||key==='asphalt'?0:1
    const n=this.shapes.positions.length/3
    while(this.kind.length<n)this.kind.push(type)
  }
  prism(plan:Polygon,y:number,h:number,c:number,key?:Surface){
    this.shapes.solid(plan,y,y+h,c)
    this.paint(key)
  }
  quad(a:Vec,b:Vec,c:Vec,d:Vec,tint:number,key?:Surface){
    const u=Math.max(sq(a,b),sq(d,c)),v=Math.max(sq(a,d),sq(b,c))
    // Narrow edge strips do not survive filtering beyond this distance.
    if(Math.min(u,v)<.16||u*v<.85)return
    this.shapes.quad(a,b,c,d,tint,.95)
    this.paint(key)
  }
  box([x,y,z]:Vec,[w,h,d]:Vec,tint:number,yaw=0,key?:Surface){
    if(w*d<.9&&h*w<.9&&h*d<.9)return
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const p=(u:number,j:number,v:number):Vec=>[x+u*w*c+v*d*s,y+j*h,z+v*d*c-u*w*s]
    const corner=(i:number)=>p(i&1 ? .5:-.5,i&2 ? .5:-.5,i&4 ? .5:-.5)
    const a=corner(0),b=corner(1),e=corner(4),f=corner(5)
    const A=corner(2),B=corner(3),E=corner(6),F=corner(7)
    if(w*h>.9&&Math.min(w,h)>.39){
      this.shapes.quad(e,f,F,E,tint,.89)
      this.shapes.quad(b,a,A,B,tint,.89)
    }
    if(d*h>.9&&Math.min(d,h)>.39){
      this.shapes.quad(f,b,B,F,tint,.89)
      this.shapes.quad(a,e,E,A,tint,.89)
    }
    if(w*d>.9&&Math.min(w,d)>.39){
      this.shapes.quad(E,F,B,A,tint)
      if(y-h*.5>.25)this.shapes.quad(a,b,f,e,tint)
    }
    this.paint(key)
  }
  cylinder([x,y,z]:Vec,r:number,h:number,c:number,key?:Surface,top=r){
    if(Math.max(r,top)<.5)return
    const at=(i:number,radius:number,j:number):Vec=>[x+radius*Math.cos(i*Math.PI/4),j,z-radius*Math.sin(i*Math.PI/4)]
    const hi=y+h/2,low=y-h/2
    for(let i=0;i<8;i++)this.shapes.quad(at(i,r,low),at(i+1,r,low),at(i+1,top,hi),at(i,top,hi),c,.87)
    if(top>.001)this.shapes.face([Array.from({length:8},(_,i)=>{const [u,,v]=at(i,top,hi);return [u,v]})],hi,c)
    this.paint(key)
  }
  beam(a:Vec,b:Vec,w:number,h:number,c:number,key?:Surface){
    if(Math.max(w,h)<.4)return
    const axis=new T.Vector3().fromArray(b).sub(new T.Vector3(...a)).normalize()
    const side=Math.abs(axis.y)>.999?new T.Vector3(0,0,1):new T.Vector3(-axis.z,0,axis.x).normalize()
    const up=side.clone().cross(axis)
    const p=(v:Vec,u:number,j:number):Vec=>new T.Vector3(...v).addScaledVector(up,j*h).addScaledVector(side,u*w).toArray()
    const s=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]] as const
    for(let i=0;i<4;i++){
      const [u,j]=s[i],[v,k]=s[(i+1)%4]
      this.quad(p(a,u,j),p(b,u,j),p(b,v,k),p(a,v,k),c,key)
    }
  }
  sign(){} // The original label textures stay with the near building.
  add(coarse:T.Group,build:(m:Model,detail:boolean)=>void){
    const g=this.shapes,first=g.indices.length,start=g.positions.length
    build(this,false)
    if(first===g.indices.length)return
    const bounds=new T.Box3(),v=new T.Vector3()
    for(let i=start;i<g.positions.length;i+=3)bounds.expandByPoint(v.fromArray(g.positions,i))
    this.ranges.push({coarse,bounds:bounds.getBoundingSphere(new T.Sphere()),first,end:g.indices.length,far:false})
  }
  finish(){
    const g=this.shapes.bake()
    g.deleteAttribute('uv')
    // Quantise the normal and square-root of linear RGB (retain dark trim).
    const {normal,color}=g.attributes
    g.setAttribute('normal',new T.Int8BufferAttribute(Int8Array.from(normal.array,x=>Math.round(x*127)),3,true))
    g.setAttribute('color',new T.Uint8BufferAttribute(Uint8Array.from(color.array,x=>Math.round(Math.sqrt(Math.min(1,x))*255)),3,true))
    g.setAttribute('kind',new T.Uint8BufferAttribute(this.kind,1))
    this.kind=[]
    this.shapes=new Triangles()
    this.indices=g.index!.array as Uint16Array|Uint32Array
    this.output=g.index!.clone().setUsage(T.DynamicDrawUsage)
    g.setIndex(this.output)
    g.setDrawRange(0,0)
    this.mesh.geometry=g
  }
  /** Copy only the selected index ranges. Every vertex stays GPU-resident. */
  select(camera:T.PerspectiveCamera,frustum:T.Frustum,height:number){
    const limit=Math.max(165,height*camera.projectionMatrix.elements[5]*.315)
    const a=this.output.array as Uint16Array|Uint32Array
    let n=0
    for(const r of this.ranges){
      const d=r.bounds.distanceToPoint(camera.position)
      r.far=d>limit*(r.far ? .9:1)
      r.coarse.visible=!r.far
      if(!r.far||!frustum.intersectsSphere(r.bounds))continue
      a.set(this.indices.subarray(r.first,r.end),n)
      n+=r.end-r.first
    }
    this.mesh.visible=n>0
    if(!n)return
    this.output.clearUpdateRanges()
    this.output.addUpdateRange(0,n)
    this.output.needsUpdate=true
    this.mesh.geometry.setDrawRange(0,n)
  }
  restore(){
    this.mesh.visible=false
    for(const r of this.ranges){r.coarse.visible=true;r.far=false}
  }
}
