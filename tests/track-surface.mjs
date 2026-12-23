/** Isolate the real field and both surface programs. Captures are the
 * calibration camera at full resolution without UI, trees or buildings. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='track',list='sunny,sunny-fast,night,night-fast',tier='medium']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL&&['low','medium','high'].includes(tier))
const script=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {views} from './src/core/views'
    import {Triangles} from './src/core/geometry'
    import {conditions,Materials} from './src/world/materials'
    import {Motion} from './src/world/motion'
    import {Atmosphere} from './src/world/atmosphere'
    import {track} from './src/model/trackPlan'
    import {viewport} from './data/track-turn.json'

    window.prepare=async tier=>{
      const [data,ground,trees]=await Promise.all([
        loadData('layout.json'),loadMap('ground.webp'),loadMap('trees.webp',true)])
      const env=conditions(),scene=new T.Scene()
      const m=new Materials(env,ground,null,trees)
      m.sampling(tier==='high'?4:1)
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
      renderer.toneMapping=T.ACESFilmicToneMapping
      const air=new Atmosphere(scene,m,renderer)
      air.sky.visible=false
      const g=new Triangles()
      g.face(data.areas.find(a=>a.id==='w599640325').plan,track.paintHeight,0xffffff)
      const field=new T.Mesh(g.bake(),m.floor('asphalt',0,'running-track'))
      field.receiveShadow=true
      field.layers.set(1)
      scene.add(field)
      if(tier!=='low')await m.detail(()=>{})
      const motion=new Motion(m,env.sun.value)
      const {eye,aim,fov,roll}=views.trackTurn
      const [w,h]=viewport
      const camera=new T.PerspectiveCamera(fov,w/h,.13,4700)
      camera.layers.enable(1)
      camera.position.set(...eye)
      const focus=new T.Vector3(...aim)
      camera.lookAt(focus)
      camera.rotateZ(T.MathUtils.degToRad(roll))
      camera.updateMatrixWorld()
      renderer.setSize(w,h)
      window.draw=shot=>{
        const [weather,mode]=shot.split('-')
        motion.set(field,false)
        air.set(weather)
        env.clock.value=.35
        scene.background=null
        air.rain.visible=false
        air.tick(camera,focus,camera.position.distanceTo(focus),tier)
        if(mode==='fast')motion.set(field,true)
        renderer.render(scene,camera)
        const {calls,triangles}=renderer.info.render
        return {png:renderer.domElement.toDataURL().split(',')[1],calls,triangles,
          fast:field.material.isShaderMaterial===true}
      }
    }
  `},write:false,platform:'browser',bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:1039,height:693,root:'public'})
try{
  await page.route(entry+'track.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'track.html')
  await page.addScriptTag({content:script.outputFiles[0].text})
  await page.evaluate(q=>window.prepare(q),tier)
  for(const key of list.split(',')){
    const {png,calls,triangles,fast}=await page.evaluate(k=>window.draw(k),key)
    assert(calls>0&&triangles>0)
    assert.equal(fast,key.endsWith('-fast'))
    await writeFile('artifacts/'+tag+'-'+key+'.png',Buffer.from(png,'base64'))
    console.log('Track',key,calls,triangles)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
