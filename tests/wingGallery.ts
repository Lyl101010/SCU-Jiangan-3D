import assert from 'node:assert/strict'
import * as T from 'three'
import type {Ring} from '../src/core/types'
import {views} from '../src/core/views'
import {wingFrame} from '../src/model/wingFrame'
import {galleryPlan} from '../src/model/wingGallery'
import type {Wing} from '../src/model/wingRoof'
import type {Ground} from '../src/navigation/ground'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import study from '../data/wing-entry-study.json'

const {p,q}=wingFrame
const lane=(x:number,d:number)=>q(x,-31.17-.023*x-d)

/** The narrowest classroom return leaves the two-metre middle walk clear.
 * Check uninterrupted travel across the boundaries between building LODs. */
export function checkLongWalk(ground:Ground){
  let count=0
  for(const offset of [.94,1.26,1.6,1.94,2.24]){
    const a=lane(12.1,offset),b=lane(187.1,offset)
    for(let i=0;i<=3500;i++){
      assert.equal(ground.at(...lane(12.1+.05*i,offset)),.301,'break in gallery '+[i,offset])
      count++
    }
    for(const [from,to] of [[a,b],[b,a]]){
      const next=ground.move(from,to[0]-from[0],to[1]-from[1])
      assert.ok(Math.hypot(next[0]-to[0],next[1]-to[1])<.009)
    }
  }
  console.log('Covered walk',count,'samples and 10 traversals')
}

export function checkGallery(group:T.Group,k:Wing,ring:Ring,ground:Ground,walls:OrbitWalls){
  const g=galleryPlan(ring,k)
  const ray=new T.Raycaster()
  const metal=group.children.find(o=>o.name==='metal')!
  let checks=0
  for(const {x,z} of g.columns){
    assert.equal(ground.at(...q(x,z)),null,'walk into column')
    assert.ok(!walls.clear(p(x,2,z)))
    for(const y of [.673,3.186,5.358]){
      ray.ray.origin.set(...p(x,y,z+.46))
      ray.ray.direction.set(...p(x,y,z)).sub(ray.ray.origin).normalize()
      ray.far=.51
      const hit=ray.intersectObject(metal)[0]
      assert.ok(hit&&Math.abs(hit.distance-.323)<.021,'missing column '+[x,z,y,hit?.distance])
      checks++
    }
  }
  for(const {a,b} of g.braces){
    const d=new T.Vector3(a[0],0,a[1]).sub(new T.Vector3(b[0],0,b[1])).normalize()
    for(const t of [.18,.39,.5,.74,.895]){
      const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
      assert.equal(ground.at(x,z),null,'missing brace barrier')
      assert.ok(!walls.clear([x,1.75,z]))
      ray.ray.direction.set(-d.z,0,d.x)
      ray.ray.origin.set(x,.44+t*5.18,z).addScaledVector(ray.ray.direction,-.15)
      ray.far=.35
      // The attachment is inset from the axis by a few centimetres.
      let found=false
      for(let i=-5;i<=5;i++){
        ray.ray.origin.y=.44+t*5.18+i*.02
        if(ray.intersectObjects(group.children,false).length){found=true;break}
      }
      assert.ok(found,'missing rod '+t)
      checks++
    }
  }
  const end=g.xs.at(-1)!
  for(let x=g.xs[0]+.29;x<end;x+=.817)for(const offset of [1,2.14]){
    const [a,b]=lane(x,offset)
    assert.ok(walls.clear([a,2.01,b]),'cannot orbit under canopy')
    assert.ok(!walls.clear([a,6.03,b]),'orbit through glass')
    ray.far=3
    ray.ray.direction.set(0,-1,0)
    for(const [y,expected] of [[7.2,6.166],[2.2,.301]]){
      ray.ray.origin.set(a,y,b)
      const hit=ray.intersectObjects(group.children,false)[0]
      assert.ok(hit&&Math.abs(hit.point.y-expected)<.015,'floor or roof '+[x,y,hit?.point.y])
      checks++
    }
  }
  if(k==='B'){
    const shot=views.wingPorch
    const cam=new T.PerspectiveCamera(shot.fov,1280/848,.1,4600)
    cam.position.fromArray(shot.eye)
    cam.lookAt(...shot.aim)
    cam.rotateZ(T.MathUtils.degToRad(shot.roll!))
    cam.updateMatrixWorld()
    const posts=g.columns.filter(c=>c.z>-36).reverse()
    assert.equal(posts.length,6)
    const errors:number[]=[]
    for(const [i,{x,z}] of posts.entries())for(const j of [0,1]){
      const obs=study.arcadeRow[i]
      const pixel=new T.Vector3(...p(x,j?5.704:.301,z)).project(cam)
      const scale=study.views[0].auxCrop[2]
      errors.push(Math.hypot((1+pixel.x)*640-obs[2*j]*scale,(1-pixel.y)*424-obs[2*j+1]*scale))
    }
    assert.ok(Math.max(...errors)<12.2,'post projection '+errors)
    console.log('B post feet and heads max px',Math.max(...errors).toFixed(2))
  }
  console.log('Arcade',k,g.columns.length,'columns',checks,'rays')
}
