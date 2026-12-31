/** Draw the real terrain and plaza without the foreground buildings.
 * --bridge keeps both decks in the sun or bridgePhoto camera. Checks use
 * check_plaza_ring.py, check_plaza_inlays.py, check_bridge_glints.py
 * check_bridge_day.py or measure_landing.py. */
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {writeFile,readFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'

assert.ok(!process.env.CAMPUS_URL,'local ring diagnostic only')
const [tag='island',arg='sunny,overcast,rain,night']=process.argv.slice(2)
const weathers=arg.split(',')
const bridge=process.argv.includes('--bridge')
const shot=process.argv.find(s=>s.startsWith('--view='))?.slice(7)||(bridge?'sun':'plazaRing')
const driveViews=JSON.parse(await readFile('tests/drive-cameras.json','utf8'))
const road=Object.hasOwn(driveViews,shot)
if(bridge)assert.ok(['sun','bridgePhoto','bridgeBeds','treeCourse'].includes(shot),'check the bridge cameras')
if(shot==='treeCourse')assert.ok(bridge,'the tree walk belongs to the bridge model')
assert.ok(road||['plazaRing','sun','library','qiming','qimingEnd','home','bridgePhoto','bridgeBeds','treeCourse'].includes(shot),'unknown paving viewpoint')
if(process.argv.includes('--stress'))assert.equal(shot,'plazaRing')
const sideStep=process.argv.includes('--side-step')
if(sideStep)assert.ok(road||shot==='library'||shot==='qiming'||shot==='qimingEnd'||shot==='treeCourse')
assert.ok(weathers.every(w=>['sunny','overcast','rain','night','golden','dawn','afternoon','dusk'].includes(w)))
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {views} from './src/core/views'
  import {shiftLens} from './src/core/lens'
  import {loadData,loadMap} from './src/core/assets'
  import {Batch} from './src/model/batch'
  import {parkedCar} from './src/model/campusCar'
  import {islandCars} from './src/model/islandParking'
  import {knowledgePlaza} from './src/model/plaza'
  import {bridgeFrame,longBridge} from './src/model/axial'
  import {Materials,conditions} from './src/world/materials'
  import {Atmosphere} from './src/world/atmosphere'
  import {Motion} from './src/world/motion'
  import {lightAxes} from './src/world/crownShade'
  import {HallView} from './src/world/hallView'
  import {terrain} from './src/world/terrain'
  import {meadowShade} from './src/world/meadowLight'
  window.sample=async({detail,autumn,shot,bridge,rail,drive,cars,low})=>{
    const [data,earth,ground,trees]=await Promise.all([
      loadData('layout.json'),loadData('earth.json'),loadMap('ground.webp'),loadMap('trees.webp',true)])
    const hall=new HallView(data,await loadData('canopy.json'))
    const env=conditions(),m=new Materials(env,ground,trees,trees,null,null,null,()=>meadowShade(data),hall,null,[])
    if(cars)m.drive.update(islandCars(data))
    env.autumn.value=autumn?1:0
    const scene=new T.Scene(),r=new T.WebGLRenderer({preserveDrawingBuffer:true})
    const [width,height]=shot==='sun'?[1000,667]:drive||shot==='bridgeBeds'||shot==='treeCourse'?[1056,676]:
      shot==='home'?[1280,800]:shot==='library'||shot==='bridgePhoto'||shot==='qiming'||shot==='qimingEnd'?[1024,682]:[900,600]
    r.setSize(width,height)
    r.toneMapping=T.ACESFilmicToneMapping
    const motion=new Motion(m,env.sun.value),air=new Atmosphere(scene,m,r)
    air.sky.visible=false
    const {land}=terrain(data,earth,m)
    // Keep the original positions, normals, UVs and materials.
    const streets=new T.Group()
    for(const o of land.children.slice()){
      if(['road','grass','plaza','curb','path','paving','知识广场 · 斜铺小砖','知识广场 · 浅色双线','启明楼 · 银杏树下','路面标识'].includes(o.name))streets.add(o)
    }
    if(!streets.getObjectByName('road')||!streets.getObjectByName('grass'))throw Error('missing mapped surface')
    if(!streets.getObjectByName('知识广场 · 浅色双线'))throw Error('missing inlaid stones')
    if(detail){
      // Build the moving material first, as on a slow network. Both
      // programs must follow the later change in tile scale.
      const road=streets.getObjectByName('road')
      const surface=road.material
      motion.set(streets,true)
      const fast=road.material
      if(!fast.defines.ROAD_PAVING||fast.uniforms.roadRelief.value.z!==0)throw Error('unexpected initial asphalt')
      motion.set(streets,false)
      await m.detail(()=>{})
      // Loading relief after the motion program exists must not leave a
      // stale map, nor allocate another image for the moving surface.
      const {roadNormal,roadRelief}=fast.uniforms
      if(!surface.normalMap||roadNormal.value!==surface.normalMap||
          !roadRelief.value.equals(new T.Vector3(surface.normalMap.repeat.x,
            surface.normalMap.repeat.y,surface.normalScale.x)))throw Error('asphalt maps diverged')
      motion.set(streets,true)
      if(road.material!==fast)throw Error('asphalt program replaced')
      motion.set(streets,false)
      const map=m.texture('grass')
      if(map.image.width!==512||Math.abs(map.repeat.x-.27)>.00001)throw Error('grass detail missing')
    }
    scene.add(streets)
    // Eye 1.65 m above the paving. Look along it towards the nearest ring.
    const view=shot==='treeCourse'?{
      eye:bridgeFrame.p(16.35,1.749,6.5),aim:bridgeFrame.p(17.04,.099,10.26),fov:62
    }:drive||views[shot]
    const cam=new T.PerspectiveCamera(view.fov,width/height)
    const at=new T.Vector3(...view.aim)
    cam.position.fromArray(view.eye)
    cam.lookAt(at)
    cam.rotateZ(T.MathUtils.degToRad(view.roll||0))
    shiftLens(cam,view.shift)
    // Use the campus depth range at this 48-degree lens. A walking
    // near plane at an aerial altitude can erase millimetre offsets.
    if(shot==='plazaRing'&&view.fov!==48)throw Error('Check lens and depth for plazaRing')
    const dist=cam.position.distanceTo(at)
    cam.far=Math.max(4700,dist+3300)
    cam.updateProjectionMatrix()
    cam.layers.enable(1)
    cam.updateMatrixWorld()
    const shapes=[false,true].map(fast=>{
      const b=new Batch(m)
      knowledgePlaza(b,data,!fast)
      const obj=b.build('plaza')
      if(cars){
        const vehicles=new Batch(m)
        for(const car of islandCars(data))parkedCar(vehicles,car,!fast)
        obj.add(vehicles.build('island-cars'))
      }
      if(bridge){
        const crossing=new Batch(m)
        longBridge(crossing,!fast)
        obj.add(crossing.build('long'))
      }
      motion.set(obj,fast)
      scene.add(obj)
      return obj
    })
    const gl=r.getContext()
    return (weather,fast,scenario)=>{
      cam.position.fromArray(view.eye)
      cam.near=scenario==='near'?.13:T.MathUtils.clamp(Math.min(cam.position.y*.039,dist*.037),.13,34)
      if(scenario==='slide')cam.position.x+=.18
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      shapes[0].visible=!fast
      shapes[1].visible=fast
      air.set(weather)
      air.tick(cam,at,cam.position.distanceTo(at),low?'low':'medium',fast)
      // Enable the analytic silhouette without adding trees and posts.
      // Full production shots exercise its overlap with the atlas.
      if(rail)m.crowns.field.shadeAxes.value.copy(lightAxes(env.sun.value))
      motion.set(streets,fast)
      r.render(scene,cam)
      if(gl.getError())throw Error('WebGL error')
      return [r.info.render.calls,r.info.render.triangles,r.domElement.toDataURL().split(',')[1]]
    }
  }
`},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
page.setDefaultTimeout(viewTimeout(100000))
try{
  const url=entry+'ring-test.html'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url)
  await page.addScriptTag({content:script.outputFiles[0].text})
  await page.evaluate(async settings=>{window.capture=await window.sample(settings)},{
    shot,bridge,drive:driveViews[shot],cars:process.argv.includes('--cars'),low:process.argv.includes('--low'),
    rail:process.argv.includes('--rail-shadow'),detail:process.argv.includes('--detail'),autumn:process.argv.includes('--autumn')
  })
  // A stationary draw would update the Three.js texture transform.
  // Draw the moving material first when checking a late detail map.
  const modes=process.argv.includes('--detail')?[true,false]:[false,true]
  for(const fast of modes)for(const sky of weathers){
    const [calls,triangles,raw]=await page.evaluate(([weather,motion])=>window.capture(weather,motion),[sky,fast])
    const name=tag+'-'+sky+'-'+(fast?'moving':'still')
    console.log(name,calls,triangles)
    assert.ok(calls>1&&triangles>1000)
    await writeFile('artifacts/'+name+'.png',Buffer.from(raw,'base64'))
    if(sky==='sunny'&&(sideStep||process.argv.includes('--stress'))){
      for(const scenario of sideStep?['slide']:['near','slide']){
        const [, ,shot]=await page.evaluate(args=>window.capture(...args),[sky,fast,scenario])
        await writeFile('artifacts/'+name+'-'+scenario+'.png',Buffer.from(shot,'base64'))
      }
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
