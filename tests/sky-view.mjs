/** Exercise the production sky shaders on their own. The visible horizon,
 * landscape occlusion and reflections need a separate, full-scene check.
 * No network requests outside the local project assets. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='sky',shots='lakeSummer,bridgePhoto,gate,home',w='1000',h='667',times='0']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
const suite=shots.split(',').map(name=>{
  const [id,weather='sunny',season='summer']=name.split('@')
  return {name,id,weather,season}
})
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Atmosphere} from './src/world/atmosphere'
    import {conditions,noiseTexture} from './src/world/materials'
    import {views,frameView} from './src/core/views'
    import {skies} from './src/core/types'
    window.createView=async(width,height)=>{
      const aspect=width/height
      const renderer=new T.WebGLRenderer({antialias:false})
      renderer.setSize(width,height)
      renderer.outputColorSpace=T.SRGBColorSpace
      renderer.toneMapping=T.ACESFilmicToneMapping
      const scene=new T.Scene()
      const env=conditions()
      const world=new Atmosphere(scene,{env,noise:noiseTexture()},renderer)
      await world.addClouds()
      if(world.fieldState!=='ready')throw Error('Missing summer cloud map')
      const camera=new T.PerspectiveCamera(50,aspect,.1,5000)
      // Only the sky is drawn. The local rain segments live on layer one.
      window.skyView=({id,weather,season},t,motion)=>{
        const v=frameView(id,aspect)??views[id]
        if(!skies.includes(weather)||!v||!['summer','autumn'].includes(season))throw Error(id+' '+weather+' '+season)
        const focus=new T.Vector3(...v.aim)
        camera.position.fromArray(v.eye)
        camera.fov=v.fov||48
        camera.lookAt(focus)
        camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
        camera.updateProjectionMatrix()
        env.autumn.value=+(season==='autumn')
        world.set(weather)
        env.clock.value=t
        world.tick(camera,focus,camera.position.distanceTo(focus),'medium',motion)
        renderer.render(scene,camera)
        if(renderer.info.render.calls!==1)throw Error('Expected a single sky')
        return renderer.domElement.toDataURL().split(',')[1]
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:+w,height:+h,root:'public'})
try{
  await page.route(entry+'sky-view.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="zh-CN"></html>'}))
  await page.goto(entry+'sky-view.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(([a,b])=>window.createView(a,b),[+w,+h])
  for(const shot of suite)for(const time of times.split(',').map(Number))for(const fast of [false,true]){
    const pixels=await page.evaluate(([s,t,m])=>window.skyView(s,t,m),[shot,time,fast])
    const bytes=Buffer.from(pixels,'base64')
    const name=[shot.name,time,fast?'fast':'full'].join('-')
    await writeFile('artifacts/'+tag+'-'+name+'.png',bytes)
    console.log(name,createHash('sha256').update(bytes).digest('hex'))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
