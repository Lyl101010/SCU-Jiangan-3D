import assert from 'node:assert/strict'
import * as T from 'three'
import {signedArea,Triangles,inside} from '../src/core/geometry'
import {pavingLevel} from '../src/core/elevation'
import {walkApron,paveEdge,rampDepth} from '../src/model/qimingWalkEdge'
import {walkPoint} from '../src/model/qimingWalkPlan'
import type {Point,Campus} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'

export function checkWalkApron(data:Campus,ground:Ground){
  const apron=walkApron(data.areas)
  assert.ok(apron)
  const {curb,front,parts}=apron
  const area=signedArea(front)+parts.reduce((a,b)=>a+signedArea(b.ring),0)
  assert.ok(Math.abs(area-signedArea(curb.plan[0]))<.000001)
  assert.deepEqual(parts.map(p=>p.area.id),['knowledge','square'])
  assert.equal(parts[0].rim[1],parts[1].rim[0])
  assert.equal(parts[0].rim[2],parts[1].rim[3])
  const mix=(a:Point,b:Point,t:number):Point=>[a[0]*(1-t)+t*b[0],a[1]*(1-t)+t*b[1]]
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  let n=0,steps=0,crossings=0,peak=0
  for(const [index,part] of parts.entries()){
    const {rim:[a,b,c,d]}=part
    assert.ok(inside(walkPoint(index?82:38,9.26),[part.ring]))
    const g=new Triangles()
    paveEdge(g,part,0xffffff)
    g.face(part.area.plan,pavingLevel.plaza,0xffffff)
    const slab=new T.Mesh(g.bake(),new T.MeshBasicMaterial())
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.25)
    for(let i=0;i<count;i++){
      const s=(i+.5)/count
      const hi=mix(a,b,s),lo=mix(d,c,s)
      for(const t of [-.6,.14,.5,.86,1.6]){
        const [x,z]=mix(hi,lo,t)
        ray.set(new T.Vector3(x,1,z),down)
        const floor=ray.intersectObject(slab,false)[0]
        const f=t<=0?0:t>=1?1:rampDepth(part.rim,[x,z])
        const desired=pavingLevel.curb+(pavingLevel.plaza-pavingLevel.curb)*f
        assert.ok(floor&&Math.abs(floor.point.y-desired)<.00009,'unsealed paving '+[index,i,t,floor?.point.y])
        n++
        const y=ground.at(x,z)
        if(y===null||y>.081)continue // Cases and bridge steps retain priority.
        assert.ok(Math.abs(y-(.08-.01*f))<.0001&&Math.abs(y-desired)<.0141,'footing mismatch '+[index,i,t,y])
        peak=Math.max(peak,Math.abs(y-desired))
        if(t>0&&t<1)steps++
      }
      const start=mix(hi,lo,-.6),end=mix(hi,lo,1.6)
      const h=ground.at(...start)
      if(h===null||h>.081||ground.at(...end)!==.07)continue
      const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(Math.hypot(stop[0]-end[0],stop[1]-end[1])<.0001)
      crossings++
    }
    slab.geometry.dispose()
    slab.material.dispose()
  }
  assert.ok(n>3100&&steps>1600&&crossings>520)
  console.log('Qiming curb, rays, seam ground, crossings, peak',n,steps,crossings,peak)
}
