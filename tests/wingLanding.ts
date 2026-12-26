import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point,Ring} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {lakeLanding} from '../src/model/wingLanding'

export function checkLakeEntrance(root:T.Group,ring:Ring,ground:Ground){
  const {p,q}=lakeLanding(ring)
  const ray=new T.Raycaster()
  ray.far=1.6
  const shoot=(x:number,y:number,z:number)=>{
    ray.ray.origin.fromArray(p(x,y,z))
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit,'missing B landing surface '+[x,y,z])
    return hit
  }
  // Verify real geometry, including at the LOD switch, independently
  // from the ground query and the simplified collision envelopes.
  ray.ray.direction.set(0,-1,0)
  let count=0,gap=0
  const step=(x:number,z:number)=>{
    const foot=ground.at(...q(x,z))
    assert.ok(foot!==null,'blocked B approach at '+[x,z])
    const y=shoot(x,1.54,z).point.y
    gap=Math.max(gap,Math.abs(foot-y))
    count++
    return foot
  }
  for(const x of [3.81,5.45,6.17]){
    const a=[1.1,1.91,2.315,2.728,3.179,3.537,3.97].map(z=>step(x,z))
    assert.deepEqual(a.map(v=>Math.round(v*100)),[85,85,72,59,46,33,20])
    assert.equal(ground.at(...q(x,4.31)),.07)
  }
  for(const z of [.92,1.23,1.69]){
    let last=step(7.2,z)
    for(let i=1;i<=47;i++){
      const next=step(7.2+i*.248,z)
      assert.ok(last>next&&last-next<.019)
      last=next
    }
    assert.ok(last<.10)
  }
  assert.ok(gap<.001,'tread level mismatch '+gap)
  const blocked:Point[]=[[3.18,3.6],[6.79,3],[11.7,.41],[7.16,2.14],[15.33,2.14],[-2,.97]]
  for(const sample of blocked)assert.equal(ground.at(...q(...sample)),null,'walk through B railing or planter')
  const move=(a:Point,b:Point)=>{
    const u=q(...a),v=q(...b)
    const pos=ground.move(u,v[0]-u[0],v[1]-u[1])
    assert.ok(Math.hypot(v[0]-pos[0],v[1]-pos[1])<.003,'trapped at B entrance')
  }
  for(const a of [[5.3,5.66],[4.2,7.7],[19.69,1.3]] as Point[]){
    move(a,[5.3,1.3])
    move([5.3,1.3],a)
  }
  const axis=new T.Vector3(...p(0,0,0)).sub(new T.Vector3(...p(0,0,1)))
  ray.ray.direction.copy(axis)
  const window=(x:number,y:number)=>/^(glass|lit|darkGlass)/.test(shoot(x,y,.9).object.name)
  for(const y of [4.6,6.4,9.4,12.6,15.13]){
    for(const x of [5.22,6.01])assert.ok(window(x,y),'missing lake slot')
    for(const x of [2,4.4,6.88,12])assert.ok(!window(x,y),'slot too wide')
  }
  assert.ok(!window(5.2,16.17))
  for(const x of [5.01,8.72,11.07,16.18])assert.ok(window(x,2.54),'missing ground ribbon')
  console.log('B lakeside',count,'floor probes, max difference',gap.toFixed(5),'m, 6 traversals, 35 wall probes')
}
