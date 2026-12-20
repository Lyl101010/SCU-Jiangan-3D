import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {views} from '../src/core/views'
import {inStair} from '../src/model/libraryTerrace'
import {shoreHeight} from '../src/model/shore'
import {BankCanopy,bankCanopy} from '../src/world/bankCanopy'
import type {Materials} from '../src/world/materials'
import {meadowShade} from '../src/world/meadowLight'
import {Planting} from '../src/world/planting'

export function checkBankCanopy(data:Campus){
  const samples=bankCanopy(data)
  assert.ok(samples.length>500&&samples.length<1600)
  for(const [x,y,z,h,,,,,,special] of samples){
    assert.ok(!special&&!inStair(x,z,h*.54))
    assert.ok(Math.abs(shoreHeight(x,z)!-y)<.001)
  }
  const shade=meadowShade(data)
  const {width,height,data:bytes}=shade.image
  assert.equal(bytes!.length,width*height*2)
  const counts:number[][]=[]
  for(const half of [0,1]){
    const cover=[0,0]
    const area=width*height/2
    for(let i=half*area*2;i<(half+1)*area*2;i++)if(bytes![i]){
      cover[i%2]++
      const u=(i>>1)%width,v=Math.floor((i>>1)/width)%(height/2)
      assert.ok(u>0&&u<width-1&&v>0&&v<height/2-1,'unbuffered meadow edge')
    }
    counts.push(cover)
    assert.ok(cover[0]>10000&&cover[1]>cover[0]&&cover[1]<area*.28)
  }
  shade.dispose()
  const atlas=new T.Texture()
  const palette=new Planting({env:{}} as unknown as Materials,atlas,atlas,{value:new T.Vector4()})
  const layer=new BankCanopy(data,palette)
  const update=(v:typeof views.home,fast=false)=>{
    const cam=new T.PerspectiveCamera(v.fov,1.54,.1,6000)
    cam.position.fromArray(v.eye);cam.lookAt(...v.aim);cam.updateMatrixWorld()
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    layer.update(cam,frustum,v.eye[1]<49,fast)
    return layer.root.children[0] as T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>|undefined
  }
  assert.equal(update(views.home,true),undefined)
  const patch=update(views.home)!
  assert.ok(patch.visible&&layer.root.visible)
  assert.equal(patch.geometry.instanceCount,samples.length)
  assert.equal(patch.material.uniforms.leafMap.value,atlas)
  const stem=patch.geometry.getAttribute('stem')
  const heights=()=>samples.map((_,i)=>stem.getZ(i))
  const initial=heights()
  assert.ok(initial.filter(h=>h>0).length>500)
  assert.equal(update(views.home,true),patch)
  assert.ok(!layer.root.visible)
  assert.equal(update(views.libraryNorth),patch)
  assert.ok(!patch.visible,'telephoto terrace uses its own close sprigs')
  update(views.shoreGrass)
  for(const [i,[x,y,z]] of samples.entries()){
    if(stem.getZ(i)>0)assert.ok(new T.Vector3(x,y,z).distanceTo(new T.Vector3(...views.shoreGrass.eye))>70)
  }
  update(views.home)
  assert.deepEqual(initial,heights())
  let released=false
  patch.geometry.addEventListener('dispose',()=>{released=true})
  assert.equal(update(views.overview),undefined)
  assert.ok(released)
  assert.notEqual(update(views.home),patch)
  update(views.overview)
  patch.material.dispose()
  atlas.dispose()
  console.log('Aerial bank',samples.length,'roots, shade samples',counts.map(c=>c.join('/')),'released and rebuilt')
}
