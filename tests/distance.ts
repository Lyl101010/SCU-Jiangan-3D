import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import { neighborhood, Skyline, type Adjacent } from '../src/world/neighbor'
import { conditions,type Materials } from '../src/world/materials'
import { DistantBuildings } from '../src/world/distance'
import { westCourt } from '../src/model/westCourts'
import { library } from '../src/model/library'
import type { Campus } from '../src/core/types'

export function checkDistance(data:Campus){
  skylineCheck()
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

function skylineCheck(){
  const data:Adjacent=JSON.parse(readFileSync('public/data/context.json','utf8'))
  const m={env:conditions()} as Materials
  const skyline=new Skyline(),city=neighborhood(data,m,skyline)
  const rest=(city.children[0] as T.Mesh).geometry
  const mesh=skyline.mesh,geometry=mesh.geometry
  assert.equal(geometry.attributes.position,rest.attributes.position)
  assert.equal(geometry.attributes.color,rest.attributes.color)
  assert.ok(!mesh.visible)
  const check=(x:number,y:number,z:number,tx:number,tz:number,aspect:number,fov:number)=>{
    const camera=new T.PerspectiveCamera(fov,aspect,.13,4700)
    camera.position.set(x,y,z)
    camera.lookAt(tx,0,tz)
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
  const a=check(-15,66,203,-204,91,1.6,55),b=check(-130,115,290,-143,106,390/844,73)
  assert.notEqual(a,b)
  console.log('Skyline',data.buildings.filter(([h])=>h>=14).length,'blocks, desktop/mobile triangles',a,b)
}
