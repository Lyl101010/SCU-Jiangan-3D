import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {homeView} from '../src/core/views'
import { neighborhood, Skyline, type Adjacent } from '../src/world/neighbor'
import { conditions,type Materials } from '../src/world/materials'
import { MovingSurfaces,FrustumRuns,IndexStream } from '../src/world/frustumRuns'
import {Batch} from '../src/model/batch'
import {MovingLandmarks} from '../src/world/movingLandmarks'
import {SampleCoverage} from '../src/world/sampleCoverage'
import {staticCheck} from './staticBuildings'
import { DistantBuildings } from '../src/world/distance'
import { westCourt } from '../src/model/westCourts'
import { library } from '../src/model/library'
import {signedArea} from '../src/core/geometry'
import type { Campus } from '../src/core/types'

export function checkDistance(data:Campus){
  skylineCheck()
  frustumCheck()
  landmarkCheck()
  staticCheck()
  const distant=new DistantBuildings(new T.ShaderMaterial())
  const main=new T.Group(),court=new T.Group(),small=new T.Group()
  const lib=data.buildings.find(b=>b.id==='w599647565')!
  const west=data.buildings.filter(b=>b.id==='w599573411'||b.id==='w599573412')
  distant.add(main,(m,d)=>library(m,lib,d))
  distant.add(court,(m,d)=>west.forEach(b=>westCourt(m,b,d)))
  distant.add(small,m=>m.box([0,3,0],[.17,.13,.06],0xfefefe))
  distant.finish()
  const camera=new T.PerspectiveCamera(45,1,.15,4000)
  const change=(x:number,y:number,z:number,u:number,v:number)=>{
    camera.position.set(x,y,z)
    camera.lookAt(u,0,v)
    camera.updateMatrixWorld()
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const samples=new SampleCoverage().prepare(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),330,330,camera.projectionMatrix.elements[5])
    assert.equal(distant.select(camera,frustum,330,samples),undefined,'small batches keep the original motion path')
  }
  const g=distant.mesh.geometry
  const {position,color,normal,kind}=g.attributes
  for(const attr of [color,normal,kind]){
    assert.equal(attr.count,position.count)
    assert.ok(Array.from(attr.array).every(Number.isFinite))
  }
  assert.ok(Array.from(position.array).every(Number.isFinite))
  assert.ok(kind.array.includes(3),'warm windows on distant buildings')
  assert.ok(g.index!.array.every(i=>i<position.count))
  change(-484,1600,201,-484,232)
  assert.ok(!main.visible&&!court.visible&&distant.mesh.visible)
  assert.equal(g.drawRange.count,g.index!.count)
  const count=g.drawRange.count
  change(-136,15,67,-920,400)
  assert.ok(main.visible&&!court.visible&&distant.mesh.visible)
  assert.ok(g.drawRange.count<count&&g.drawRange.count>0)
  for(let i=0;i<g.drawRange.count;i++)assert.ok(position.getX(g.index!.getX(i))< -750)
  change(-136,15,67,100,0)
  assert.ok(!distant.mesh.visible&&main.visible&&small.visible)
  distant.restore()
  assert.ok(!distant.mesh.visible&&main.visible&&court.visible)
  console.log('Distant library and West 10,',count/3,'triangles, visible/culled/near/restored')
}

function skylineCheck(){
  const data:Adjacent=JSON.parse(readFileSync('public/data/context.json','utf8'))
  const m={env:conditions()} as Materials
  const skyline=new Skyline(),city=neighborhood(data,m,skyline)
  const rest=(city.children[0] as T.Mesh).geometry
  const roofMap=data.roofs!,levels=data.levels!
  assert.equal(Object.keys(roofMap).length,4)
  assert.equal(Object.keys(levels).length,184)
  let v=0,caps=0
  const xyz=rest.attributes.position,triangles=rest.index!
  const {uv,cityStyle}=rest.attributes
  assert.equal(cityStyle.count,xyz.count)
  assert.equal(uv.count,xyz.count)
  let walls=0,blank=0,publicRows=0
  for(const [i,[h,ring]] of data.buildings.entries()){
    const roof=roofMap[i]
    const crest=roof?.[1].reduce((n,r)=>n+r.length,0)??0
    const start=v,end=v+ring.length+2*crest
    if(roof){
      assert(!levels[i],'never override public levels')
      let area=0,slope=0
      for(let j=0;j<triangles.count;j+=3){
        const a=triangles.getX(j)
        if(a<start||a>=end)continue
        const b=triangles.getX(j+1),c=triangles.getX(j+2)
        assert([a,b,c].every(k=>k>=start&&k<end))
        const cross=(xyz.getZ(b)-xyz.getZ(a))*(xyz.getX(c)-xyz.getX(a))-
          (xyz.getX(b)-xyz.getX(a))*(xyz.getZ(c)-xyz.getZ(a))
        assert(cross>0,'upward roof faces only')
        const heights=[a,b,c].map(k=>xyz.getY(k))
        assert(heights.every(y=>Math.abs(y-h)<.001||Math.abs(y-h+roof[0])<.001))
        area+=cross/2
        if(Math.max(...heights)-Math.min(...heights)>1)slope+=cross/2
      }
      assert(Math.abs(area-Math.abs(signedArea(ring)))<.03,'roof holes or overlaps')
      assert(slope>area*.48,'must retain the pitched border')
      caps+=roof[1].length
    }
    for(let k=start;k<end;k++)assert.equal(cityStyle.getX(k),0)
    v=end+4*ring.length
    for(let k=end;k<v;k+=4){
      const rows=uv.getY(k+2),bays=uv.getX(k+1)
      const length=Math.hypot(xyz.getX(k)-xyz.getX(k+1),xyz.getZ(k)-xyz.getZ(k+1))
      assert(Number.isInteger(rows)&&rows>0&&Number.isInteger(bays)&&bays>=0)
      assert.equal(uv.getX(k),0)
      assert.equal(uv.getX(k+2),bays)
      assert.equal(uv.getX(k+3),0)
      assert.equal(uv.getY(k+3),rows)
      assert.equal(uv.getY(k+1),uv.getY(k))
      assert(Math.abs(rows*xyz.getY(k)/xyz.getY(k+2)-uv.getY(k))<1e-5)
      assert.equal(cityStyle.getX(k),bays?rows:0)
      for(let j=k+1;j<=k+3;j++){
        assert.equal(cityStyle.getX(k),cityStyle.getX(j))
        assert.equal(cityStyle.getY(k),cityStyle.getY(j))
      }
      if(levels[i]){assert.equal(rows,levels[i]);publicRows++}
      if(roof)assert(cityStyle.getY(k)>=252)
      if(!bays){blank++;assert(length<2.061)}
      else {walls++;assert(length/bays>=2.059&&length/bays<6.061)}
    }
  }
  assert.equal(v,xyz.count)
  assert(walls>0&&blank>0&&publicRows>0)
  console.log('Adjacent facades',walls,'blind returns',blank,'sides with recorded levels',publicRows,'extra bytes',cityStyle.array.byteLength)
  assert.equal(caps,9)
  const mesh=skyline.mesh,geometry=mesh.geometry
  assert.equal(geometry.attributes.position,rest.attributes.position)
  assert.equal(geometry.attributes.color,rest.attributes.color)
  assert.equal(geometry.attributes.uv,rest.attributes.uv)
  assert.equal(geometry.attributes.cityStyle,rest.attributes.cityStyle)
  assert.ok(!mesh.visible)
  const check=(aspect:number)=>{
    const {eye,aim,fov}=homeView(aspect)
    const camera=new T.PerspectiveCamera(fov,aspect,.13,4700)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.updateMatrixWorld()
    const clip=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    skyline.tick(clip,true,m)
    const n=geometry.drawRange.count
    assert.ok(mesh.visible&&n>0&&n<geometry.index!.count&&n%3===0)
    let last=-1
    for(let i=0;i<n;i++){
      const idx=geometry.index!.getX(i)
      assert.ok(idx>=0&&idx<geometry.attributes.position.count)
      while(++last<rest.index!.count&&rest.index!.getX(last)!==idx){}
      assert.ok(last<rest.index!.count,'moving tower not present at rest')
    }
    skyline.tick(clip,false,m)
    assert.ok(!mesh.visible)
    return n/3
  }
  const a=check(1.6),b=check(390/844)
  assert.notEqual(a,b)
  console.log('Skyline',data.buildings.filter(([h])=>h>=14).length,'blocks, desktop/mobile triangles',a,b)
}

/** Several triangles straddle the border and the final run is short. The
 * visible part must be a subsequence of the source, in the same order. */
function frustumCheck(){
  const p:number[]=[]
  for(let i=0;i<253;i++){
    const x=i-126
    p.push(x,0,-50,x+.5,1,-50,x+2,0,-50)
  }
  const geo=new T.BufferGeometry()
  const points=new Float32Array(p)
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  geo.setIndex(Array.from({length:p.length/3},(_,i)=>i))
  const group=new T.Group(),mesh=new T.Mesh(geo,new T.MeshBasicMaterial())
  const parent=new T.Mesh(geo.clone()),inactive=new T.Mesh(geo.clone())
  parent.add(new T.Mesh())
  inactive.visible=false
  group.add(mesh,parent,inactive)
  const full=geo.index!.array.slice() as Uint16Array
  const fast=new MovingSurfaces(group)
  const big=new Uint32Array(full)
  const partial=new FrustumRuns(big,points,3,big.length-3)
  const camera=new T.PerspectiveCamera(43,1.5,.15,350)
  const view=new T.Frustum(),point=new T.Vector3()
  for(const x of [300,-130,-1,0,78,500,-500,0]){
    camera.position.x=x;camera.updateMatrixWorld()
    view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    fast.select(view)
    const count=geo.drawRange.count
    assert(Number.isFinite(count)&&count<full.length&&count%3===0)
    assert.equal(count===0,Math.abs(x)>=300)
    assert.equal(mesh.visible,count!==0)
    assert.equal(parent.geometry.drawRange.count,count)
    assert.ok(parent.visible&&!inactive.visible)
    const data=Array.from(geo.index!.array.slice(0,count))
    assert(data.every((k,i)=>i===0||k>data[i-1]))
    for(let i=0;i<full.length;i++){
      if(view.containsPoint(point.fromArray(p,3*i)))assert(data.includes(i),'lost visible vertex '+i)
    }
    const version=geo.index!.version
    fast.select(view)
    assert.equal(geo.index!.version,version,'identical view uploaded twice')
    const out=big.slice(),writer=new IndexStream(big,new T.BufferAttribute(out,1))
    writer.begin()
    partial.write(view,writer)
    const end=writer.finish()
    assert(out.slice(0,end).every(k=>k>=3&&k<big.length-3))
    assert.equal(out[end],big[end])
  }
  const target=new T.BufferAttribute(big.slice(),1),writer=new IndexStream(big,target)
  for(const spans of [[[0,9],[15,24]],[[0,9]],[[0,9],[21,30]],[[3,12],[21,30]],[],[[3,12],[21,30]]]){
    writer.begin()
    for(const [a,b] of spans)writer.append(a,b)
    const n=writer.finish()
    assert.deepEqual([...target.array.slice(0,n)],spans.flatMap(([a,b])=>[...big.slice(a,b)]))
  }
  camera.position.x=500
  camera.updateMatrixWorld()
  fast.select(view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)))
  assert.ok(!mesh.visible)
  fast.restore()
  assert.ok(mesh.visible&&parent.visible&&!inactive.visible)
  assert.equal(geo.drawRange.count,Infinity)
  assert.deepEqual(geo.index!.array,full)
  console.log('Ground clipping: edge, empty, order, partial range and full restoration')
}

/** Rotate thin boxes with different colours across the left and right
 * edges. Verify containment, attribute pairing and exact restoration. */
function landmarkCheck(){
  const mat=new T.MeshStandardMaterial(),b=new Batch({use:()=>mat} as unknown as Materials)
  for(let i=0;i<57;i++){
    const x=i*4-112,z=-20-i%3
    b.box([x,0,z],[1,.76,3+i%7],0x40a000+i,.73*i,'metal')
    b.box([x,0,z],[2,3,1],0xd7bf6a,.31*i,'stone')
  }
  const root=b.build('fixed')
  const mesh=root.children.find(m=>m instanceof T.InstancedMesh) as T.InstancedMesh
  const stone=root.children.find(m=>!(m instanceof T.InstancedMesh)) as T.Mesh
  const poses=mesh.instanceMatrix.array.slice(),tints=mesh.instanceColor!.array.slice()
  const indices=stone.geometry.index!.array.slice()
  const trim=new MovingLandmarks([root])
  const cam=new T.PerspectiveCamera(49,1.2,.1,900),frustum=new T.Frustum()
  const box=new T.Box3(),matrix=new T.Matrix4()
  const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5))
  for(const x of [0,-71,71,350,0,80,-50,0]){
    cam.position.set(x,0,0)
    cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    trim.select(frustum)
    const version=[mesh.instanceMatrix.version,mesh.instanceColor!.version,stone.geometry.index!.version]
    trim.select(frustum)
    assert.deepEqual([mesh.instanceMatrix.version,mesh.instanceColor!.version,stone.geometry.index!.version],version)
    assert.equal(mesh.visible,x!==350)
    assert.equal(stone.visible,x!==350)
    if(!mesh.visible)continue
    const ids=[]
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      const id=(matrix.elements[12]+112)/4
      assert.ok(Number.isInteger(id)&&(!i||ids[i-1]<id))
      assert.deepEqual(matrix.elements,[...poses.slice(16*id,16*id+16)])
      assert.deepEqual([...mesh.instanceColor!.array.slice(i*3,i*3+3)],[...tints.slice(id*3,id*3+3)])
      ids.push(id)
    }
    for(let i=0;i<57;i++){
      box.copy(unit).applyMatrix4(matrix.fromArray(poses,i*16))
      if(frustum.intersectsBox(box))assert.ok(ids.includes(i),'lost rotated instance '+i)
    }
    assert.ok(mesh.count<18&&stone.geometry.drawRange.count<indices.length)
  }
  // Reusing the same source for different sample grids must preserve the
  // original pairing, even across a completely in-frustum view.
  const samples=new SampleCoverage()
  cam.far=3000;cam.updateProjectionMatrix()
  for(const [x,z,width,height] of [[0,440,121,101],[22,110,216,180],[-2,1460,36,30],[0,440,121,101]]){
    cam.position.set(x,0,z)
    cam.aspect=width/height;cam.updateProjectionMatrix();cam.updateMatrixWorld()
    matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
    samples.prepare(matrix.clone(),width,height,cam.projectionMatrix.elements[5])
    trim.select(frustum,samples)
    const expected=[]
    for(let i=0;i<57;i++){
      box.copy(unit).applyMatrix4(matrix.fromArray(poses,i*16)).expandByScalar(.1)
      if(frustum.intersectsBox(box)&&!samples.emptyBox(poses,i*16))expected.push(i)
    }
    assert.equal(mesh.count,expected.length)
    for(const [i,id] of expected.entries()){
      assert.deepEqual(Array.from(mesh.instanceMatrix.array.slice(i*16,i*16+16)),Array.from(poses.slice(16*id,16*id+16)))
      assert.deepEqual(Array.from(mesh.instanceColor!.array.slice(i*3,i*3+3)),Array.from(tints.slice(id*3,id*3+3)))
    }
    if(z===440)assert(mesh.count>0&&mesh.count<57)
    if(z===1460)assert.equal(mesh.count,0)
  }
  root.visible=false
  trim.restore()
  assert.equal(root.visible,false)
  assert.equal(mesh.count,57)
  assert.deepEqual(mesh.instanceMatrix.array,poses)
  assert.deepEqual(mesh.instanceColor!.array,tints)
  assert.deepEqual(stone.geometry.index!.array,indices)
  assert.equal(stone.geometry.drawRange.count,Infinity)
  console.log('Landmarks: rotated boxes, matching tints, stable index uploads and full restoration')
}
