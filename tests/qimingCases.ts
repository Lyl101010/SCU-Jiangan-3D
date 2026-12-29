import assert from 'node:assert/strict'
import * as T from 'three'
import {writeFileSync} from 'node:fs'
import {pavingLevel} from '../src/core/elevation'
import {daylight} from '../src/world/twilight'
import {frameView,views} from '../src/core/views'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Campus,Point} from '../src/core/types'
import {caseBase,caseFrame,caseHead,caseSill,casePosts,cases} from '../src/model/qimingCasePlan'

// Check the actual solid faces and open spans in both detail levels.
// Walk through the frame and around both ends of the pale row.
export function checkCases(root:T.Group,ground:Ground,data:Campus,detail:boolean){
  const {p,q}=caseFrame
  assert.equal(casePosts.length,7)
  if(detail){
    // The floor and the walking clearance use different elevations.
    const feet=casePosts.map(({s,d,w,top})=>({centre:q(s,d),w,top}))
    writeFileSync('artifacts/qiming-posts.json',JSON.stringify({
      feet,view:views.qimingEnd,light:daylight.toArray(),floor:pavingLevel.plaza
    }))
  }
  const orbit=new OrbitWalls(data)
  for(const ratio of [.32,390/844,1.099,1.1,1.5]){
    const {eye,aim,fov}=frameView('qimingEnd',ratio)!
    assert.equal(ground.at(eye[0],eye[2]),.07)
    assert.ok(orbit.clear(eye))
    const cam=new T.PerspectiveCamera(fov,ratio,.12,3000)
    cam.position.fromArray(eye)
    cam.lookAt(...aim)
    cam.updateMatrixWorld()
    for(const part of [caseBase,...cases,caseHead,...casePosts])
      for(const [x,z] of part.plan[0])for(const y of [part.low,part.top]){
        const pos=new T.Vector3(x,y,z).project(cam)
        assert.ok(Math.abs(pos.x)<.93&&Math.abs(pos.y)<.95&&Math.abs(pos.z)<1,'End wall crop '+ratio)
      }
  }
  const metals=root.children.filter(o=>o.name==='metal'||o.name==='metal-instances')
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(),0,3.2)
  let checks=0,steps=0,routes=0
  function down(s:number,d:number,expected:number){
    ray.ray.origin.fromArray(p(s,3,d))
    ray.ray.direction.set(0,-1,0)
    const y=ray.intersectObjects(metals,false)[0]?.point.y
    assert.ok(y!==undefined&&Math.abs(y-expected)<.008,'metal at '+[s,d,y,expected])
    checks++
  }
  for(const part of cases){
    assert.equal(ground.at(...q(part.s,part.d)),null)
    for(const ds of [-.57,0,.57])for(const dd of [-.41,0,.41]){
      down(part.s+ds,part.d+dd,part.top+(detail?.03:0))
      assert.ok(!orbit.clear(p(part.s+ds,1.65,part.d+dd)))
    }
  }
  for(const {s,d} of casePosts){
    down(s,d,caseHead.top)
    assert.equal(ground.at(...q(s,d)),null)
    assert.ok(!orbit.clear(p(s,1.6,d)))
    ray.ray.origin.fromArray(p(s+.38,1.61,d))
    ray.ray.direction.fromArray(p(s,1.61,d)).sub(ray.ray.origin).normalize()
    assert.ok(Math.abs(ray.intersectObjects(metals,false)[0]?.distance-.3495)<.004)
    checks++
  }
  function path(a:Point,b:Point){
    for(const [start,end] of [[a,b],[b,a]]){
      const x=end[0]-start[0],z=end[1]-start[1]
      const n=Math.ceil(Math.hypot(x,z)/.045)
      for(let i=0;i<=n;i++){
        const pos:Point=[start[0]+x*i/n,start[1]+z*i/n]
        const y=ground.at(...pos)
        assert.ok(y!==null&&Math.abs(y-.07)<.016,'impassable at '+caseFrame.local(pos)+' y='+y)
        steps++
      }
      const stop=ground.move(start,x,z)
      assert.ok(Math.hypot(end[0]-stop[0],end[1]-stop[1])<.016,'blocked at '+caseFrame.local(stop))
      routes++
    }
  }
  for(const s of [17.3,20.12])path(q(s,.62),q(s,10.1))
  for(const d of [.62,6.94])path(q(17.3,d),q(20.12,d))
  for(let i=1;i<casePosts.length;i++){
    const {s,d}=casePosts[i],mid=(casePosts[i-1].d+d)/2
    down(s,mid,caseHead.top)
    assert.ok(!orbit.clear(p(s,2.30,mid)))
    // The 0.706 m first gap admits a walker (0.63 m) but cannot
    // accommodate the 1.04 m orbit camera envelope under the low bar.
    assert.equal(orbit.clear(p(s,1.58,mid)),i!==1)
    ray.ray.origin.fromArray(p(s,.12,mid))
    ray.ray.direction.set(0,1,0)
    const ceiling=ray.intersectObjects(metals,false)[0]?.point.y
    assert.ok(Math.abs(ceiling-(i===1?caseSill.low:caseHead.low))<.006)
    checks++
    path(q(caseBase.b+.42,mid),q(s+.35,mid))
  }
  console.log('Qiming end row',detail?'near':'far',checks,'rays',routes,'paths',steps,'steps')
}
