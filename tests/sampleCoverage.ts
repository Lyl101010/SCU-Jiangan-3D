import assert from 'node:assert/strict'
import * as T from 'three'
import {MovingLandmarks} from '../src/world/movingLandmarks'
import {SampleCoverage} from '../src/world/sampleCoverage'
import {IndexStream,MovingSurfaces} from '../src/world/frustumRuns'

export function checkCoverage(){
  const samples=new SampleCoverage(),vp=new T.Matrix4()
  const camera=new T.PerspectiveCamera(60,1,.1,5000)
  const width=529,height=330
  camera.aspect=width/height
  camera.updateProjectionMatrix()
  const [fx,fy]=[camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]]
  const point=(u:number,v:number,d=500)=>[(u*2/width-1)*d/fx,(v*2/height-1)*d/fy,-d]
  const p=new Float32Array([
    ...point(10,12),...point(10.19,14),...point(10.1,16), // X gap
    ...point(48.48,13),...point(50.6,15),...point(51,13), // visible
    ...point(60,4.1),...point(90,4.1),...point(70,4.2), // Y gap
    ...point(10.46,12),...point(10.46,14),...point(10.46,16), // margin
    ...point(10,12),...point(10.19,14),...point(10.1,16,1), // eye
    ...point(-90,12),...point(-11,14),...point(.31,16) // outside
  ])
  samples.prepare(camera.projectionMatrix,width,height,fy)
  for(const ArrayType of [Uint16Array,Uint32Array]){
    const source=ArrayType.from({length:18},(_,i)=>i)
    const target=new T.BufferAttribute(source.slice(),1)
    const stream=new IndexStream(source,target)
    const draw=(end:number,pixels=true)=>{
      stream.begin();stream.append(0,end)
      const n=stream.finish(pixels?samples:undefined,p)
      return Array.from(target.array.slice(0,n))
    }
    for(let i=0;i<3;i++){
      assert.deepEqual(draw(18),[3,4,5,9,10,11,12,13,14])
      assert.deepEqual(draw(3),[])
      assert.deepEqual(draw(3,false),[0,1,2])
      assert.deepEqual(draw(12),[3,4,5,9,10,11])
      stream.restore()
      assert.deepEqual(target.array,source)
    }
  }
  // Small paved areas use the same guard without compacting their own
  // indices. No hidden state may survive a camera change or still draw.
  const group=new T.Group()
  const plot=(ids:number[])=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setIndex(ids)
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({name:'floor-test'}))
    mesh.layers.set(1)
    group.add(mesh)
    return mesh
  }
  const empty=plot([0,1,2]),hit=plot([0,1,2,3,4,5]),margin=plot([9,10,11])
  const untouched=plot([0,1,2]),invisible=plot([0,1,2])
  untouched.layers.enable(0)
  invisible.visible=false
  const view=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const small=new MovingSurfaces(group)
  const index=hit.geometry.index!,copy=index.array.slice()
  for(const turn of [0,1]){
    small.select(view,samples)
    assert.ok(!empty.visible&&hit.visible&&margin.visible&&untouched.visible&&!invisible.visible)
    assert.deepEqual(index.array,copy)
    assert.equal(index.version,0)
    if(turn)small.restore()
    else small.select(view)
    assert.ok(empty.visible&&hit.visible&&margin.visible&&untouched.visible&&!invisible.visible)
  }
  // Two disconnected strips touch the bounding box of the viewport.
  // Both include a vertex behind the eye. No triangle enters the view.
  const strips=new T.Group(),patch=new T.BufferGeometry()
  const corners=new Float32Array([-6,0,1,-6,1,-3,-5,0,-3,6,0,1,6,1,-3,5,0,-3])
  patch.setAttribute('position',new T.BufferAttribute(corners,3))
  patch.setIndex([0,1,2,3,4,5])
  const lawn=new T.Mesh(patch,new T.MeshStandardMaterial())
  lawn.name='grass';lawn.userData.fixedSurface=true
  strips.add(lawn)
  const clip=new MovingLandmarks([strips])
  assert.ok(samples.touches(patch.index!.array as Uint16Array,corners))
  assert.ok(!samples.touchesPatch(view,patch))
  clip.select(view,samples)
  assert.equal(lawn.visible,false)
  clip.restore()
  assert.ok(lawn.visible)
  const crossed=patch.clone()
  crossed.setIndex([0,1,5])
  assert.ok(samples.touchesPatch(view,crossed))
  const sideways=camera.clone()
  sideways.lookAt(6,0,-2);sideways.updateMatrixWorld()
  const sideView=new T.Frustum().setFromProjectionMatrix(vp.multiplyMatrices(sideways.projectionMatrix,sideways.matrixWorldInverse))
  clip.select(sideView,samples.prepare(vp,width,height,fy))
  assert.ok(lawn.visible)
  assert.equal(patch.index!.version,0)
  // Independent bounding-box reference. The streaming output must contain
  // every footprint that touches a sample. Check order, changes in camera,
  // near clipping and re-use of a single cache across unrelated buffers.
  let seed=863,kept=0,total=0,rejectedBoxes=0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const vec=new T.Vector4()
  for(const [w,h] of [[529,330],[315,687],[512,341],[1039,693]]){
    camera.aspect=w/h
    for(let frame=0;frame<20;frame++){
      camera.position.set(random()*1800-900,random()*920,random()*1400-700)
      camera.lookAt(random()*50,0,random()*50)
      camera.fov=12+random()*62
      camera.updateMatrixWorld();camera.updateProjectionMatrix()
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      samples.prepare(vp,w,h,camera.projectionMatrix.elements[5])
      const points=new Float32Array(640*9),ids=new Uint32Array(640*3)
      const required=new Set<number>()
      for(let i=0;i<ids.length;i+=3){
        const x=random()*2000-1000,y=random()*100,z=random()*1600-800
        const span=10**(random()*4-2)
        let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,near=false
        for(let j=i;j<i+3;j++){
          ids[j]=j
          const k=3*j
          points[k]=x+random()*span;points[k+1]=y+random()*span;points[k+2]=z+random()*span
          vec.set(points[k],points[k+1],points[k+2],1).applyMatrix4(vp)
          if(vec.w<2)near=true
          const a=(1+vec.x/vec.w)*w*.5-.5,b=(1+vec.y/vec.w)*h*.5-.5
          left=Math.min(left,a);right=Math.max(right,a);top=Math.min(top,b);bottom=Math.max(bottom,b)
        }
        if(near||Math.ceil(Math.max(0,left))<=Math.floor(Math.min(w-1,right))&&
                 Math.ceil(Math.max(0,top))<=Math.floor(Math.min(h-1,bottom)))required.add(i)
      }
      for(let i=0;i<ids.length;i+=24){
        const part=ids.subarray(i,i+24),before=part.slice()
        const hit=samples.touches(part,points)
        assert.deepEqual(part,before)
        assert.equal(hit,samples.compact(before,before.length,points)>0)
      }
      const n=samples.compact(ids,ids.length,points)
      for(let i=0;i<n;i+=3){
        assert(i===0||ids[i]>ids[i-1])
        assert(ids[i]%3===0&&ids[i+1]===ids[i]+1&&ids[i+2]===ids[i]+2)
        required.delete(ids[i])
      }
      assert.equal(required.size,0)
      kept+=n/3;total+=ids.length/3
      // A second oracle transforms all eight corners explicitly. The CPU
      // fast path uses only the centre and oriented half-axis lengths.
      const triangleSeed=seed
      const axes=new T.Matrix4(),scale=new T.Vector3(),q=new T.Quaternion()
      const pos=new T.Vector3(),rotation=new T.Euler(),matrix=new Float32Array(32)
      for(let n=0;n<128;n++){
        const size=10**(random()*3-1)
        pos.set(random()*2000-1000,random()*100,random()*1600-800)
        scale.set(size*(random()-.5),random()*size*2,random()*size)
        q.setFromEuler(rotation.set(random(),random()*6,random()))
        axes.compose(pos,q,scale).toArray(matrix,16)
        axes.fromArray(matrix,16)
        let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,near=false
        for(let j=0;j<8;j++){
          vec.set((j&1) ? .5:-.5,(j&2) ? .5:-.5,(j&4) ? .5:-.5,1).applyMatrix4(axes).applyMatrix4(vp)
          if(vec.w<2)near=true
          const a=(1+vec.x/vec.w)*w*.5-.5,b=(1+vec.y/vec.w)*h*.5-.5
          left=Math.min(left,a);right=Math.max(right,a);top=Math.min(top,b);bottom=Math.max(bottom,b)
        }
        const required=near||Math.ceil(Math.max(0,left))<=Math.floor(Math.min(w-1,right))&&
          Math.ceil(Math.max(0,top))<=Math.floor(Math.min(h-1,bottom))
        const empty=samples.emptyBox(matrix,16)
        assert(!empty||!required,'lost an oriented box')
        if(empty)rejectedBoxes++
      }
      seed=triangleSeed
    }
  }
  assert(kept>0&&kept<total*.9)
  assert(rejectedBoxes>0&&rejectedBoxes<80*128)
  console.log('Oriented boxes:',80*128,'checked,',rejectedBoxes,'outside sample coverage.')
  console.log('Software sample coverage:',total,'projected,',kept,'retained, 16/32-bit restoration OK.')
}
