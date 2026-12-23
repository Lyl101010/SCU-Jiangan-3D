import assert from 'node:assert/strict'
import * as T from 'three'
import {SampleCoverage} from '../src/world/sampleCoverage'
import {IndexStream} from '../src/world/frustumRuns'

export function checkCoverage(){
  const samples=new SampleCoverage(false),vp=new T.Matrix4()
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
  // A narrow diagonal y=x+.4 misses every centre but crosses both axes.
  // Move it onto y=x, approach the eye and reverse its winding in place.
  const fine=new SampleCoverage().prepare(camera.projectionMatrix,width,height,fy)
  for(const ArrayType of [Uint16Array,Uint32Array]){
    const ids=new ArrayType([0,1,2,2,1,3])
    const target=new T.BufferAttribute(ids.slice(),1)
    const stream=new IndexStream(ids,target)
    for(const [dy,depth,expect] of [[.4,500,0],[0,500,6],[.4,5,6],[.4,500,0],[.04,500,6]]){
      const points=new Float32Array([
        ...point(8.25,8.25+dy,depth),...point(11.75,11.75+dy,depth),
        ...point(8.25,8.29+dy,depth),...point(11.75,11.79+dy,depth)
      ])
      stream.begin();stream.append(0,6)
      assert.equal(stream.finish(fine,points),expect)
      stream.restore()
      assert.deepEqual(target.array,ids)
    }
  }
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
  checkSmallFaces()
  console.log('Oriented boxes:',80*128,'checked,',rejectedBoxes,'outside sample coverage.')
  console.log('Software sample coverage:',total,'projected,',kept,'retained, 16/32-bit restoration OK.')
}

// Independent reference. Intersect a projected polygon with each guarded
// pixel square by clipping it in X and Y, without evaluating triangle edges
// at sample points. All corners use at least this common margin.
type XY=[number,number]
function clip(poly:XY[],axis:0|1,value:number,sign:1|-1){
  const out:XY[]=[]
  if(!poly.length)return out
  let a=poly[poly.length-1]
  for(const b of poly){
    const da=(a[axis]-value)*sign,db=(b[axis]-value)*sign
    if((da<0)!==(db<0)){
      const f=da/(da-db)
      out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])])
    }
    if(db>=0)out.push(b)
    a=b
  }
  return out
}

function touches(poly:XY[],width:number,height:number,guard:number){
  const x=poly.map(p=>p[0]),y=poly.map(p=>p[1])
  const lo=Math.max(0,Math.ceil(Math.min(...y)-guard)),hi=Math.min(height-1,Math.floor(Math.max(...y)+guard))
  const left=Math.max(0,Math.ceil(Math.min(...x)-guard)),right=Math.min(width-1,Math.floor(Math.max(...x)+guard))
  for(let j=lo;j<=hi;j++){
    const strip=clip(clip(poly,1,j-guard,1),1,j+guard,-1)
    if(!strip.length)continue
    for(let i=left;i<=right;i++){
      if(clip(clip(strip,0,i-guard,1),0,i+guard,-1).length)return true
    }
  }
  return false
}

function checkSmallFaces(){
  const rect=new SampleCoverage(false),edges=new SampleCoverage()
  const camera=new T.PerspectiveCamera(48,1,.13,4600)
  const vp=new T.Matrix4(),point=new T.Vector3(),v=new T.Vector4()
  let seed=59177,original=0,kept=0,required=0,extra=0,protectedCount=0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  for(const [w,h] of [[529,330],[315,687],[1633,267],[298,1457],[3000,599]]){
    camera.aspect=w/h
    for(let frame=0;frame<10;frame++){
      const n=420
      camera.position.set(1800*random()-900,550*random(),1600*random()-800)
      camera.rotation.set(-1.6*random(),6*random(),.4*random())
      camera.fov=18+64*random()
      camera.updateMatrixWorld();camera.updateProjectionMatrix()
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      const {elements:p}=camera.projectionMatrix
      const points=new Float32Array(n*9),needed=new Set<number>(),protectedIds=new Set<number>()
      const indices=frame%2?new Uint32Array(n*3):new Uint16Array(n*3)
      for(let i=0;i<n;i++){
        const x=random()*w-.5,y=random()*h-.5,d=10**(.12+3.37*random())
        const a=random()*Math.PI*2,c=Math.cos(a),s=Math.sin(a)
        const length=1+random()*6,thickness=i%7===0?0:random()**3*1.2
        let guard=Infinity,near=false,invalid=false
        const polygon:XY[]=[]
        for(let j=0;j<3;j++){
          const k=i*3+j
          indices[k]=k
          const along=j===0?0:j===1?length:random()*length,side=j===2?(i%2?1:-1)*thickness:0
          const u=x+c*along-s*side,vv=y+s*along+c*side,z=d*(.9+.2*random())
          point.set(((u+.5)*2/w-1)*z/p[0],((vv+.5)*2/h-1)*z/p[5],-z)
          point.applyMatrix4(camera.matrixWorld).toArray(points,k*3)
          v.set(points[k*3],points[k*3+1],points[k*3+2],1).applyMatrix4(vp)
          const X=(1+v.x/v.w)*w*.5-.5,Y=(1+v.y/v.w)*h*.5-.5
          const margin=.04+.0015*h*p[5]/v.w
          near||=v.w<2
          invalid||=margin>.077||X>=2047||Y>=2047
          polygon.push([X,Y])
          guard=Math.min(guard,margin)
        }
        if(near||touches(polygon,w,h,guard))needed.add(i*3)
        if(invalid)protectedIds.add(i*3)
      }
      const reference=indices.slice(),old=rect.prepare(vp,w,h,p[5]).compact(reference,reference.length,points)
      const count=edges.prepare(vp,w,h,p[5]).compact(indices,indices.length,points)
      const allowed=new Set<number>()
      for(let i=0;i<old;i+=3){
        const k=reference[i]
        allowed.add(k)
        if(protectedIds.has(k)){needed.add(k);protectedCount++}
      }
      required+=needed.size
      for(let i=0;i<count;i+=3){
        const k=indices[i]
        assert(allowed.has(k)&&indices[i+1]===k+1&&indices[i+2]===k+2)
        if(i)assert(indices[i-3]<k)
        needed.delete(k)
      }
      assert.equal(needed.size,0,'guarded sample lost')
      assert(count<=old)
      original+=n;kept+=count/3;extra+=(old-count)/3
    }
  }
  assert(extra>200&&required>1000&&protectedCount>1000)
  console.log('Thin faces',original,'tested,',kept,'kept,',extra,'additional misses,',required,'required,',protectedCount,'protected')
}
