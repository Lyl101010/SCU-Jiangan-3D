/** The inner elevation, isolated from the shell, fence and courtyard.
 * Render both paths and perturb only the reflection, lighting or texture. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline comparison only')
const tag=process.argv[2]||'service'
const code=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {lighting} from './src/world/skyPresets'
    import {views} from './src/core/views'
    import {Batch,release} from './src/model/batch'
    import {serviceWindows,coolingYard} from './src/model/wingService'
    window.measure=async()=>{
      const [campus,trees,ground]=await Promise.all([
        loadData('layout.json'),loadMap('trees.webp',true),loadMap('ground.webp')])
      const env=conditions()
      const materials=new Materials(env,ground,trees,trees)
      const scene=new T.Scene()
      const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
      const width=640,height=424
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      scene.background=new T.Color(0x93b7cf)
      const hemi=new T.HemisphereLight(0xecf5ff,0xffe1c7,1.75)
      const direct=new T.DirectionalLight(0xffeaca,2.15)
      direct.position.copy(env.sun.value)
      scene.add(hemi,direct)
      const gl=renderer.getContext(),results=[]
      const read=(camera,target)=>{
        if(target)target.draw(renderer,scene,camera)
        else renderer.render(scene,camera)
        const rgb=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Entry material failed to draw')
        return rgb
      }
      const changes=(a,b)=>{
        let delta=0
        for(let i=0;i<a.length;i+=4)
          if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>6)delta++
        return delta
      }
      const shot=views.wingLouvres
      const camera=new T.PerspectiveCamera(shot.fov,width/height,.08,250)
      camera.position.fromArray(shot.eye)
      camera.lookAt(...shot.aim)
      camera.rotateZ(T.MathUtils.degToRad(shot.roll))
      const quick=new Motion(materials,env.sun.value),moving=new MotionTarget()
      const b=campus.buildings.find(o=>o.id==='w604436543')
      const batch=new Batch(materials)
      serviceWindows(batch,b.plan[0],b.height,true)
      coolingYard(batch,b.plan[0],true,()=>.07)
      const outer=batch.build(b.id)
      scene.add(outer)
      const facade=outer.getObjectByName('courtGlass')
      const grille=outer.getObjectByName('courtVent')
      const map=grille.material.map
      const photos=[]
      const png=name=>photos.push([name,renderer.domElement.toDataURL().split(',')[1]])
      function sky(name){
        const light=lighting(name,false)
        env.night.value=light.night
        env.clouds.value=light.clouds
        env.sun.value.copy(light.direction)
        hemi.color.setHex(light.sky)
        hemi.groundColor.setHex(light.ground)
        hemi.intensity=light.ambient
        direct.position.copy(light.direction)
        direct.color.setHex(light.sun)
        direct.intensity=light.direct
        renderer.toneMappingExposure=light.exposure
      }
      let original,windows
      const diff=(p,q,i)=>Math.max(Math.abs(p[i]-q[i]),Math.abs(p[i+1]-q[i+1]),Math.abs(p[i+2]-q[i+2]))
      // For the same pixels of glass, measure the change caused by
      // starting a gesture. Exclude the one-pixel border smoothed by
      // the moving pass, shadows on the cabinet and the exterior frame.
      function compare(a,b,mask){
        const change=[]
        let painted=0
        for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
          const i=4*(width*y+x)
          if(![i,i+4,i-4,i+width*4,i-width*4].every(j=>diff(a,mask,j)>6))continue
          change.push(diff(a,b,i))
          if(a[i+1]-a[i]>15)painted++
        }
        change.sort((a,b)=>a-b)
        return {samples:change.length,painted,median:change[change.length>>1],p95:change[Math.floor(change.length*.95)]}
      }
      let transition
      for(const fast of [false,true]){
        quick.set(scene,fast)
        const draw=()=>read(camera,fast?moving:undefined)
        sky('overcast')
        const day=draw()
        const key=fast?'moving':'rest'
        png(key)
        sky('sunny')
        const clear=draw()
        env.autumn.value=1
        const gold=draw()
        env.autumn.value=0
        sky('night')
        const night=draw()
        png(key+'-night')
        sky('overcast')
        facade.visible=false
        const off=draw()
        if(fast)transition=compare(original,day,windows)
        else{original=day;windows=off}
        grille.visible=false
        const blank=draw()
        grille.visible=facade.visible=true
        const bound=!fast||(grille.material.uniforms.grating.value===map&&
          facade.material.uniforms.hallTree.value===trees&&facade.material.uniforms.hallNoise.value===materials.noise)
        results.push({key,bound,area:changes(day,off),slats:changes(off,blank),
          clear:changes(day,clear),season:changes(clear,gold),night:changes(night,clear),repeat:changes(day,draw())})
        quick.set(scene,false)
      }
      release(outer)
      renderer.dispose()
      return {results,photos,transition}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'service.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'service.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {results,photos,transition}=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  for(const [name,content] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(content,'base64'))
  for(const test of results){
    console.log('B service wall',test)
    assert(test.bound&&test.season>100)
    assert.equal(test.repeat,0)
    assert(test.area>15000&&test.slats>5000&&test.clear>8000&&test.night>15000)
  }
  console.log('Starting movement on the B curtain wall',transition)
  assert(transition.samples>29000&&transition.painted>24000)
  assert(transition.median<3&&transition.p95<9)
}finally{await browser.close()}
