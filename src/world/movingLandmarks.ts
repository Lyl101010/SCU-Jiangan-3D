import * as T from 'three'
import type {SampleCoverage} from './sampleCoverage'
import {MovingFaces,IndexStream,writeVisible} from './frustumRuns'

interface Selection {
  select(frustum:T.Frustum,samples?:SampleCoverage):boolean
  restore():void
}

class Boxes implements Selection {
  private transforms:IndexStream
  private tints:IndexStream
  private bounds:Float32Array
  private source:Float32Array
  private samples?:SampleCoverage
  constructor(private mesh:T.InstancedMesh){
    const pose=mesh.instanceMatrix,paint=mesh.instanceColor!
    const a=this.source=(pose.array as Float32Array).slice()
    this.transforms=new IndexStream(a,pose)
    this.tints=new IndexStream((paint.array as Float32Array).slice(),paint)
    const b=this.bounds=new Float32Array(mesh.count*6)
    // Only the shared unit cube. For each axis take the extent of the
    // three rotated and scaled basis vectors, padded by ten centimetres.
    for(let i=0,j=0;i<a.length;i+=16,j+=6){
      for(let k=0;k<3;k++){
        const p=i+k
        const r=(Math.abs(a[p])+Math.abs(a[p+4])+Math.abs(a[p+8]))*.5+.1
        b[j+k]=a[p+12]-r
        b[j+k+3]=a[p+12]+r
      }
    }
  }
  append(first:number,end:number){
    if(!this.samples){this.write(first,end);return}
    // Read from the original transforms. The output may already contain
    // a different compacted prefix from a previous camera.
    for(let i=first;i<end;i++){
      if(!this.samples.emptyBox(this.source,16*i))continue
      if(i>first)this.write(first,i)
      first=i+1
    }
    if(first<end)this.write(first,end)
  }
  private write(first:number,end:number){
    this.transforms.append(first*16,end*16)
    this.tints.append(first*3,end*3)
  }
  select(frustum:T.Frustum,samples?:SampleCoverage){
    this.transforms.begin()
    this.tints.begin()
    this.samples=samples
    writeVisible(frustum,this.bounds,this)
    this.samples=undefined
    this.tints.finish()
    this.mesh.count=this.transforms.finish()/16
    return this.mesh.count>0
  }
  restore(){
    this.transforms.restore()
    this.tints.restore()
    this.mesh.count=this.bounds.length/6
  }
}

interface Item {
  mesh:T.Mesh
  selection?:Selection
  patch?:boolean
}

/** Trim the fixed world-space batches of the coarse landmarks while the
 * software camera moves. Allocate copies only on first use.
 * The coarse palms are rigid in the motion shader only. Do not trim
 * displaced or animated vertices, signage or the detailed model. */
export class MovingLandmarks {
  private groups:{root:T.Group;items:Item[]}[]=[]
  constructor(roots:T.Group[]){
    const identity=new T.Matrix4()
    for(const root of roots){
      const items:Item[]=[]
      root.updateMatrixWorld(true)
      for(const mesh of root.children){
        if(!(mesh instanceof T.Mesh)||!mesh.visible||!mesh.frustumCulled||
          mesh.userData.stationary||!mesh.matrixWorld.equals(identity))continue
        const g=mesh.geometry
        if(mesh instanceof T.InstancedMesh){
          if(!mesh.userData.fixedBoxes||mesh.count<8||!mesh.instanceColor||
            mesh.count!==mesh.instanceMatrix.count||mesh.count!==mesh.instanceColor.count)continue
        }else{
          if(!(mesh.userData.fixedSurface||mesh.userData.motionFronds)||!g.index||
            g.groups.length||g.drawRange.start||g.drawRange.count!==Infinity)continue
          if(g.index.count<144){
            // Small planted strips are complete meshes. Keep them out
            // of the mutable buffer path, including when fully visible.
            if(mesh.userData.fixedSurface&&mesh.name==='grass')items.push({mesh,patch:true})
            continue
          }
        }
        if(mesh instanceof T.InstancedMesh){
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
        }else g.index!.setUsage(T.DynamicDrawUsage)
        items.push({mesh})
      }
      if(items.length)this.groups.push({root,items})
    }
  }
  select(frustum:T.Frustum,samples?:SampleCoverage){
    for(const {root,items} of this.groups){
      if(!root.visible)continue
      for(const item of items){
        const m=item.mesh
        if(item.patch){
          m.visible=!samples||samples.touchesPatch(frustum,m.geometry)
          continue
        }
        const whole=m instanceof T.InstancedMesh?m:m.geometry
        if(!whole.boundingSphere)whole.computeBoundingSphere()
        // Avoid scanning entire crowns up close. A quarter-metre
        // leaflet cluster already spans a pixel at this resolution.
        if(m.userData.motionFronds&&(!samples||samples.spansPixel(whole.boundingSphere!,.25))){
          item.selection?.restore()
          m.visible=true
          continue
        }
        const {center,radius}=whole.boundingSphere!
        let inside=true,visible=true
        for(const plane of frustum.planes){
          const d=plane.distanceToPoint(center)
          if(d< -radius-.1){visible=false;break}
          if(d<radius+.1)inside=false
        }
        if(visible){
          if(inside&&!samples)item.selection?.restore()
          else{
            const partial=item.selection??=(m instanceof T.InstancedMesh?new Boxes(m):new MovingFaces(m.geometry))
            visible=partial.select(frustum,samples)
          }
        }
        m.visible=visible
      }
    }
  }
  restore(){
    for(const {items} of this.groups)for(const item of items){
      item.selection?.restore()
      item.mesh.visible=true
    }
  }
}
