/** Isolate the four rounded shrubs and the low beds by the library.
 * The core, the leafy pass, and the software movement path use the
 * production camera, shaders, and actual grounded mesh at a fixed clock.
 * No other trees, terrain, people, reflection or background are drawn. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'

const [tag='hedges',shots='libraryBank@afternoon',modes='core,full,far,move']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {Batch} from './src/model/batch'
  import {shoreSlopes,shoreHeight} from './src/model/shore'
  import {hedgeLamp,lakeHedges} from './src/model/libraryHedges'
  import {terraceLeaves,hedgeDistance} from './src/world/terraceLeaves'
  import {loadData,loadMap} from './src/core/assets'
  import {views} from './src/core/views'
  import {shiftLens} from './src/core/lens'
  import {conditions,Materials} from './src/world/materials'
  import {Motion,MotionTarget} from './src/world/motion'
  import {Atmosphere} from './src/world/atmosphere'
  window.setup=async()=>{
    const [layout,ground,atlas]=await Promise.all([loadData('layout.json'),loadMap('ground.webp'),loadMap('sprays.webp',true)])
    const env=conditions()
    const missing=()=>{throw Error('Unexpected model')}
    const m=new Materials(env,ground,null,null,missing,missing,missing,missing)
    m.sampling(1)
    await m.detail(()=>{})
    shoreSlopes(layout)
    env.edgeBulb.value.fromArray(hedgeLamp(shoreHeight))
    atlas.anisotropy=2
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.info.autoReset=false
    const scene=new T.Scene(),air=new Atmosphere(scene,m,renderer)
    const motion=new Motion(m,env.sun.value),target=new MotionTarget()
    const bush=detail=>{
      const batch=new Batch(m,detail)
      lakeHedges(batch,detail,shoreHeight)
      return batch.build('shore-library')
    }
    const near=bush(true),far=bush(false),sprigs=terraceLeaves(atlas,m)
    scene.add(near,far,sprigs)
    const camera=new T.PerspectiveCamera(48,1,.13,4700)
    camera.layers.enable(1)
    window.crop=({key,mode})=>{
      const [name,sky='sunny',season='summer']=key.split('@')
      const v=views[name]
      const walk=mode==='move'
      const [w,h]=name==='lakeSummer'?[1000,667]:[1024,682]
      renderer.setSize(w,h)
      const focus=new T.Vector3(...v.aim)
      camera.position.fromArray(v.eye)
      camera.aspect=w/h
      camera.fov=v.fov||48
      camera.lookAt(focus)
      camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
      const dist=focus.distanceTo(camera.position)
      const zoom=T.MathUtils.smoothstep(31-camera.fov,0,19)*T.MathUtils.smoothstep(dist,70,240)
      camera.near=T.MathUtils.clamp(Math.min(v.eye[1]*(.039+1.72*zoom),dist*.037),.13,34)
      camera.far=Math.max(4700,dist+3300)
      shiftLens(camera,v.shift)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      env.autumn.value=+(season==='autumn')
      env.clock.value=.36
      air.set(sky)
      air.tick(camera,focus,dist,'medium',walk)
      air.sky.visible=air.rain.visible=false
      scene.background=null
      const [x,y,z]=v.eye
      near.visible=!walk&&mode!=='far'&&Math.hypot(x+177,y*.8,z-55)<323
      far.visible=!near.visible
      const reach=hedgeDistance(x,z,camera.projectionMatrix.elements[5])
      sprigs.visible=mode==='full'&&reach<72
      renderer.info.reset()
      if(walk){
        motion.set(far,true)
        try{target.draw(renderer,scene,camera)}finally{motion.set(far,false)}
      }else renderer.render(scene,camera)
      if(renderer.getContext().getError())throw Error('WebGL error')
      const {calls,triangles}=renderer.info.render
      return {png:renderer.domElement.toDataURL().split(',')[1],calls,triangles,reach,sprigs:sprigs.visible}
    }
    return {sprays:sprigs.geometry.index.count/6,
      bytes:Object.values(sprigs.geometry.attributes).reduce((n,v)=>n+v.array.byteLength,sprigs.geometry.index.array.byteLength)}
  }
`},platform:'browser',bundle:true,write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {page,browser,errors}=await open({root:'public',width:1024,height:682})
page.setDefaultTimeout(viewTimeout(80000))
try{
  await page.route(entry+'garden.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'garden.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const data=await page.evaluate(()=>window.setup())
  console.log('Terrace shoots',data.sprays,'bytes',data.bytes)
  for(const key of shots.split(',')){
    let core
    for(const mode of modes.split(',')){
      assert(['core','full','move','far'].includes(mode))
      const {png,calls,triangles,reach,sprigs}=await page.evaluate(args=>window.crop(args),{key,mode})
      assert(calls&&triangles)
      console.log(key,mode,calls,triangles,reach.toFixed(2),sprigs)
      if(mode==='core')core=png
      if(core&&mode==='full'&&!sprigs)assert.equal(png===core,true,'unexpected change outside planting range')
      await writeFile('artifacts/'+tag+'-'+key+'-'+mode+'.png',Buffer.from(png,'base64'))
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
