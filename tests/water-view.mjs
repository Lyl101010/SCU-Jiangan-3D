/** Replay the real mirror in isolation between material changes. Only the
 * record step needs a local VITE_PROFILE=1 build. Captures never ship. */
import {strict as assert} from 'node:assert'
import {readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [mode,source,spots='bridgePhoto',tag='water-replay']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL&&source&&['record','replay'].includes(mode))
const width=1024,height=682
const {browser,page,errors}=await open({width,height,root:mode==='record'?(process.env.PROFILE_ROOT||'dist'):'public'})
page.setDefaultTimeout(145000)

async function record(shot,key){
  const [id,weather='sunny',season='summer']=shot.split('@')
  await page.goto(entry+'?'+new URLSearchParams({shot:id,weather,season,quality:'medium'}),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.loading&&!m.fast&&!m.flight&&!m.drawing&&m.frames&&m.scale===1
  })
  const sample=await page.evaluate(()=>{
    const w=window.profileScene
    if(!w)throw Error('Use a separate VITE_PROFILE=1 build')
    document.body.dataset.ready='probe'
    const {renderer,scene,camera,water,env}=w
    const {width,height}=water.rt
    const before=renderer.getRenderTarget()
    const gl=renderer.getContext()
    const bytes=new Float32Array(width*height*4)
    renderer.setRenderTarget(water.rt)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,bytes)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot read float mirror')
    renderer.setRenderTarget(before)
    const a=new Uint8Array(bytes.buffer)
    let s=''
    for(let i=0;i<a.length;i+=24576)s+=String.fromCharCode(...a.subarray(i,i+24576))
    return {
      width,height,anisotropy:w.mat.groundMap.anisotropy,data:btoa(s),peak:bytes.reduce((m,v,i)=>i%4===3?m:Math.max(m,v),0),
      sun:env.sun.value.toArray(),time:env.clock.value,level:water.mirrorY.value,power:water.reflectAmt.value,
      transform:water.transform.toArray(),fog:scene.fog.color.toArray(),near:scene.fog.near,far:scene.fog.far,
      exposure:renderer.toneMappingExposure,cam:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),
      weather:w.weather,season:w.season
    }
  })
  assert.equal(sample.weather,weather)
  assert.equal(sample.season,season)
  assert(sample.power>.5&&sample.peak>.05&&sample.peak<65504)
  assert(Math.abs(sample.cam[13]-sample.level)>.03)
  await writeFile(key+'.json',JSON.stringify(sample))
  await page.screenshot({path:key+'.png'})
  console.log(shot,sample.width,sample.height,sample.power,sample.peak,sample.time)
}

async function prepare(){
  const bundle=await build({
    stdin:{resolveDir:process.cwd(),contents:`
      import * as T from 'three'
      import {Lake} from './src/world/water'
      import {conditions,noiseTexture} from './src/world/materials'
      import {lighting} from './src/world/skyPresets'
      import {views} from './src/core/views'
      window.prepare=async()=>{
        const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
        renderer.toneMapping=T.ACESFilmicToneMapping
        renderer.setSize(${width},${height})
        const camera=new T.PerspectiveCamera()
        const env=conditions()
        const groundMap=await new T.TextureLoader().loadAsync('data/ground.webp')
        const {areas}=await (await fetch('data/layout.json')).json()
        const lake=new Lake(areas,{env,noise:noiseTexture(),groundMap},true)
        const scene=new T.Scene()
        scene.add(lake.mesh)
        window.replay=({sample:s,id})=>{
          if(groundMap.anisotropy!==s.anisotropy){
            groundMap.anisotropy=s.anisotropy
            groundMap.needsUpdate=true
          }
          const raw=Uint8Array.from(atob(s.data),ch=>ch.charCodeAt(0))
          const pixels=Uint16Array.from(new Float32Array(raw.buffer),T.DataUtils.toHalfFloat)
          const mirror=new T.DataTexture(pixels,s.width,s.height,T.RGBAFormat,T.HalfFloatType)
          mirror.magFilter=mirror.minFilter=T.LinearFilter
          mirror.needsUpdate=true
          scene.fog=new T.Fog(0,s.near,s.far)
          scene.fog.color.fromArray(s.fog)
          renderer.toneMappingExposure=s.exposure
          camera.projectionMatrix.fromArray(s.projection)
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
          camera.matrix.fromArray(s.cam).decompose(camera.position,camera.quaternion,camera.scale)
          if(camera.position.distanceTo(new T.Vector3(...views[id].eye))>.002)throw Error('Unexpected view')
          const weather=s.weather
          const preset=lighting(weather,s.season==='autumn')
          env.sun.value.fromArray(s.sun)
          env.clouds.value=preset.clouds
          env.night.value=preset.night
          env.rain.value=+(weather==='rain')
          env.twilight.value=+(weather==='dusk')
          env.dawn.value=+(weather==='dawn')
          env.golden.value=+(weather==='golden')
          env.autumn.value=+(s.season==='autumn')
          env.clock.value=s.time
          lake.transform.fromArray(s.transform)
          lake.mirrorY.value=s.level
          lake.standard.uniforms.reflection.value=mirror
          const images={}
          for(const [name,material,power] of [
            ['rest',lake.standard,s.power],['move',lake.moving,s.power],
            ['low',lake.standard,0],['fast',lake.light,0]
          ]){
            lake.mesh.material=material
            lake.reflectAmt.value=power
            renderer.render(scene,camera)
            images[name]=renderer.domElement.toDataURL().split(',')[1]
          }
          mirror.dispose()
          return images
        }
      }
    `},write:false,bundle:true,format:'iife',target:'es2022',
    define:{'import.meta.env.BASE_URL':'"/SCU-Jiangan-3D/"','import.meta.env.VITE_PROFILE':'"0"'}
  })
  await page.route(entry+'water-view.html',route=>route.fulfill({body:'<!doctype html><body></body>',contentType:'text/html'}))
  await page.goto(entry+'water-view.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(()=>window.prepare())
}

try{
  if(mode==='replay')await prepare()
  for(const shot of spots.split(',')){
    const key='artifacts/'+source+'-'+shot
    if(mode==='record')await record(shot,key)
    else{
      const sample=JSON.parse(await readFile(key+'.json','utf8'))
      const images=await page.evaluate(a=>window.replay(a),{sample,id:shot.split('@')[0]})
      for(const [name,data] of Object.entries(images)){
        await writeFile('artifacts/'+tag+'-'+shot+'-'+name+'.png',Buffer.from(data,'base64'))
      }
      console.log(shot,Object.keys(images).join(' '))
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
