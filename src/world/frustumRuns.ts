import * as T from 'three'
import {doorGroundLayer} from './doorMirror'
import type { SampleCoverage } from './sampleCoverage'

type Indices=Uint16Array|Uint32Array
const stride=12*3

/** Reuse both buffers if the ordered source spans are identical. After
 * the first mismatch, copy all remaining spans, even for an unchanged
 * output length. Prefix-only removal needs a shorter draw range only. */
export class IndexStream {
  private spans:number[]=[]
  private next=0
  private length=0
  private dirty=false
  constructor(private source:Indices|Float32Array,private target:T.BufferAttribute){
    // Constructed from a complete clone of the source.
    this.spans=[0,source.length]
  }
  get queued(){return this.length}
  begin(){
    this.next=0;this.length=0;this.dirty=false
  }
  append(start:number,end:number){
    if(this.dirty||this.spans[this.next]!==start||this.spans[this.next+1]!==end){
      this.dirty=true
      this.target.array.set(this.source.subarray(start,end),this.length)
      this.spans[this.next]=start;this.spans[this.next+1]=end
    }
    this.next+=2;this.length+=end-start
  }
  finish(samples?:SampleCoverage,positions?:Float32Array){
    this.spans.length=this.next
    if(samples&&positions){
      const count=samples.compact(this.target.array as Indices,this.length,positions)
      if(count<this.length){
        // Even identical runs must come from the original on the next draw.
        this.spans.length=0
        this.dirty=true
        this.length=count
      }
    }
    if(this.dirty&&this.length){
      const target=this.target
      target.clearUpdateRanges()
      target.addUpdateRange(0,this.length)
      target.needsUpdate=true
    }
    return this.length
  }
  restore(){
    this.begin();this.append(0,this.source.length);this.finish()
  }
}

/** Batch an ordered index stream into small consecutive runs. Do not sort
 * the faces: overlapping pavement and trim must keep their original order.
 * Positions are campus coordinates. An expanded bound also covers rounding
 * at a frustum edge. */
export class FrustumRuns {
  private bounds:Float32Array
  constructor(source:Indices,pos:Float32Array,private start=0,private end=source.length,pad=.1){
    this.bounds=new Float32Array(6*Math.ceil((end-start)/stride))
    let slot=0
    for(let i=start;i<end;i+=stride){
      let x=Infinity,y=x,z=x,u=-x,v=u,w=u
      const stop=Math.min(i+stride,end)
      for(let j=i;j<stop;j++){
        const k=source[j]*3,a=pos[k],b=pos[k+1],c=pos[k+2]
        x=Math.min(x,a);u=Math.max(u,a)
        y=Math.min(y,b);v=Math.max(v,b)
        z=Math.min(z,c);w=Math.max(w,c)
      }
      const bb=this.bounds
      bb[slot++]=x-pad;bb[slot++]=y-.1;bb[slot++]=z-pad
      bb[slot++]=u+pad;bb[slot++]=v+.1;bb[slot++]=w+pad
    }
  }
  write(frustum:T.Frustum,stream:IndexStream){
    writeVisible(frustum,this.bounds,stream,this.start,this.end,stride)
  }
}

/** Extents are minXYZ, maxXYZ. Feed consecutive runs to the index stream
 * or to matching matrix and colour streams in the original draw order. */
export function writeVisible(frustum:T.Frustum,a:Float32Array,stream:Pick<IndexStream,'append'>,
                             start=0,end=a.length/6,step=1){
  let open=-1
  for(let i=start,j=0;i<end;i+=step,j+=6){
    let visible=true
    for(const plane of frustum.planes){
      const n=plane.normal
      const d=n.x*a[j+(n.x>=0?3:0)]+n.y*a[j+(n.y>=0?4:1)]+n.z*a[j+(n.z>=0?5:2)]
      if(d+plane.constant<0){visible=false;break}
    }
    if(visible){
      if(open<0)open=i
    }else if(open>=0){
      stream.append(open,i)
      open=-1
    }
  }
  if(open>=0)stream.append(open,end)
}

export class MovingFaces {
  private stream:IndexStream
  private runs:FrustumRuns
  constructor(readonly geometry:T.BufferGeometry){
    const g=this.geometry,index=g.index!,full=index.array.slice() as Uint16Array|Uint32Array
    this.stream=new IndexStream(full,index)
    this.runs=new FrustumRuns(full,g.attributes.position.array as Float32Array,0,full.length,.1+(g.userData.lateralMargin||0))
  }
  select(frustum:T.Frustum,samples?:SampleCoverage){
    this.stream.begin()
    this.runs.write(frustum,this.stream)
    // Screen coverage for an expanded stripe can extend beyond its source.
    const g=this.geometry
    const n=this.stream.finish(g.userData.lateralMargin?undefined:samples,g.attributes.position.array as Float32Array)
    this.geometry.setDrawRange(0,n)
    return n>0
  }
  restore(){
    this.stream.restore()
    this.geometry.setDrawRange(0,Infinity)
  }
}

class SurfaceFaces extends MovingFaces {
  constructor(readonly mesh:T.Mesh,geometry:T.BufferGeometry){super(geometry)}
}

/** Temporary compact index lists for static surfaces in the moving pass.
 * These are built only for large, world-space, non-instanced meshes. */
export class MovingSurfaces {
  private pieces:SurfaceFaces[]=[]
  private small:{mesh:T.Mesh;box:T.Box3}[]=[]
  private hidden:T.Mesh[]=[]
  constructor(readonly group:T.Group){
    group.updateMatrixWorld(true)
    const identity=new T.Matrix4()
    group.traverse(m=>{
      if(!(m instanceof T.Mesh)||m instanceof T.InstancedMesh||m.userData.stationary||!m.matrixWorld.equals(identity))return
      const g=m.geometry
      // A small apron can have a large bounding sphere but cover no
      // pixels. Limit whole-mesh tests to fixed, camera-only paving.
      if(m.visible&&(m.layers.mask&~(1<<doorGroundLayer))===2&&m.material instanceof T.MeshStandardMaterial&&
        m.material.name.startsWith('floor-')&&g.index&&g.index.count<540&&!g.groups.length&&
        g.attributes.position instanceof T.BufferAttribute&&g.attributes.position.itemSize===3&&
        g.drawRange.start===0&&g.drawRange.count===Infinity){
        const box=new T.Box3().setFromBufferAttribute(g.attributes.position).expandByScalar(.1)
        this.small.push({mesh:m,box})
      }
      this.add(m,g)
    })
  }
  private add(mesh:T.Mesh,geometry:T.BufferGeometry){
    const index=geometry.index
    if(!index||index.count<540||geometry.groups.length||geometry.drawRange.count!==Infinity)return
    index.setUsage(T.DynamicDrawUsage)
    this.pieces.push(new SurfaceFaces(mesh,geometry))
  }
  replace(mesh:T.Mesh,geometry:T.BufferGeometry){
    this.showHidden()
    this.small=this.small.filter(p=>p.mesh!==mesh)
    this.pieces=this.pieces.filter(p=>p.mesh!==mesh)
    this.add(mesh,geometry)
  }
  select(frustum:T.Frustum,samples?:SampleCoverage){
    this.showHidden()
    for(const p of this.pieces){
      // Three still binds a material and submits a draw for a zero
      // drawRange. Skip only this pass's empty, independently visible
      // leaves. A culled parent can have children inside the viewport.
      const m=p.mesh
      if(!p.select(frustum,samples)&&m.visible&&!m.children.length&&m.geometry===p.geometry){
        m.visible=false
        this.hidden.push(m)
      }
    }
    if(!samples)return
    for(const {mesh,box} of this.small){
      if(!mesh.visible)continue
      const g=mesh.geometry
      if(!frustum.intersectsBox(box)||!samples.touchesPatch(frustum,g)){
        mesh.visible=false
        this.hidden.push(mesh)
      }
    }
  }
  private showHidden(){
    for(const mesh of this.hidden)mesh.visible=true
    this.hidden.length=0
  }
  restore(){
    this.showHidden()
    for(const p of this.pieces)p.restore()
  }
}
