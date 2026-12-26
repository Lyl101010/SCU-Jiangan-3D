import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point} from '../src/core/types'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import {qimingFrame,qimingYaw} from '../src/model/qimingArcade'
import {frame} from '../src/model/api'

/** Exercise both flights in the rendered B tile. Use independent landmarks
 * in A's coordinates so a displacement of the whole court also fails. */
export function checkTerrace(root:T.Group,ground:Ground,walls:OrbitWalls){
  const {q}=qimingFrame
  const hall=frame(q(170.65,-2.5),qimingYaw+Math.atan2(24.74,7.71))
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  ray.far=1.16
  let tested=0,delta=0,moves=0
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
    moves++
    const [x,z]=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(Math.hypot(x-b[0],z-b[1])<.005,'stuck on court flight '+[a,b])
  }
  const both=(a:Point,b:Point)=>{walk(a,b);walk(b,a)}
  const h=hall.q
  for(const x of [10.89,11.93,13.22,14.48]){
    let last=sample(h(x,1.28))
    assert.equal(last,1.04)
    for(let i=0;i<5;i++){
      const next=sample(h(x,2.34+i*.406))
      assert.ok(last-next>.113&&last-next<.145,'bad landing step '+[x,i,last,next])
      last=next
    }
    both(h(x,.88),h(x,5.34))
  }
  for(const d of [.91,1.09,1.34,1.68]){
    let prev=sample(h(15.322,d))
    for(let i=1;i<89;i++){
      const next=sample(h(15.322+i*.097,d),true)
      assert.ok(prev>next&&prev-next<.0136,'slope discontinuity '+[i,d,prev,next])
      prev=next
    }
    assert.ok(prev<.14)
    both(h(13.23,d),h(24.5,d))
  }
  for(const [x,d] of [[10.32,.86],[10.32,3.48],[14.91,3.31],[16.06,3.01],
    [15.34,2.14],[17.19,.45],[20.1,2.14],[23.61,.46],[9.18,3.768]]){
    const pos=h(x,d)
    assert.equal(ground.at(...pos),null,'walk through hall railing or shrub')
    assert.ok(!walls.clear([pos[0],.81,pos[1]]),'camera through hall entrance')
    // Orbit clearance includes a 0.52 m padding. The inner rail runs
    // immediately beside the facade, which still blocks high viewpoints.
    assert.equal(walls.clear([pos[0],2.62,pos[1]]),d>.8,'handrail clearance '+[x,d])
  }
  // The first path across the old open forecourt now clips a rail.
  // Keep that contact and a second route one metre further out.
  const near=(t:number)=>q(180,t-(180-194.36)*.046)
  assert.equal(ground.at(...near(-25.19)),null,'missing end post')
  both(near(-24.45),near(-8))
  for(const x of [181,182.57,186.33,190.99,193.59]){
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
  // The broad treads now carry on to the tower. Check the part by the
  // wall that used to form the end of a second, perpendicular staircase.
  for(const d of [.73,1.48,2.74]){
    let last=.07
    for(let j=0;j<37;j++){
      const pt=h(6.56+j*.088,d)
      const value=ground.at(...pt)
      assert.ok(value!==null&&Math.abs(value-last)<.136,'step along wall '+[j,last,value])
      if(value>.072)sample(pt,true)
      last=value
    }
    assert.ok(last>.405)
    both(h(6.6,d),h(9.78,d))
  }
  console.log('B terrace',tested,'floor probes, max deviation inc. cover plates',delta.toFixed(5),'m,',moves,'traversals')
}
