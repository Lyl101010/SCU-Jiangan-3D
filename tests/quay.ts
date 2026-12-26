import assert from 'node:assert/strict'
import * as T from 'three'
import { lakeLevel } from '../src/core/elevation'
import { inside } from '../src/core/geometry'
import type { Campus,Point } from '../src/core/types'
import { Batch,release } from '../src/model/batch'
import { quaySections } from '../src/model/quay'
import { shoreline } from '../src/model/shore'
import type { Ground } from '../src/navigation/ground'
import type { Materials } from '../src/world/materials'

export function checkQuay(data:Campus,ground:Ground){
  const lake=data.areas.find(a=>a.id==='r9454822')!.plan
  const spans=quaySections(lake[0])
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  assert.equal(spans.length,6)
  assert.ok(Math.abs(spans.reduce((s,p)=>s+p.width,0)-191.4)<.1)
  const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const move=(a:Point,b:Point)=>assert.ok(distance(ground.move(a,b[0]-a[0],b[1]-a[1]),b)<.008,'blocked by quay '+b)
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    shoreline(m,data,detail,'quay')
    const root=m.build('shore-quay')
    root.updateMatrixWorld(true)
    const ray=new T.Raycaster()
    const down=new T.Vector3(0,-1,0)
    const walls=root.children.filter(o=>o.name==='ashlar')
    const floor=root.children.filter(o=>o.name==='paving')
    let samples=0,last:Point|undefined
    for(const {q,p,width} of spans){
      const n=Math.ceil(width/.153)
      for(let j=0;j<=n;j++){
        const t=j/n
        const pt=q(t,-1.186)
        const y=ground.at(...pt)
        assert.notEqual(y,null,'blocked centre '+pt)
        assert.ok(Math.abs(y!-.098)<.00001,'incorrect floor '+pt)
        assert.equal(ground.at(...q(t,-.49)),null,'leak through quay guard')
        assert.ok(!inside(pt,lake))
        if(last){move(last,pt);move(pt,last)}
        last=pt
        samples++
        if(!j||j===n||j%6)continue
        ray.set(new T.Vector3(...p(t,.68,-1.186)),down)
        const hit=ray.intersectObjects(floor,false)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y!)<.00001)
        const out=q(t,.766)
        assert.ok(inside(out,lake))
        for(const h of [lakeLevel+.039,-1.33,-.081]){
          const start=new T.Vector3(...p(t,h,.766))
          ray.set(start,new T.Vector3(...p(t,h,0)).sub(start).normalize())
          const contact=ray.intersectObjects(walls,false)[0]
          assert.ok(contact&&contact.distance<.81,'gap in stone at '+pt)
        }
      }
    }
    console.log('Quay',detail?'near':'far',samples,'bidirectional samples, stone and paving aligned')
    release(root)
  }
  mat.dispose()
}
