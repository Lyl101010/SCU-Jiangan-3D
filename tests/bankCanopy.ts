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
  assert.equal(width,512)
  assert.equal(height,768)
  const counts:number[][]=[]
  const spans=[256,256,128,128]
  let offset=0
  for(const [region,rows] of spans.entries()){
    const cover=[0,0]
    const area=width*rows
    for(let j=0;j<area;j++){
      const u=j%width,v=Math.floor(j/width)
      const k=(j+offset)*2
      if(region===3)assert.equal(bytes![k],bytes![k-2*area],'root contact must not move with the sun')
      for(const c of [0,1])if(bytes![k+c]){
        cover[c]++
        assert.ok(u>0&&u<width-1&&v>0&&v<rows-1,'unbuffered meadow edge '+[region,u,v])
      }
    }
    counts.push(cover)
    if(region<2)assert.ok(cover[0]>10000&&cover[1]>cover[0]&&cover[1]<area*.28)
    else{
      assert.ok(cover[0]>2000&&cover[1]>1000&&Math.max(...cover)<area*.52)
    }
    offset+=area
  }
  assert.equal(offset,width*height)
  shade.dispose()
  // A whole shore is the wrong control for direction. Some east-facing
  // slopes get no direct afternoon sun. Isolate a level and a steep tuft.
  for(const dx of [0,-1.4]){
    const test=meadowShade(data,[[-366,0,50,.85,0,dx,0,7,.5]])
    const field=test.image.data!
    const centre=(preset:number,c:number)=>{
      let weight=0,sum=0
      for(let v=0;v<128;v++)for(let u=0;u<width;u++){
        const value=field[2*((512+preset*128+v)*width+u)+c]
        weight+=value;sum+=value*(v+.5)
      }
      return weight?sum/weight:null
    }
    const root=centre(0,0)!,sun=centre(0,1),late=centre(1,1)
    assert.ok(Math.abs(root-64)<.02&&root===centre(1,0))
    assert.ok(sun!==null&&sun<root-.4)
    if(dx===0){
      assert.ok(late!==null&&late>root+.4)
      assert.ok(Math.abs(root-sun-8*.85*.338*1.03)<.08)
    }else assert.equal(late,null,'no direct afternoon light on the steep face')
    console.log('tuft projection',dx,sun?.toFixed(2),root.toFixed(2),late?.toFixed(2)??'shade')
    test.dispose()
  }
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
