/** Read the pixels on Qiming A's folded grilles in both drawing paths. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline comparison only')
const tag=process.argv[2]||'folds'
const code=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadMap} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {lighting} from './src/world/skyPresets'
    import {views} from './src/core/views'
    import {Batch,release} from './src/model/batch'
    import {qimingReturn} from './src/model/qimingReturn'
    import {walkPoint} from './src/model/qimingWalkPlan'
    window.measure=async()=>{
      const [trees,ground]=await Promise.all([
        loadMap('trees.webp',true),loadMap('ground.webp')])
      const env=conditions()
      const materials=new Materials(env,ground,trees,trees)
      const scene=new T.Scene()
      const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
      const width=1024,height=731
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
        if(gl.getError()!==gl.NO_ERROR)throw Error('Louvre material failed to draw')
        return rgb
      }
      const shot=views.wingAutumn
      const camera=new T.PerspectiveCamera(shot.fov,width/height,.08,250)
      camera.position.fromArray(shot.eye)
      camera.lookAt(...shot.aim)
      camera.rotateZ(T.MathUtils.degToRad(shot.roll??0))
      const quick=new Motion(materials,env.sun.value),moving=new MotionTarget()
      const batch=new Batch(materials)
      qimingReturn(batch,true)
      const outer=batch.build('w604436540')
      scene.add(outer)
      const face=outer.getObjectByName('metalLouvre')
      for(const obj of [...outer.children])if(!obj.name.startsWith('metal'))release(obj)
      const photos=[]
      const png=name=>photos.push([name,renderer.domElement.toDataURL().split(',')[1]])
      env.autumn.value=1
      function sky(name){
        const light=lighting(name,true)
        env.night.value=light.night
        env.rain.value=Number(name==='rain')
        env.clouds.value=light.clouds
        env.sun.value.copy(light.direction)
        hemi.color.setHex(light.sky)
        hemi.groundColor.setHex(light.ground)
        hemi.intensity=light.ambient
        direct.position.copy(light.direction)
        direct.color.setHex(light.sun)
        direct.intensity=light.direct
        env.groundSky.value.copy(hemi.color).multiplyScalar(light.ambient)
        env.groundBeam.value.copy(direct.color).multiplyScalar(light.direct)
        renderer.toneMappingExposure=light.exposure
      }
      // Label only the part above the bend in the actual mesh.
      const mask=new T.ShaderMaterial({
        vertexShader:'varying vec2 uvBlade;void main(){uvBlade=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 uvBlade;void main(){gl_FragColor=uvBlade.y<0.?vec4(1.):uvBlade.x<1.5?vec4(0.,1.,0.,1.):vec4(1.,0.,1.,1.);}',
        toneMapped:false,side:T.DoubleSide
      })
      const paint=face.material
      const pct=(a,x)=>a.sort((u,v)=>u-v)[a.length*x|0]
      for(const angle of ['street','close']){
        if(angle==='close'){
          const [x,z]=walkPoint(38.7,5.93),[a,b]=walkPoint(42.8,9.14)
          camera.fov=53
          camera.updateProjectionMatrix()
          camera.position.set(x,1.66,z)
          camera.lookAt(a,1.27,b)
        }
        sky('sunny')
        face.material=mask
        const labels=read(camera)
        face.material=paint
        const sample=[[],[]]
        for(let i=0;i<labels.length;i+=4){
          if(labels[i]===0&&labels[i+1]===255&&labels[i+2]===0)sample[0].push(i)
          if(labels[i]===255&&labels[i+1]===0&&labels[i+2]===255)sample[1].push(i)
        }
        for(const weather of ['sunny','overcast','rain','night']){
          sky(weather)
          const a=read(camera)
          if(weather==='sunny'||weather==='night')png(angle+'-'+weather)
          quick.set(scene,true)
          // Read the moving shader directly, then include the actual
          // antialiasing and quantization of the offscreen buffer.
          const raw=read(camera)
          const b=read(camera,moving)
          if(face.material.uniforms.rowImage?.value!==trees)throw Error('missing avenue canopy')
          quick.set(scene,false)
          const c=read(camera)
          for(const [index,ids] of sample.entries()){
            const median=[0,1,2].map(k=>pct(ids.map(i=>a[i+k]),.5))
            const dif=ids.map(i=>Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k]))))
            const straight=ids.map(i=>Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-raw[i+k]))))
            const repeat=ids.filter(i=>[0,1,2].some(k=>a[i+k]!==c[i+k])).length
            results.push({angle,weather,index,n:ids.length,median,moving:pct(dif,.5),p95:pct(dif,.95),raw95:pct(straight,.95),repeat})
          }
        }
      }
      mask.dispose()
      release(outer)
      renderer.dispose()
      return {results,photos}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'folds.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'folds.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {results,photos}=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  for(const [name,content] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(content,'base64'))
  assert.equal(results.length,16)
  for(const test of results){
    console.log(JSON.stringify(test))
    assert.ok(test.n>4000)
    assert.equal(test.repeat,0)
    assert.ok(test.raw95<=2&&test.moving<=7&&test.p95<34)
    if(test.weather==='night')assert.ok(Math.max(...test.median)<38)
    if(test.weather==='sunny'){
      const [red,green,blue]=test.median
      assert.ok(red>green+22&&red>blue+22)
      if(test.angle==='street')assert.ok(test.index?green<58:green>83)
    }
  }
}finally{await browser.close()}
