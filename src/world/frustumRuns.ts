import * as T from 'three'
import type { Occlusion } from './occlusion'

type Indices=Uint16Array|Uint32Array
const stride=12*3

/** Batch an ordered index stream into small consecutive runs. Do not sort
 * the faces: overlapping pavement and trim must keep their original order.
 * Positions are campus coordinates. An expanded bound also covers rounding
 * at a frustum edge. */
export class FrustumRuns {
  private bounds:Float32Array
  constructor(private source:Indices,pos:Float32Array,private start=0,private end=source.length){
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
  write(frustum:T.Frustum,output:Indices,offset:number,cover?:Occlusion){
    const a=this.bounds
    let open=-1
    for(let i=this.start,j=0;i<this.end;i+=stride,j+=6){
      let visible=true
      for(const plane of frustum.planes){
        const n=plane.normal
        const d=n.x*a[j+(n.x>=0?3:0)]+n.y*a[j+(n.y>=0?4:1)]+n.z*a[j+(n.z>=0?5:2)]
        if(d+plane.constant<0){visible=false;break}
      }
      if(visible&&(!cover?.count||!cover.hidden(a,j))){
        if(open<0)open=i
      }else if(open>=0){
        output.set(this.source.subarray(open,i),offset)
        offset+=i-open;open=-1
      }
    }
    if(open>=0){
      output.set(this.source.subarray(open,this.end),offset)
      offset+=this.end-open
    }
    return offset
  }
}

type Piece={owner:T.Group;geometry:T.BufferGeometry;index:T.BufferAttribute;full:Indices;runs:FrustumRuns;altered:boolean}

/** Temporary compact index lists for static surfaces in the moving pass.
 * These are built only for large, world-space, non-instanced meshes. */
export class MovingSurfaces {
  private pieces:Piece[]=[]
  constructor(group:T.Group){this.add(group)}
  add(group:T.Group){
    group.updateMatrixWorld(true)
    const identity=new T.Matrix4()
    group.traverse(m=>{
      if(!(m instanceof T.Mesh)||m instanceof T.InstancedMesh||m.userData.stationary||!m.matrixWorld.equals(identity))return
      const geometry=m.geometry as T.BufferGeometry,index=geometry.index
      if(!index||index.count<540||geometry.groups.length||geometry.drawRange.count!==Infinity)return
      const full=index.array.slice() as Indices
      index.setUsage(T.DynamicDrawUsage)
      const runs=new FrustumRuns(full,geometry.attributes.position.array as Float32Array)
      this.pieces.push({owner:group,geometry,index,full,runs,altered:false})
    })
  }
  select(frustum:T.Frustum,cover?:Occlusion){
    for(const p of this.pieces){
      const {owner,geometry,index,full,runs}=p
      if(!owner.visible||geometry.boundingSphere&&!frustum.intersectsSphere(geometry.boundingSphere))continue
      const n=runs.write(frustum,index.array as Indices,0,cover)
      if(n===full.length&&!p.altered)continue
      geometry.setDrawRange(0,n)
      p.altered=true
      if(n){
        index.clearUpdateRanges()
        index.addUpdateRange(0,n)
        index.needsUpdate=true
      }
    }
  }
  restore(){
    for(const p of this.pieces)if(p.altered){
      p.index.array.set(p.full)
      p.index.clearUpdateRanges()
      p.index.needsUpdate=true
      p.geometry.setDrawRange(0,Infinity)
      p.altered=false
    }
  }
}
