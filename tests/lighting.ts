import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {skies} from '../src/core/types'
import {Atmosphere} from '../src/world/atmosphere'
import {conditions,type Materials} from '../src/world/materials'
import {lighting} from '../src/world/skyPresets'
import {sunrise} from '../src/world/twilight'

/** Check both the default and oblique sunlight after moving the shadow
 * camera. A retained light vector would move the sky but leave shadows
 * and moving meshes under the previous sun. */
export function checkLight(){
  const buttons=[...readFileSync('index.html','utf8').matchAll(/<button data-sky="(\w+)"/g)]
  assert.deepEqual(buttons.map(b=>b[1]),skies)
  const env=conditions(),direction=env.sun.value
  const renderer={shadowMap:{}} as T.WebGLRenderer
  const scene=new T.Scene(),sky=new Atmosphere(scene,{env} as Materials,renderer)
  const camera=new T.PerspectiveCamera(55,1.45,.1,5000)
  camera.position.set(-160,1.95,200)
  let n=0
  for(const season of [1,0])for(const from of skies)for(const to of skies){
    env.autumn.value=season
    sky.set(from)
    sky.tick(camera,new T.Vector3(515,3,-303),520,'high')
    sky.set(to)
    const preset=lighting(to,!!season)
    assert.equal(env.sun.value,direction)
    assert.ok(Math.abs(direction.length()-1)<1e-9)
    assert.equal(env.dawn.value,+(to==='dawn'))
    assert.equal(env.night.value,to==='dusk'?.49:+(to==='night'))
    assert.equal(env.twilight.value,+(to==='dusk'))
    assert.equal(env.rain.value,+(to==='rain'))
    assert.equal(env.clouds.value,to==='overcast'?.86:+(to==='rain'))
    assert.equal(sky.sun.color.getHex(),preset.sun)
    assert.equal(sky.sun.intensity,preset.direct)
    assert.equal(sky.hemi.intensity,preset.ambient)
    assert.equal(renderer.toneMappingExposure,preset.exposure)
    for(const fast of [true,false]){
      sky.tick(camera,new T.Vector3(-212,10,271),77,'medium',fast)
      const lamp=sky.sun.position.clone().sub(sky.sun.target.position).normalize()
      assert.ok(lamp.distanceTo(direction)<1e-9&&direction.distanceTo(preset.direction)<1e-9)
      const m=scene.children.find(c=>c instanceof T.Mesh) as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
      assert.equal(m.material.uniforms.sun.value,direction)
      assert.equal(m.material.uniforms.dawn,env.dawn)
    }
    n++
  }
  const bearing=T.MathUtils.radToDeg(Math.atan2(sunrise.x,-sunrise.z))
  const elevation=T.MathUtils.radToDeg(Math.asin(sunrise.y))
  assert.ok(Math.abs(bearing-102.84)<.02&&Math.abs(elevation-11.25)<.02)
  console.log('Skies',n,'transitions, both render paths. Morning bearing and elevation',bearing.toFixed(2),elevation.toFixed(2))
}
