import {strict as assert} from 'node:assert'
import * as T from 'three'
import {lakeLevel,poolLevel,canalWater} from '../src/core/elevation'
import {Fountain,selectSpray} from '../src/world/waterside'
import type {Campus} from '../src/core/types'
import type {Conditions} from '../src/world/materials'

export function checkFountain(data:Campus){
  const spray=new Fountain(data,{} as Conditions)
  const camera=new T.PerspectiveCamera(44,1.5,.1,2500)
  const tick=(moving:boolean,distance=36)=>{
    camera.position.set(23.26,4.08,397.61+distance)
    camera.lookAt(23.26,1.73,397.61)
    camera.updateMatrixWorld()
    const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    spray.tick(camera,moving?341:682,'medium',moving,new T.Frustum().setFromProjectionMatrix(clip))
  }
  tick(true,250)
  assert.equal(spray.root.children.length,0)
  tick(true)
  assert.ok(spray.root.visible)
  const [foam,drops]=spray.root.children
  assert.ok(!foam.visible&&drops instanceof T.Points)
  const g=drops.geometry
  assert.equal(g.drawRange.count,2246)
  assert.equal(new Set(g.index!.array).size,6738)
  // Each of 47 launch directions must sample the entire arc, even for
  // the shortest secondary jets. Check phase bins, not only the total.
  const counts=new Map<string,Set<number>>()
  for(let j=0;j<g.drawRange.count;j++){
    const i=g.index!.getX(j)
    const jet=g.attributes.jet,base=g.attributes.position
    const key=[base.getX(i),base.getZ(i),jet.getX(i),jet.getY(i)].join('/')
    const bins=counts.get(key)??new Set<number>()
    bins.add(Math.floor(g.attributes.jitter.getW(i)*12))
    counts.set(key,bins)
  }
  assert.equal(counts.size,47)
  for(const bins of counts.values())assert.equal(bins.size,12)
  tick(false)
  assert.ok(foam.visible&&spray.root.visible)
  assert.equal(g.drawRange.count,6738)
  const mirror=new T.PerspectiveCamera()
  mirror.layers.enable(2)
  assert(!mirror.layers.test(drops.layers),'wet road is not a fountain mirror')
  camera.layers.enable(1)
  camera.layers.enable(2)
  assert(camera.layers.test(drops.layers)&&camera.layers.test(foam.layers))
  const mock={getRenderTarget:()=>({height:297})} as unknown as T.WebGLRenderer
  const render=(view:T.Camera)=>{
    const mat=drops.material as T.ShaderMaterial
    drops.onBeforeRender(mock,new T.Scene(),view,g,mat,new T.Group())
    return mat.uniforms.mirrorPx.value
  }
  selectSpray(mirror,poolLevel)
  assert(mirror.layers.test(drops.layers))
  assert(!mirror.layers.test(foam.layers))
  assert.equal(render(mirror),297)
  assert.equal(render(camera),0)
  selectSpray(mirror,canalWater)
  assert(!mirror.layers.test(drops.layers),'axis must not reflect spray')
  selectSpray(mirror,poolLevel)
  selectSpray(mirror,lakeLevel)
  assert(!mirror.layers.test(drops.layers),'lake retains pool spray')
  selectSpray(mirror,poolLevel)
  selectSpray(mirror,poolLevel,true)
  assert(!mirror.layers.test(drops.layers),'opening preview must not add work')
  tick(true,205)
  assert.ok(!spray.root.visible)
  console.log('Fountain,',counts.size,'jets, 12 phase bins each, 2246/6738 particles')
}
