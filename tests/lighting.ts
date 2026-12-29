import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {shiftLens} from '../src/core/lens'
import {views} from '../src/core/views'
import {mirrorCamera} from '../src/world/reflections'
import {skies} from '../src/core/types'
import {Atmosphere} from '../src/world/atmosphere'
import {conditions,type Materials} from '../src/world/materials'
import {lighting} from '../src/world/skyPresets'
import {bridgeFrame,bridgeSill} from '../src/model/axialPlan'
import {casePoint,mast,mastU} from '../src/model/bridgeHardware'
import {deckProjection} from '../src/world/bridgeSun'
import {daylight,sunrise,afternoonSun,westSun} from '../src/world/twilight'

/** Check both the default and oblique sunlight after moving the shadow
 * camera. A retained light vector would move the sky but leave shadows
 * and moving meshes under the previous sun. */
export function checkLight(){
  const buttons=[...readFileSync('index.html','utf8').matchAll(/<button data-sky="(\w+)"/g)]
  assert.deepEqual(buttons.map(b=>b[1]),skies)
  const env=conditions(),direction=env.sun.value
  const groundSky=env.groundSky.value,groundBeam=env.groundBeam.value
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
    assert.equal(env.afternoon.value,+(to==='afternoon'))
    assert.equal(sky.clearSummer,!season&&(to==='sunny'||to==='afternoon'))
    if(to==='afternoon'){
      assert.equal(preset.direction,afternoonSun)
      assert.equal(preset.direct,7.4)
      assert.ok(Math.abs(T.MathUtils.radToDeg(Math.asin(direction.y))-27.8)<1e-8)
      assert.ok(Math.abs(T.MathUtils.radToDeg(Math.atan2(direction.x,-direction.z))+100.1)<1e-8)
      // Tip of the shadow of a 1 m post in campus coordinates.
      assert.ok(Math.abs(-direction.x/direction.y-1.867)<.003)
      assert.ok(Math.abs(-direction.z/direction.y+.333)<.003)
    }
    assert.equal(env.golden.value,+(to==='golden'))
    assert.equal(env.dawn.value,+(to==='dawn'))
    assert.equal(env.night.value,to==='dusk'?.49:+(to==='night'))
    assert.equal(env.twilight.value,+(to==='dusk'))
    assert.equal(env.rain.value,+(to==='rain'))
    assert.equal(env.clouds.value,to==='overcast'?.86:+(to==='rain'))
    assert.equal(sky.sun.color.getHex(),preset.sun)
    assert.equal(sky.sun.intensity,preset.direct)
    assert.equal(sky.hemi.intensity,preset.ambient)
    assert.equal(env.groundSky.value,groundSky)
    assert.equal(env.groundBeam.value,groundBeam)
    assert.ok(groundSky.equals(new T.Color(preset.sky).multiplyScalar(preset.ambient)))
    assert.ok(groundBeam.equals(new T.Color(preset.sun).multiplyScalar(preset.direct)))
    assert.equal(renderer.toneMappingExposure,preset.exposure)
    for(const fast of [true,false]){
      sky.tick(camera,new T.Vector3(-212,10,271),77,'medium',fast)
      assert.equal(sky.fog.near,to==='golden'?18:to==='rain'?51+camera.position.y*.81:132)
      assert.equal(sky.fog.far,(to==='golden'?920:to==='rain'?910:to==='night'?1550:1720)+camera.position.y*1.54)
      const lamp=sky.sun.position.clone().sub(sky.sun.target.position).normalize()
      assert.ok(lamp.distanceTo(direction)<1e-9&&direction.distanceTo(preset.direction)<1e-9)
      const m=scene.children.find(c=>c instanceof T.Mesh) as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
      if(fast||to==='sunny'||to==='afternoon')
        assert.equal(m.material,sky.motionSky().material)
      assert.equal(m.material.uniforms.sun.value,direction)
      assert.equal(m.material.uniforms.afternoon,env.afternoon)
      assert.equal(m.material.uniforms.golden,env.golden)
      assert.equal(m.material.uniforms.dawn,env.dawn)
    }
    n++
  }
  camera.position.y=600
  for(const frame of ['sunny','golden'] as const){
    sky.set(frame)
    sky.tick(camera,new T.Vector3(),920,'high')
    assert.equal(sky.fog.far,1720+camera.position.y*1.54)
    assert.ok(sky.fog.near>camera.position.y)
  }
  // Reconstruct the world-space floor point independently of the
  // compact shadow function. Verify both parapets and the lamp case.
  let corners=0
  for(const light of [daylight,sunrise,afternoonSun,westSun]){
    const layout=deckProjection(light)
    assert.equal(layout.side,light===westSun||light===afternoonSun?-1:1)
    for(let i=0;i<mast.count;i++)for(const end of [-.139,.149])for(let c=0;c<4;c++){
      const local=casePoint(c,end)
      const [along,h,inward]=local
      const position=new T.Vector3(...bridgeFrame.p(mastU(i)+along,bridgeSill+h,layout.side*(mast.v-inward)))
      const actual=position.addScaledVector(light,-h/light.y)
      const [u,v]=layout.project(local)
      const expected=new T.Vector3(...bridgeFrame.p(mastU(i)+u,bridgeSill,layout.side*(mast.v-v)))
      assert.ok(actual.distanceTo(expected)<1e-7,'projected lamp housing in wrong lane')
      assert.ok(layout.edges.every(e=>e.a*u+e.b*v-e.c<1e-6))
      corners++
    }
  }
  console.log(corners,'projected lamp corners')
  const west=(360+T.MathUtils.radToDeg(Math.atan2(westSun.x,-westSun.z)))%360
  const rise=T.MathUtils.radToDeg(Math.asin(westSun.y))
  assert.ok(Math.abs(west-270.52)<.02&&Math.abs(rise-12.46)<.02)
  console.log('Golden hour bearing and elevation',west.toFixed(2),rise.toFixed(2))
  // Check the exterior lens including its optical shift, and the actual
  // reflection pass with a horizontal reversal and overscan.
  const shot=views.sun
  camera.position.fromArray(shot.eye)
  camera.aspect=1000/667
  camera.fov=shot.fov!
  shiftLens(camera,shot.shift)
  camera.lookAt(new T.Vector3(...shot.aim))
  camera.rotateZ(T.MathUtils.degToRad(shot.roll!))
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const testPoint=(p:T.Vector3,x:number,y:number)=>{
    p.project(camera)
    assert.ok(Math.hypot((1+p.x)*500-x,(1-p.y)*333.5-y)<.15)
  }
  testPoint(westSun.clone().add(camera.position),218.65,169.87)
  testPoint(westSun.clone().setY(-westSun.y).add(camera.position),235.32,400.93)
  const reflection=new T.PerspectiveCamera()
  for(const plane of [-2.76,.079]){
    mirrorCamera(reflection,camera,plane)
    for(const mark of [[-130,4,190],[-340,31,38],[-102,17,50]]){
      const direct=new T.Vector3(...mark).project(camera)
      const mirror=new T.Vector3(...mark).setY(2*plane-mark[1]).project(reflection)
      assert.ok(Math.hypot(mirror.x+.906*direct.x,mirror.y-.906*direct.y)<1e-6)
    }
  }
  shiftLens(camera)
  camera.updateProjectionMatrix()
  assert.ok(!camera.view?.enabled)
  assert.equal(Math.abs(camera.projectionMatrix.elements[8])+Math.abs(camera.projectionMatrix.elements[9]),0)
  const bearing=T.MathUtils.radToDeg(Math.atan2(sunrise.x,-sunrise.z))
  const elevation=T.MathUtils.radToDeg(Math.asin(sunrise.y))
  assert.ok(Math.abs(bearing-82.03)<.02&&Math.abs(elevation-11.20)<.02)
  console.log('Skies',n,'transitions, both render paths. Morning bearing and elevation',bearing.toFixed(2),elevation.toFixed(2))
}
