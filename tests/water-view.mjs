/** Replay the real mirror in isolation between material changes. Only the
 * record step needs a local VITE_PROFILE=1 build. Captures never ship.
 * For the diagnostic hallBank frame see tests/profile-bank.mjs. */
import {strict as assert} from 'node:assert'
import {readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'
import {waterWindows} from './waterWindows.mjs'

const [mode,source,spots='bridgePhoto',tag='water-replay']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL&&source&&['record','replay'].includes(mode))
const across=spots.split('@')[0]==='lakeSummer'&&!spots.includes(',')
const bank=spots.split(',').every(k=>k.split('@')[0]==='hallBank')
const dimensions=waterWindows[across?'lakeSummer':'bridgePhoto']
const [width,height]=bank?
  JSON.parse(await readFile('data/qiming-bridge-study.json','utf8')).viewport:[dimensions.width,dimensions.height]
const boxes=bank?[]:dimensions.boxes
if(bank&&mode==='record')assert(process.env.PROFILE_ROOT,'See tests/profile-bank.mjs before recording hallBank')
const {browser,page,errors}=await open({width,height,root:mode==='record'?(process.env.PROFILE_ROOT||'dist'):'public'})
page.setDefaultTimeout(viewTimeout(145000))

async function record(shot,key){
  const [id,weather='sunny',season='summer']=shot.split('@')
  await page.goto(entry+'?'+new URLSearchParams({shot:id,weather,season,quality:'medium'}),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(wantClouds=>{
    const m=window.__metrics()
    if(wantClouds&&m.cloudField!=='ready')return false
    return !m.loading&&!m.fast&&!m.flight&&!m.drawing&&m.frames&&m.scale===1
  },(weather==='sunny'||weather==='afternoon')&&season==='summer')
  const sample=await page.evaluate(()=>{
    const w=window.profileScene
    if(!w)throw Error('Use a separate VITE_PROFILE=1 build')
    document.body.dataset.ready='probe'
    const {renderer,scene,camera,water,env}=w
    const viewport=[window.innerWidth,window.innerHeight]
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
      width,height,viewport,anisotropy:w.mat.groundMap.anisotropy,data:btoa(s),peak:bytes.reduce((m,v,i)=>i%4===3?m:Math.max(m,v),0),
      sun:env.sun.value.toArray(),time:env.clock.value,crest:water.crestTime?.value,shore:water.shoreTime?.value,level:water.mirrorY.value,power:water.reflectAmt.value,
      transform:water.transform.toArray(),fog:scene.fog.color.toArray(),near:scene.fog.near,far:scene.fog.far,
      exposure:renderer.toneMappingExposure,cam:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),
      weather:w.weather,season:w.season
    }
  })
  if(id==='hallBank')assert(sample.cam[13]>.94&&sample.cam[13]<1.44,'Expected the special low camera')
  assert.equal(sample.weather,weather)
  assert.equal(sample.season,season)
  assert(sample.power>.5&&sample.peak>.05&&sample.peak<65504)
  assert(Math.abs(sample.cam[13]-sample.level)>.03)
  await writeFile(key+'.json',JSON.stringify(sample))
  if(id==='hallBank'){
    await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  }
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
      import {lakeLens} from './tests/lakeLens'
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
        window.replay=async({sample:s,id,check,light})=>{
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
          if(camera.position.distanceTo(new T.Vector3(...lakeLens(id).eye))>.002)throw Error('Unexpected view')
          const weather=s.weather
          const preset=lighting(weather,s.season==='autumn')
          env.sun.value.fromArray(s.sun)
          env.clouds.value=preset.clouds
          env.night.value=preset.night
          env.rain.value=+(weather==='rain')
          env.twilight.value=+(weather==='dusk')
          env.dawn.value=+(weather==='dawn')
          env.afternoon.value=+(weather==='afternoon')
          env.golden.value=+(weather==='golden')
          env.autumn.value=+(s.season==='autumn')
          env.clock.value=s.time
          const restore=()=>{
            if(lake.shoreTime)lake.shoreTime.value=s.shore??s.crest??s.time
            if(lake.crestTime){lake.crestTime.value=s.crest??s.time;lake.lastCrest=s.time}
          }
          restore()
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
          // Compare the same pixels at short playback steps and at the
          // browser's maximum step. The fixed reflection is intentional.
          const report={view:id,weather:s.weather,season:s.season,timeline:[],controls:{}}
          if(check){
            const gl=renderer.getContext()
            const full=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
            function draw(){
              renderer.render(scene,camera)
              gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,full)
              if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL read failed')
            }
            function windowLight([x,y,w,h]){
              const a=[]
              for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
                const k=4*((gl.drawingBufferHeight-j-1)*gl.drawingBufferWidth+i)
                a.push(.2126*full[k]+.7152*full[k+1]+.0722*full[k+2])
              }
              return a
            }
            lake.mesh.material=light?lake.light:lake.standard
            lake.reflectAmt.value=light?0:s.power
            report.material=light?'fast':'rest'
            const boxes=${JSON.stringify(boxes)}
            for(const step of [1/60,.18]){
              restore()
              let prev
              for(let k=0;k<5;k++){
                env.clock.value=s.time+k*step
                lake.advanceCrests?.(env.clock.value)
                draw()
                const samples=boxes.map(windowLight)
                if(k){
                  const windows=samples.map((arr,i)=>{
                    const delta=arr.map((v,n)=>v-prev[i][n])
                    const avg=a=>a.reduce((m,v)=>m+v,0)/a.length
                    const abs=delta.map(Math.abs).sort((a,b)=>a-b)
                    return [avg(delta),avg(abs),abs[Math.floor(.99*abs.length)]].map(n=>+n.toFixed(3))
                  })
                  report.timeline.push({step,k,windows})
                }
                prev=samples
              }
            }
            env.clock.value=s.time
            restore()
            // Keep the same mirror and sky inputs across builds. Change
            // only the selected state on the material in this control.
            for(const key of ['overcast','rain','night','dusk','golden','dawn','autumn']){
              const weather=key==='autumn'?'sunny':key
              const l=lighting(weather,key==='autumn')
              env.sun.value.copy(l.direction)
              env.night.value=l.night
              env.clouds.value=l.clouds
              for(const name of ['rain','dawn','afternoon','golden','autumn'])env[name].value=+(key===name)
              env.twilight.value=+(key==='dusk')
              draw()
              const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',full))
              report.controls[key]=[...digest].map(x=>x.toString(16).padStart(2,'0')).join('')
            }
          }
          mirror.dispose()
          return {images,report}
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
      if(sample.viewport)assert.deepEqual(sample.viewport,[width,height],'Replay at the same resolution')
      const check=process.argv.includes('--dynamics'),light=process.argv.includes('--light')
      if(light)assert(check,'--light changes the --dynamics measurement only')
      if(check){
        const [id,sky='sunny',season='summer',...extra]=shot.split('@')
        assert.equal(spots,shot,'Choose one calibrated summer view')
        assert.equal(id,across?'lakeSummer':'bridgePhoto')
        assert(['sunny','afternoon'].includes(sky)&&season==='summer'&&!extra.length)
        assert.equal(sample.weather,sky)
        assert.equal(sample.season,season)
      }
      const {images,report}=await page.evaluate(a=>window.replay(a),{sample,id:shot.split('@')[0],check,light})
      if(check){
        await writeFile('artifacts/'+tag+'-waves.json',JSON.stringify(report))
        assert.equal(Object.keys(report.controls).length,7)
        assert.equal(report.timeline.length,8)
        for(const {windows} of report.timeline){
          assert(windows.every(([shift])=>Math.abs(shift)<2),'Sudden change in brightness')
          assert(windows.some(([,motion])=>motion>.01),'Still water')
        }
      }
      for(const [name,data] of Object.entries(images)){
        await writeFile('artifacts/'+tag+'-'+shot+'-'+name+'.png',Buffer.from(data,'base64'))
      }
      console.log(shot,Object.keys(images).join(' '))
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
