import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {qimingFrame,qimingYaw} from '../src/model/qimingArcade'
import {frame} from '../src/model/api'

/** Exercise both flights in the rendered B tile. Use independent landmarks
 * in A's coordinates so a displacement of the whole court also fails. */
export function checkTerrace(root:T.Group,ground:Ground){
  const {q}=qimingFrame
  const hall=frame(q(170.65,-2.5),qimingYaw+Math.atan2(24.74,7.71))
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  ray.far=1.16
  let tested=0,delta=0
  const sample=(pos:Point,allowTrim=false)=>{
    const h=ground.at(...pos)
    assert.ok(h!==null,'barrier on flight '+pos)
    ray.ray.origin.set(pos[0],1.12,pos[1])
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit,'opening in terrace '+pos)
    const gap=Math.abs(h-hit.point.y)
    assert.ok(gap<(allowTrim?.016:.001),'ground vs terrace '+[...pos,h,hit.point.y])
    delta=Math.max(delta,gap)
    tested++
    return h
  }
  const walk=(a:Point,b:Point)=>{
    const [x,z]=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(Math.hypot(x-b[0],z-b[1])<.005,'stuck on court flight '+[a,b])
  }
  const both=(a:Point,b:Point)=>{walk(a,b);walk(b,a)}
  for(const x of [3,4.26,6.37,8.09]){
    const steps=[.59,1.31,1.735,2.226].map(d=>Math.round(100*sample(hall.q(x,d))))
    assert.deepEqual(steps,[46,46,33,20])
    assert.equal(ground.at(...hall.q(x,2.793)),.07)
    both(hall.q(x,.6),hall.q(x,3.31))
  }
  for(const x of [2.219,7.22])for(const d of [.44,1.26,2.44])
    assert.equal(ground.at(...hall.q(x,d)),null,'pass through hall handrail')
  for(const x of [180,182.57,186.33,190.99,193.59]){
    const approach=(t:number)=>q(x,t-(x-194.36)*.046)
    let last=.07
    for(let i=0;i<=63;i++){
      const h=sample(approach(-27.034+i*.244),true)
      assert.ok(h>last&&h<last+.009)
      last=h
    }
    assert.ok(last>.45)
    assert.equal(Math.round(sample(approach(-11.26))*100),33)
    assert.equal(Math.round(sample(approach(-10.79))*100),20)
    assert.equal(ground.at(...approach(-10.21)),.07)
    both(approach(-29),approach(-8))
  }
  // Cross the mitres diagonally. The two edges of each slab must line
  // up, with a single step on each edge and no drop to the base plane.
  for(let i=0;i<9;i++){
    const x=174.43+i*.16
    let last=.46
    for(let j=0;j<33;j++){
      const pt=q(x+j*.029,-11.308+j*.069)
      const h=ground.at(...pt)
      assert.ok(h!==null&&Math.abs(h-last)<.136,'bad tread at corner '+[i,j,last,h])
      last=h
      if(h>.072)sample(pt,true)
    }
  }
  console.log('B terrace',tested,'floor probes, max deviation inc. cover plates',delta.toFixed(5),'m, 18 traversals')
}
