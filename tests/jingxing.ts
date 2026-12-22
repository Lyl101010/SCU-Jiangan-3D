import assert from 'node:assert/strict'
import * as T from 'three'
import {inside} from '../src/core/geometry'
import {frame} from '../src/model/api'
import {bridgeFrame} from '../src/model/axialPlan'
import {qimingFrame} from '../src/model/qimingArcade'
import {jingxingCycles,jingxingBarriers,vergePlots} from '../src/model/jingxingPlan'
import {JingxingCycles} from '../src/world/jingxingCycles'
import type {Ground} from '../src/navigation/ground'
import type {Campus,Point} from '../src/core/types'

export function checkJingxing(data:Campus,ground:Ground){
  const plaza=data.areas.filter(a=>a.id==='knowledge')
  const {q}=bridgeFrame
  assert.equal(jingxingCycles.length,63)
  assert.equal(vergePlots.length,11)
  for(const {origin,yaw} of jingxingCycles){
    const loc=frame(origin,yaw)
    for(const r of [-.527,.527]) {
      const p=loc.q(0,r)
      assert.ok(plaza.some(a=>inside(p,a.plan)),'wheel off plaza')
      assert.equal(ground.at(...p),null,'through parked wheel')
    }
    for(const [x,z] of [[0,-.857],[0,.857],[.267,.309],[-.267,.309]]){
      assert.ok(jingxingBarriers.some(h=>inside(loc.q(x,z),h)),'handle or wheel beyond rack')
    }
  }
  let trips=0
  function cross(a:Point,b:Point){
    assert.notEqual(ground.at(...a),null)
    const end=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(Math.hypot(b[0]-end[0],b[1]-end[1])<.01,'blocked at '+end+' towards '+b)
    trips++
  }
  for(let i=0;i<vergePlots.length;i++){
    const {u,v}=vergePlots[i]
    assert.equal(ground.at(...q(u,v)),null)
    if(i)for(const e of [-.34,0,.34]){
      const z=(vergePlots[i-1].v+v)*.5+e
      cross(q(101,z),q(110,z))
    }
  }
  for(const v of [16.38,25.54,34.78])for(const e of [-.36,0,.36])cross(q(77.6,v+e),q(101,v+e))
  for(const u of [82.99,84.1,88.03,92,93.08,96.65,100.54])cross(q(u,1),q(u,44))
  // An inset at the yellow corner is narrower than the route grid.
  const corner:Point=[-64,200]
  assert.equal(ground.at(...corner),.069)
  cross(corner,qimingFrame.q(4.39,.3))
  cross(qimingFrame.q(4.39,.3),qimingFrame.q(7.3,2.25))
  assert.equal(ground.at(...qimingFrame.q(5.6,-.55)),null)
  const group=new T.Group()
  const park=new JingxingCycles(group,new T.ShaderMaterial())
  const camera=new T.PerspectiveCamera(70,1.5,.1,750)
  const frustum=new T.Frustum()
  const tick=(y:number)=>{
    camera.position.fromArray(bridgeFrame.p(91,y,21))
    camera.up.set(0,0,-1)
    camera.lookAt(...bridgeFrame.p(91,0,21))
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    park.tick(camera,frustum,'medium',false)
  }
  tick(500)
  assert.equal(group.children.length,0,'distant view created cycle geometry')
  tick(24)
  tick(20)
  const meshes=group.children as T.InstancedMesh[]
  assert.equal(meshes.length,2)
  for(const mesh of meshes){
    const p=mesh.geometry.getAttribute('position')
    for(const sign of [-1,1]){
      let low=Infinity
      for(let i=0;i<p.count;i++)if(p.getZ(i)*sign>.4)low=Math.min(low,p.getY(i))
      assert.ok(Math.abs(low)<.00001,'floating wheel on template')
    }
  }
  tick(62)
  let count=0
  for(const mesh of meshes)for(let i=0;i<mesh.count;i++){
    const mat=new T.Matrix4()
    mesh.getMatrixAt(i,mat)
    const [x,y,z]=mat.elements.slice(12)
    assert.ok(Math.abs(y-.056)<.00001)
    const site=jingxingCycles.find(b=>Math.hypot(x-b.origin[0],z-b.origin[1])<.001)!
    assert.ok(site)
    const tint=new T.Color()
    mesh.getColorAt(i,tint)
    assert.equal(tint.getHex(),site.color)
    count++
  }
  assert.equal(count,63)
  tick(500)
  for(const mesh of meshes)assert.ok(!mesh.visible&&mesh.count===0)
  console.log('Jingxing Road',count,'cycles, wheel support,',trips,'aisles and access checks')
}
