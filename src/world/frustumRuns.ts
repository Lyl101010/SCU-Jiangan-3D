import * as T from 'three'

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
  constructor(private source:Indices,private target:T.BufferAttribute){
    // Constructed from a complete clone of the source.
    this.spans=[0,source.length]
  }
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
  finish(){
    this.spans.length=this.next
    if(this.dirty){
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
  constructor(source:Indices,pos:Float32Array,private start=0,private end=source.length){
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
      bb[slot++]=x-.1;bb[slot++]=y-.1;bb[slot++]=z-.1
      bb[slot++]=u+.1;bb[slot++]=v+.1;bb[slot++]=w+.1
    }
  }
  write(frustum:T.Frustum,stream:IndexStream){
    const a=this.bounds
    let open=-1
    for(let i=this.start,j=0;i<this.end;i+=stride,j+=6){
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
    if(open>=0)stream.append(open,this.end)
  }
}

type Piece={geometry:T.BufferGeometry;stream:IndexStream;runs:FrustumRuns}

/** Temporary compact index lists for static surfaces in the moving pass.
 * These are built only for large, world-space, non-instanced meshes. */
export class MovingSurfaces {
  private pieces:Piece[]=[]
  constructor(group:T.Group){
    group.updateMatrixWorld(true)
    const identity=new T.Matrix4()
    group.traverse(m=>{
      if(!(m instanceof T.Mesh)||m instanceof T.InstancedMesh||m.userData.stationary||!m.matrixWorld.equals(identity))return
      this.add(m.geometry)
    })
  }
  private add(geometry:T.BufferGeometry){
    const index=geometry.index
    if(!index||index.count<540||geometry.groups.length||geometry.drawRange.count!==Infinity)return
    const full=index.array.slice() as Indices
    index.setUsage(T.DynamicDrawUsage)
    const runs=new FrustumRuns(full,geometry.attributes.position.array as Float32Array)
    this.pieces.push({geometry,stream:new IndexStream(full,index),runs})
  }
  replace(old:T.BufferGeometry,geometry:T.BufferGeometry){
    this.pieces=this.pieces.filter(p=>p.geometry!==old)
    this.add(geometry)
  }
  select(frustum:T.Frustum){
    for(const p of this.pieces){
      const {geometry,stream,runs}=p
      stream.begin()
      runs.write(frustum,stream)
      geometry.setDrawRange(0,stream.finish())
    }
  }
  restore(){
    for(const p of this.pieces){
      p.stream.restore()
      p.geometry.setDrawRange(0,Infinity)
    }
  }
}
