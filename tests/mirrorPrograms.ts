import {strict as assert} from 'node:assert'
import * as T from 'three'
import {MirrorPrograms} from '../src/world/mirrorPrograms'
import {toneOnEveryTarget} from '../src/world/targetTone'
import {Planting} from '../src/world/planting'
import type {Materials} from '../src/world/materials'

export function checkMirrorPrograms(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),shared=new MirrorPrograms()
  const saved=scene.background=new T.Color(0x8aa0dd)
  scene.fog=new T.FogExp2(0xc3dceb,.21)
  const g=new T.BoxGeometry(),wall=new T.MeshStandardMaterial()
  const front=new T.Mesh(g,wall),ground=new T.Mesh(g,new T.MeshBasicMaterial())
  ground.layers.set(1)
  const spray=new T.Points(g,new T.ShaderMaterial({fragmentShader:toneOnEveryTarget+'\n#include <colorspace_fragment>'}))
  spray.layers.set(1);spray.layers.enable(4)
  const atlas=new T.Texture()
  const trees=new Planting({env:{},noise:atlas} as unknown as Materials,atlas,atlas,{value:new T.Vector4()})
  const crown=trees.make([[-200,12,10,1]])
  scene.add(front,ground,spray,crown)
  wall.customProgramCacheKey=()=>'wall'
  wall.onBeforeCompile=s=>{s.uniforms.wall={value:42}}
  shared.prepare(scene)
  const version=wall.version
  assert.ok(version&&spray.material.version)
  shared.prepare(scene)
  assert.equal(wall.version,version)
  assert.equal(ground.material.version,0)
  assert.match(wall.customProgramCacheKey(),/^wall-/)
  const shader={fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}} as T.WebGLProgramParametersWithUniforms
  const rt=new T.WebGLRenderTarget(6,4,{type:T.HalfFloatType})
  const original=rt.texture.colorSpace
  const driver={
    setRenderTarget(t:T.WebGLRenderTarget){assert.equal(t,rt)},
    render(){
      assert.ok(shader.uniforms.inMirror.value)
      assert.ok(shader.uniforms.mirrorFog.value.equals(scene.fog!.color))
      assert.equal(rt.texture.colorSpace,T.SRGBColorSpace)
      assert.notEqual(scene.background,saved)
      throw Error('interrupted draw')
    }
  } as unknown as T.WebGLRenderer
  wall.onBeforeCompile(shader,driver)
  assert.equal(shader.uniforms.wall.value,42)
  assert.equal(shader.uniforms.inMirror.value,false)
  assert.match(shader.fragmentShader,/inMirror \? mirrorFog : fogColor/)
  assert.equal(shader.fragmentShader.match(/if\(!inMirror\)/g)?.length,2)
  // The moving crown uses ACES, but the very same shader source also
  // draws stationary trees. Their reflected light must stay linear.
  const tree={fragmentShader:crown.material.fragmentShader,uniforms:{}} as T.WebGLProgramParametersWithUniforms
  crown.material.onBeforeCompile(tree,driver)
  assert.match(tree.fragmentShader,/if\(!inMirror\)\{\s*#include <tonemapping_fragment>/,
    'Stationary tree reflections must bypass the display transform')
  const drops={fragmentShader:spray.material.fragmentShader,uniforms:{}} as T.WebGLProgramParametersWithUniforms
  spray.material.onBeforeCompile(drops,driver)
  assert.ok(drops.fragmentShader.includes(toneOnEveryTarget))
  assert.equal(drops.fragmentShader.match(/if\(!inMirror\)/g)?.length,1)
  assert.throws(()=>shared.draw(driver,scene,camera,rt),/interrupted draw/)
  assert.equal(shader.uniforms.inMirror.value,false)
  assert.equal(scene.background,saved)
  assert.equal(rt.texture.colorSpace,original)
  assert.ok(!(rt as T.WebGLRenderTarget&{isXRRenderTarget?:boolean}).isXRRenderTarget)
  console.log('Reflection programs: keep stationary trees linear, preserve material hooks, spray and fog, restore buffer and scene on interruption')
}
