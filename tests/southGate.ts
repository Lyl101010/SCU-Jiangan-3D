import assert from 'node:assert/strict'
import * as T from 'three'
import {publicPlaces} from '../src/model/landscape'
import {Batch,release} from '../src/model/batch'
import type {Materials} from '../src/world/materials'
import type {Campus} from '../src/core/types'
import {southGate,southStone,southLevel} from '../src/model/southGatePlan'
import {inside} from '../src/core/geometry'
import {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'

export function checkSouthStone(data:Campus,ground:Ground,trees:Plant[]){
  const {q,local}=southGate
  const apron=data.areas.filter(a=>southStone(a.id))
  const plain=new Ground(data,[trees],false)
  const crossing=apron.find(a=>a.id==='south-drive')!
  assert.equal(crossing.layer,'road')
  assert.equal(apron.length,3)
  assert.equal(data.ways.find(a=>a.id==='w484339160')?.width,8.8)
  assert.equal(data.ways.filter(a=>a.id.startsWith('w953475813-pass')).length,4)
  let open=0,seat=0
  for(let i=-104;i<=104;i++)for(let j=-92;j< -16;j++){
    const u=i*.25,v=j*.25
    const point=q(u,v)
    assert.ok(apron.some(a=>inside(point,a.plan)),'gap between approach and doors '+point)
    const level=ground.at(...point)
    if(level===null){
      assert.ok(Math.abs(u+23.14)<1.4&&Math.abs(v+16.41)<.8,'obstruction at '+point)
      assert.equal(plain.at(...point),southLevel,'ground at bench')
      seat++
    }else{
      assert.equal(level,southLevel)
      open++
    }
  }
  assert.ok(seat>20&&open>15800)
  // White edge stripes stop short. Keep both zebra crossings beyond it.
  const zebra=[0,0]
  for(const [x,z,a,b,type] of data.paint){
    for(const point of [[x,z],[a,b],[(x+a)/2,(z+b)/2]] as const){
      const [u,v]=local([point[0],point[1]])
      if(v>-6||v< -15)continue
      assert.ok(Math.abs(u)>27.2,'road marking over joint '+point)
      if(type===2&&Math.abs(u)<35)zebra[Number(u>0)]++
    }
  }
  assert.ok(zebra.every(n=>n>=3))
  console.log('South gate paving',open,'open,',seat,'at seat, retained crossing markings',zebra)
}

export function checkSouthGate(data:Campus,ground:Ground){
  const {q,p}=southGate
  const entries=[-46.413,-37.62,-12.75,-9.02,9.02,12.75,37.62,46.413]
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const model=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    model.sign=()=>{}
    publicPlaces(model,data,detail,'south')
    const group=model.build('south')
    group.updateMatrixWorld()
    let triangles=0,lines=0,points=0
    for(const m of group.children)if(m instanceof T.Mesh){
      const length=m.geometry.index?.count??m.geometry.getAttribute('position').count
      triangles+=length/3*(m instanceof T.InstancedMesh?m.count:1)
    }
    for(const u of entries)for(const du of [-.32,0,.32]){
      const x=u+du
      const a=q(x,-5.1),b=q(x,-.5)
      for(let k=0;k<=92;k++){
        assert.notEqual(ground.at(...q(x,-5.1+k*.05)),null,'blocked gate at '+[x,k])
        points++
      }
      for(const [from,to] of [[a,b],[b,a]]){
        const at=ground.move(from,to[0]-from[0],to[1]-from[1])
        assert.ok(Math.hypot(at[0]-to[0],at[1]-to[1])<.02,'south passage '+x)
      }
      for(const y of [.32,1.68,2.08]){
        const origin=new T.Vector3(...p(x,y,-5.1))
        const dir=new T.Vector3(...p(x,y,4.8)).sub(origin)
        const ray=new T.Raycaster(origin,dir.normalize(),0,9.9)
        const hit=ray.intersectObject(group)[0]
        assert.ok(!hit,'gate '+x+' height '+y+' hit '+hit?.object.name+' '+hit?.point.toArray())
        lines++
      }
    }
    for(const x of [-46.413,-37.62,-12.75,-9.02,9.02,37.62,46.413]){
      const ray=new T.Raycaster(new T.Vector3(...p(x,1.68,-.71)),new T.Vector3(0,1,0),0,6)
      const hit=ray.intersectObject(group)[0]
      assert.ok(hit&&hit.point.y>3.4&&hit.point.y<5.1,'missing overhead masonry '+x)
    }
    for(const s of [-1,1]){
      for(const u of [7.85,10.31,15.91,22.5,30.43,35.17,40.13,44.17,48.75]){
        assert.equal(ground.at(...q(s*u,-2.03)),null,'pier '+s*u)
      }
    }
    assert.equal(ground.at(...q(0,-1.5)),null)
    console.log('South gate',detail?'near':'far',triangles,'triangles,',points,'samples,',lines,'clear rays')
    release(group)
  }
  material.dispose()
}
