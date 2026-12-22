import {strict as assert} from 'node:assert'
import * as T from 'three'
import {MirrorPrograms} from '../src/world/mirrorPrograms'

export function checkMirrorPrograms(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),shared=new MirrorPrograms()
  const saved=scene.background=new T.Color(0x8aa0dd)
  scene.fog=new T.FogExp2(0xc3dceb,.21)
  const g=new T.BoxGeometry(),wall=new T.MeshStandardMaterial()
  const front=new T.Mesh(g,wall),ground=new T.Mesh(g,new T.MeshBasicMaterial())
  ground.layers.set(1)
  const spray=new T.Points(g,new T.ShaderMaterial())
  spray.layers.set(1);spray.layers.enable(4)
  scene.add(front,ground,spray)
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
  assert.throws(()=>shared.draw(driver,scene,camera,rt),/interrupted draw/)
  assert.equal(shader.uniforms.inMirror.value,false)
  assert.equal(scene.background,saved)
  assert.equal(rt.texture.colorSpace,original)
  assert.ok(!(rt as T.WebGLRenderTarget&{isXRRenderTarget?:boolean}).isXRRenderTarget)
  console.log('Reflection programs: preserve material hooks, spray and fog, restore buffer and scene on interruption')
}
