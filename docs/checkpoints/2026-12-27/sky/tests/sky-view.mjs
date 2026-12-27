/** Exercise the production sky shaders on their own. The visible horizon,
 * landscape occlusion and reflections need a separate, full-scene check.
 * Add --city to inspect only the mapped skyline against the same sky.
 * With --compare=6, compare every channel to the same shader without
 * the lower sky shortcut. Timings include drawing and one pixel read.
 * No network requests outside the local project assets. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'

const city=process.argv.includes('--city')
const rounds=Number(process.argv.find(s=>s.startsWith('--compare='))?.split('=')[1]??0)
assert.ok(Number.isInteger(rounds)&&rounds>=0&&rounds<=32)
const [tag='sky',shots='lakeSummer,bridgePhoto,gate,home',w='1000',h='667',times='0']=process.argv.slice(2).filter(arg=>!arg.startsWith('--'))
assert(!process.env.CAMPUS_URL)
const suite=shots.split(',').map(name=>{
  const [id,weather='sunny',season='summer']=name.split('@')
  return {name,id,weather,season}
})
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Atmosphere,belowHorizon} from './src/world/atmosphere'
    import {conditions,noiseTexture} from './src/world/materials'
    import {views,frameView} from './src/core/views'
    import {shiftLens} from './src/core/lens'
    import {neighborhood,Skyline} from './src/world/neighbor'
    import {skies} from './src/core/types'
    window.createView=async(width,height,city,compare)=>{
      const aspect=width/height
      const renderer=new T.WebGLRenderer({antialias:city})
      renderer.setSize(width,height)
      renderer.outputColorSpace=T.SRGBColorSpace
      renderer.toneMapping=T.ACESFilmicToneMapping
      const scene=new T.Scene()
      const env=conditions()
      const world=new Atmosphere(scene,{env,noise:noiseTexture()},renderer)
      await world.addClouds()
      if(world.fieldState!=='ready')throw Error('Missing summer cloud map')
      const camera=new T.PerspectiveCamera(50,aspect,.1,5000)
      // Keep the local streaks on layer one. Bring only the city batch and
      // its reduced motion counterpart into the test, without any ground.
      let blocks,skyline
      if(city){
        const data=await (await fetch('./data/context.json')).json()
        skyline=new Skyline()
        const group=neighborhood(data,{env},skyline)
        blocks=group.children.find(n=>n.geometry.hasAttribute('cityStyle'))
        blocks.layers.set(0)
        skyline.mesh.layers.set(0)
        scene.add(blocks,skyline.mesh)
      }
      const clean=new Map()
      const gl=renderer.getContext()
      const x=new Uint8Array(width*height*4),y=new Uint8Array(x.length)
      // Same material, uniforms, camera and canvas, with one early return
      // removed. Read back pixels before measuring alternating submissions.
      window.skyCost=(rounds)=>{
        const sky=world.sky
        const newMat=sky.material
        if(!clean.has(newMat)){
          const old=newMat.clone()
          old.uniforms=newMat.uniforms
          old.fragmentShader=old.fragmentShader.replace(belowHorizon,'')
          if(old.fragmentShader===newMat.fragmentShader)throw Error('No horizon test')
          clean.set(newMat,old)
        }
        const old=clean.get(newMat)
        const draw=(next,bytes,all)=>{
          sky.material=next?newMat:old
          const begin=performance.now()
          renderer.render(scene,camera)
          gl.readPixels(0,0,all?width:1,all?height:1,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          return performance.now()-begin
        }
        draw(false,x,true)
        draw(true,y,true)
        let diff=0,total=0,peak=0
        for(let k=0;k<x.length;k++){
          const d=Math.abs(x[k]-y[k])
          if(d)diff++
          total+=d;peak=Math.max(peak,d)
        }
        const a=[],b=[]
        for(let j=0;j<rounds;j++){
          if(j%2){b.push(draw(true,y));a.push(draw(false,x))}
          else {a.push(draw(false,x));b.push(draw(true,y))}
        }
        sky.material=newMat
        if(gl.getError())throw Error('WebGL error')
        const ms=v=>v.map(t=>+t.toFixed(1))
        return {diff,peak,total,before:ms(a),after:ms(b)}
      }
      window.skyView=({id,weather,season},t,motion)=>{
        const v=frameView(id,aspect)??views[id]
        if(!skies.includes(weather)||!v||!['summer','autumn'].includes(season))throw Error(id+' '+weather+' '+season)
        const focus=new T.Vector3(...v.aim)
        camera.position.fromArray(v.eye)
        camera.fov=v.fov||48
        camera.lookAt(focus)
        camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
        shiftLens(camera,v.shift)
        camera.updateProjectionMatrix()
        env.autumn.value=+(season==='autumn')
        world.set(weather)
        env.clock.value=t
        world.tick(camera,focus,camera.position.distanceTo(focus),'medium',motion)
        if(city){
          camera.updateMatrixWorld()
          const frustum=new T.Frustum().setFromProjectionMatrix(
            new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
          skyline.tick(frustum,motion,{env})
          blocks.visible=!motion
        }
        if(compare)return window.skyCost(compare)
        renderer.render(scene,camera)
        const draws=1+Number(city&&(!motion||skyline.mesh.visible))
        if(renderer.info.render.calls!==draws)throw Error('Unexpected sky or skyline draw count')
        return renderer.domElement.toDataURL().split(',')[1]
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:+w,height:+h,root:'public'})
page.setDefaultTimeout(viewTimeout(60000))
try{
  await page.route(entry+'sky-view.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="zh-CN"></html>'}))
  await page.goto(entry+'sky-view.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(args=>window.createView(...args),[+w,+h,city,rounds])
  for(const shot of suite)for(const time of times.split(',').map(Number))for(const fast of [false,true]){
    const pixels=await page.evaluate(([s,t,m])=>window.skyView(s,t,m),[shot,time,fast])
    if(rounds){
      console.log(shot.name,fast?'moving':'still',JSON.stringify(pixels))
      assert.equal(pixels.diff,0,shot.name+' horizon branch changed the image')
      continue
    }
    const bytes=Buffer.from(pixels,'base64')
    const name=[shot.name,time,fast?'fast':'full'].join('-')
    await writeFile('artifacts/'+tag+'-'+name+'.png',bytes)
    console.log(name,createHash('sha256').update(bytes).digest('hex'))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
