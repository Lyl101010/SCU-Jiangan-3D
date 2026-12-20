import assert from 'node:assert/strict'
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
