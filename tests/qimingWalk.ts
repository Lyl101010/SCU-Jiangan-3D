import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {avenueBeds,ginkgos,walkLights,walkPoint,walkPosts} from '../src/model/qimingWalkPlan'

export function checkAvenue(root:T.Group,ground:Ground){
  const ray=new T.Raycaster(undefined,undefined,0,1.3)
  const down=new T.Vector3(0,-1,0)
  function height([x,z]:Point,objects=root.children){
    ray.set(new T.Vector3(x,1.24,z),down)
    return ray.intersectObjects(objects,false)[0]?.point.y??-1
  }
  assert.equal(walkLights.length,42)
  for(const {root:p,top} of walkPosts){
    assert.equal(ground.at(...p),null)
    assert.ok(Math.abs(height(p)-top)<.002,'missing path fixture '+p)
  }
  const lawn=root.children.filter(m=>m.name==='grass')
  let n=0
  for(const {lo,hi} of avenueBeds)for(const d of [-1.21,.86,1.81]){
    for(let i=lo+.3;i<hi-.25;i+=.51){
      const p=walkPoint(i,d),y=ground.at(...p)
      if(y===null)continue
      assert.ok(Math.abs(y-height(p,lawn))<.001,'ground mismatch '+[i,d,y])
      n++
    }
  }
  assert.ok(n>760)
  for(const {root:p} of ginkgos)assert.equal(ground.at(...p),null)
  for(const d of [-4.11,-3.21,3.58,4.57]){
    const a=walkPoint(12,d),b=walkPoint(182.8,d)
    for(const [start,end] of [[a,b],[b,a]]){
      const p=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(Math.hypot(p[0]-end[0],p[1]-end[1])<.001,'avenue traffic '+[d,p,end])
    }
  }
  console.log('Qiming walk',walkPosts.length,'fixtures',n,'lawn rays and eight traversals')
}
