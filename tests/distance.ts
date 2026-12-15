import assert from 'node:assert/strict'
import * as T from 'three'
import { DistantBuildings } from '../src/world/distance'
import { westCourt } from '../src/model/westCourts'
import { library } from '../src/model/library'
import type { Campus } from '../src/core/types'

export function checkDistance(data:Campus){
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
