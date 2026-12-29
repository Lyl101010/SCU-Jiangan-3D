/** Exercise the production sky shaders on their own. The visible horizon,
 * landscape occlusion and reflections need a separate, full-scene check.
 * Use --solar with quay@afternoon,quay@afternoon@autumn at 1000x667
 * or 512x341 for a disc-size and motion-continuity regression check.
 * Add --city to inspect only the mapped skyline against the same sky.
 * No network requests outside the local project assets. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const city=process.argv.includes('--city'),solar=process.argv.includes('--solar')
const [tag='sky',shots='lakeSummer,bridgePhoto,gate,home',w='1000',h='667',times='0']=process.argv.slice(2).filter(arg=>!arg.startsWith('--'))
assert(!process.env.CAMPUS_URL)
const suite=shots.split(',').map(name=>{
  const [id,weather='sunny',season='summer']=name.split('@')
  return {name,id,weather,season}
})
if(solar)assert.ok(!city&&suite.every(s=>s.id==='quay'&&s.weather==='afternoon')&&
  ['1000x667','512x341'].includes(w+'x'+h),'Use the two clear quay test sizes')
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Atmosphere} from './src/world/atmosphere'
    import {conditions,noiseTexture} from './src/world/materials'
    import {views,frameView} from './src/core/views'
    import {shiftLens} from './src/core/lens'
    import {neighborhood,Skyline} from './src/world/neighbor'
    import {skies} from './src/core/types'
    // Project the nominal solar limb through the real camera. This checks
    // the rendered angular size independently of the shader's smoothing.
    function solarDisc(renderer,camera,sun){
      const gl=renderer.getContext()
      const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
      const up=new T.Vector3(0,1,0)
      const a=new T.Vector3().crossVectors(up,sun).normalize()
      const b=new T.Vector3().crossVectors(sun,a)
      const radius=Math.tan(Math.asin(695700000/149597870700))
      const project=d=>{
        const p=d.clone().transformDirection(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
        return [.5*w*(1+p.x),.5*h*(1-p.y)]
      }
      const centre=project(sun)
      const rim=Array.from({length:128},(_,i)=>{
        const t=i*Math.PI/64
        return project(sun.clone().addScaledVector(a,radius*Math.cos(t)).addScaledVector(b,radius*Math.sin(t)))
      })
      const span=points=>[0,1].map(i=>{
        const axis=points.map(p=>p[i])
        return Math.max(...axis)-Math.min(...axis)
      })
      const expected=span(rim)
      const pixels=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const points=[]
      // Measure only the white component containing the projected centre.
      // A detached sunlit cloud passed nearby at t=96 in the summer view.
      const queue=[centre.map(Math.floor)],seen=new Set()
      while(queue.length){
        const [x,y]=queue.pop()
        if(x<0||x>=w||y<0||y>=h)continue
        const j=4*((h-1-y)*w+x)
        if(seen.has(j)||Math.min(pixels[j],pixels[j+1],pixels[j+2])<253)continue
        seen.add(j)
        points.push([x+.5,y+.5])
        if(points.length>4096)throw Error('Overexposed solar region')
        queue.push([x-1,y],[x+1,y],[x,y-1],[x,y+1])
      }
      if(!points.length)throw Error('Missing sun')
      const offset=centre.map((c,i)=>points.reduce((s,p)=>s+p[i],0)/points.length-c)
      return {expected,actual:span(points).map(n=>n+1),centre,offset,count:points.length}
    }
    window.createView=async(width,height,city)=>{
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
      window.skyView=({id,weather,season},t,motion,solar)=>{
        const v=frameView(id,aspect,height)??views[id]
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
        renderer.render(scene,camera)
        const draws=1+Number(city&&(!motion||skyline.mesh.visible))
        if(renderer.info.render.calls!==draws)throw Error('Unexpected sky or skyline draw count')
        const disc=solar?solarDisc(renderer,camera,env.sun.value):undefined
        return {disc,pixels:renderer.domElement.toDataURL().split(',')[1]}
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:+w,height:+h,root:'public'})
try{
  await page.route(entry+'sky-view.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="zh-CN"></html>'}))
  await page.goto(entry+'sky-view.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(([a,b,c])=>window.createView(a,b,c),[+w,+h,city])
  let previous
  for(const shot of suite)for(const time of times.split(',').map(Number))for(const fast of [false,true]){
    const {pixels,disc}=await page.evaluate(args=>window.skyView(...args),[shot,time,fast,solar])
    const bytes=Buffer.from(pixels,'base64')
    const name=[shot.name,time,fast?'fast':'full'].join('-')
    await writeFile('artifacts/'+tag+'-'+name+'.png',bytes)
    const hash=createHash('sha256').update(bytes).digest('hex')
    if(solar){
      const {actual,expected,offset,count}=disc
      assert.ok(actual.every((n,i)=>Math.abs(n-expected[i])<=1.4),name+' disc '+actual+' vs '+expected)
      assert.ok(Math.hypot(...offset)<.8,name+' centre '+offset)
      if(fast)assert.equal(hash,previous,name+' moving sky changed')
      console.log(name,actual,expected.map(x=>+x.toFixed(2)),count)
      previous=hash
    }else console.log(name,hash)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
