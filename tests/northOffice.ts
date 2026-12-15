import assert from 'node:assert/strict'
import type {Campus,Point} from '../src/core/types'
import type {Model} from '../src/model/api'
import {views} from '../src/core/views'
import {isNorthOffice,officeRow,northOffice} from '../src/model/northOffice'
import type {Ground} from '../src/navigation/ground'

export function checkNorthOffice(data:Campus,ground:Ground){
  const rows=data.buildings.filter(isNorthOffice)
  assert.equal(rows.length,2)
  for(const b of rows){
    const {width,depth,yaw,local,north}=officeRow(b)
    assert.equal(b.certainty,'group')
    assert.ok(Math.abs(width-35.5)<.01&&Math.abs(depth-7.7)<.01)
    assert.equal(ground.at(...b.center),null)
    for(const p of b.plan[0]){
      const [x,z]=local(p)
      assert.ok(Math.abs(Math.abs(x)-width/2)<.01&&Math.abs(Math.abs(z)-depth/2)<.01)
    }
    for(const detail of [false,true]){
      let high=0,windows=0,doors=0
      const model:Model={
        box([x,y,z],[w,h,d],_,angle){
          const [u,v]=local([x,z])
          assert.equal(angle,yaw)
          assert.ok(w>0&&h>0&&d>0)
          assert.ok(Math.abs(u)+w/2<width/2+.051&&Math.abs(v)+d/2<depth/2+.57)
          high=Math.max(high,y+h/2)
        },
        prism(p){assert.deepEqual(p,b.plan)},
        quad([x,,z],_b,_c,_d,_color,surface){
          if(surface==='lit')windows++
          if(surface==='glass'){
            assert.ok((north?1:-1)*local([x,z])[1]>0,'entrance faces the yard')
            doors++
          }
        },
        cylinder(){assert.fail()},beam(){assert.fail()},sign(){assert.fail('No individual name verified')}
      }
      northOffice(model,b,detail)
      assert.ok(Math.abs(b.height-high)<.001)
      assert.equal(windows,39)
      assert.equal(doors,1)
    }
  }
  const lane=data.ways.find(a=>a.id==='e-security-walk')!
  let probes=0
  for(const sequence of [lane.path,[...lane.path].reverse()]){
    let a:Point=sequence[0]
    for(const b of sequence.slice(1)){
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
      const count=Math.ceil(l/.24)
      for(let i=0;i<=count;i++)for(const offset of [-1.42,0,1.42]){
        assert.notEqual(ground.at(a[0]+dx*i/count-dz/l*offset,a[1]+dz*i/count+dx/l*offset),null)
        probes++
      }
      a=ground.move(a,dx,dz)
      assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.01)
    }
  }
  for(const {eye:[x,y,z]} of [views.northernLane,views.northernInner]){
    assert.equal(ground.at(x,z),.075)
    assert.ok(Math.abs(y-1.715)<.001)
  }
  console.log('Office rows, two scales, yard cross-section',probes,'points')
}
