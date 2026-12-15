import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {homeView} from '../src/core/views'
import { neighborhood, Skyline, type Adjacent } from '../src/world/neighbor'
import { conditions,type Materials } from '../src/world/materials'
import { Occlusion } from '../src/world/occlusion'
import { MovingSurfaces,FrustumRuns } from '../src/world/frustumRuns'
import { DistantBuildings } from '../src/world/distance'
import { westCourt } from '../src/model/westCourts'
import { library } from '../src/model/library'
import type { Campus } from '../src/core/types'

export function checkDistance(data:Campus){
  skylineCheck()
  frustumCheck()
  occlusionCheck()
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
    distant.select(camera,frustum,330)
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
  // From within the solid core, the library walls hide every west wing.
  change(-136,15,67,-920,400)
  assert.ok(main.visible&&!court.visible&&!distant.mesh.visible)
  // Step past the library wall while looking at the same far target.
  change(-183,15,97,-920,400)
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
  const mesh=skyline.mesh,geometry=mesh.geometry
  assert.equal(geometry.attributes.position,rest.attributes.position)
  assert.equal(geometry.attributes.color,rest.attributes.color)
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
  group.add(mesh)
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
    const data=Array.from(geo.index!.array.slice(0,count))
    assert(data.every((k,i)=>i===0||k>data[i-1]))
    for(let i=0;i<full.length;i++){
      if(view.containsPoint(point.fromArray(p,3*i)))assert(data.includes(i),'lost visible vertex '+i)
    }
    const out=new Uint32Array(big.length+4).fill(9999)
    const end=partial.write(view,out,4)
    assert(out[3]===9999&&out[end]===9999&&out.slice(4,end).every(k=>k>=3&&k<big.length-3))
  }
  fast.restore()
  assert.equal(geo.drawRange.count,Infinity)
  assert.deepEqual(geo.index!.array,full)
  console.log('Ground clipping: edge, empty, order, partial range and full restoration')
}

function occlusionCheck(){
  const camera=new T.PerspectiveCamera(60,1,.15,250)
  camera.position.set(0,2,0)
  camera.updateMatrixWorld()
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const cover=new Occlusion()
  const hidden=(x:number,y:number,z:number,half=.4)=>
    cover.hidden(Float32Array.from([x-half,y-half,z-half,x+half,y+half,z+half]),0)
  const plan:import('../src/core/types').Polygon=[[[-4,-10],[4,-10],[4,-11],[-4,-11]]]
  cover.add(plan,0,7,'cafeGlass')
  cover.add(plan,0,7,'skylight')
  cover.select(camera,frustum)
  assert.equal(cover.count,0,'transparent wall')
  cover.add(plan,0,7,'plaster')
  cover.select(camera,frustum)
  assert(hidden(0,3,-20))
  assert(!hidden(0,3,-9.98),'intersects blocker')
  assert(!hidden(0,3,-3),'in front')
  assert(!hidden(8,3,-20),'partially visible past vertical edge')
  assert(!hidden(0,12,-20),'visible over the roof')
  assert(!hidden(0,-2,-20),'visible under the wall')
  assert(!hidden(0,2,13),'behind camera')
  camera.position.z=-9.93
  camera.updateMatrixWorld()
  cover.select(camera,frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)))
  assert.equal(cover.count,1,'only back wall beyond the near plane')
  camera.position.y=120
  cover.select(camera,frustum)
  assert.equal(cover.count,0,'high view keeps everything')
}
