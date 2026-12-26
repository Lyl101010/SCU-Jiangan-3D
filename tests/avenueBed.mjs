/** Ginkgo bed, leaf silhouettes and illumination. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline comparison only')
const tag=process.argv[2]||'bed'
const code=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {lighting} from './src/world/skyPresets'
    import {HallView} from './src/world/hallView'
    import {Batch,release} from './src/model/batch'
    import {qimingWalk} from './src/model/qimingWalk'
    import {walkPoint} from './src/model/qimingWalkPlan'
    window.measure=async()=>{
      const [campus,trees,ground]=await Promise.all([
        loadData('layout.json'),loadMap('trees.webp',true),loadMap('ground.webp')])
      const env=conditions()
      const hall=new HallView(campus,await loadData('canopy.json'))
      const materials=new Materials(env,ground,trees,trees,null,null,null,null,hall)
      const scene=new T.Scene()
      const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
      const width=690,height=440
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
        if(gl.getError()!==gl.NO_ERROR)throw Error('Avenue material failed to draw')
        return rgb
      }
      const changes=(a,b)=>{
        let delta=0
        for(let i=0;i<a.length;i+=4)
          if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>6)delta++
        return delta
      }
      const camera=new T.PerspectiveCamera(60,width/height,.06,250)
      const at=(u,h,d)=>{const [x,z]=walkPoint(u,d);return [x,h,z]}
      camera.position.fromArray(at(53.05,1.72,.61))
      camera.lookAt(...at(55.,.04,.81))
      const quick=new Motion(materials,env.sun.value),moving=new MotionTarget()
      const batch=new Batch(materials)
      qimingWalk(batch,true)
      const outer=batch.build('w604436540')
      const bed=outer.getObjectByName('grass')
      scene.add(outer)
      const photos=[]
      const png=name=>photos.push([name,renderer.domElement.toDataURL().split(',')[1]])
      function sky(name,autumn=true){
        const light=lighting(name,autumn)
        env.autumn.value=Number(autumn)
        env.rain.value=Number(name==='rain')
        env.groundSky.value.setHex(light.sky).multiplyScalar(light.ambient)
        env.groundBeam.value.setHex(light.sun).multiplyScalar(light.direct)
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
      for(const fast of [false,true]){
        quick.set(scene,fast)
        const draw=()=>{if(fast)quick.lighting();return read(camera,fast?moving:undefined)}
        const key=fast?'moving':'rest'
        sky('sunny')
        const gold=draw()
        png(key)
        // Project the same world points between samples. Compare a
        // half-pixel pan with the two original neighbours on the lawn.
        camera.setViewOffset(width,height,.5,0,width,height)
        const half=draw()
        camera.clearViewOffset()
        env.autumn.value=0
        const offSeason=draw()
        sky('sunny',false)
        const clear=draw()
        png(key+'-green')
        sky('overcast',false)
        const grey=draw()
        png(key+'-grey')
        sky('rain')
        const rain=draw()
        png(key+'-rain')
        sky('night')
        const night=draw()
        png(key+'-night')
        sky('sunny')
        const rest=draw()
        bed.visible=false
        const off=draw()
        bed.visible=true
        const bound=!fast||bed.material.uniforms?.soilGrain?.value===materials.noise
        const delta=[],fringe=[]
        for(let y=12;y<height-12;y++)for(let x=12;x<width-12;x++){
          const i=4*(y*width+x)
          if(off[i]!==off[i+4]||off[i]!==off[i-4]||Math.abs(off[i]-gold[i])<8)continue
          delta.push(Math.abs(.5*(gold[i]+gold[i+4])-half[i]))
          if(y>height*.68)fringe.push(delta[delta.length-1])
        }
        const summary=a=>{
          a.sort((x,y)=>x-y)
          return [a.length,a[a.length*.95|0],a[a.length*.99|0]]
        }
        results.push({key,bound,area:changes(gold,off),garden:changes(gold,offSeason),
          pan:summary(delta),far:summary(fringe),
          cloud:changes(grey,clear),season:changes(clear,gold),night:changes(night,gold),rain:changes(rain,gold),repeat:changes(gold,rest)})
        quick.set(scene,false)
      }
      // A metre-scale view of the lights. Give the plaza its real
      // vertex tint, height and global paving coordinates.
      const tile=new T.PlaneGeometry(22,38)
      tile.rotateX(-Math.PI*.5)
      const tone=new T.Color(0xb5a99b)
      const tint=new T.BufferAttribute(new Float32Array(tile.attributes.position.count*3),3)
      tile.translate(...at(56,.056,2))
      for(let i=0;i<tint.count;i++){
        const p=tile.attributes.position
        tile.attributes.uv.setXY(i,p.getX(i),p.getZ(i))
        tint.setXYZ(i,tone.r,tone.g,tone.b)
      }
      tile.setAttribute('color',tint)
      const floor=new T.Mesh(tile,materials.floor('paving',-2,'avenue'))
      scene.add(floor)
      const eye=new T.PerspectiveCamera(47,width/height,.06,250)
      eye.position.fromArray(at(52.86,1.45,3.05))
      eye.lookAt(...at(54.53,.631,2.54))
      const medians=(rgb,x,y,w,h)=>{
        const patch=[[],[],[]]
        for(let t=y;t<y+h;t++)for(let u=x;u<x+w;u++){
          const i=((height-t-1)*width+u)*4
          for(let c=0;c<3;c++)patch[c].push(rgb[i+c])
        }
        return patch.map(row=>row.sort((a,b)=>a-b)[row.length>>1])
      }
      for(const [i,fast] of [false,true].entries()){
        const key=results[i].key
        sky('sunny')
        quick.set(scene,fast)
        const day=read(eye,fast?moving:undefined)
        png(key+'-lamp')
        sky('night')
        if(fast)quick.lighting()
        const dark=read(eye,fast?moving:undefined)
        png(key+'-lamp-night')
        const lit=rgb=>{
          let total=0
          for(let y=132;y<181;y++)for(let x=309;x<386;x++)
            if(rgb[((height-y-1)*width+x)*4+1]>210)total++
          return total
        }
        const paving=rgb=>[
          medians(rgb,449,347,41,43),medians(rgb,506,234,49,46),medians(rgb,523,140,62,16)
        ].flat()
        results[i].lamp={day:lit(day),night:lit(dark),road:paving(day),evening:paving(dark),
          side:medians(dark,322,181,13,48),base:medians(dark,316,339,12,8)}
        quick.set(scene,false)
      }
      tile.dispose()
      release(outer)
      renderer.dispose()
      return {results,photos}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'bed.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'bed.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {results,photos}=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  for(const [name,content] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(content,'base64'))
  for(const test of results){
    console.log('Ginkgo bed',test)
    const {lamp}=test
    assert(lamp.day===0&&lamp.night>260&&lamp.night<570)
    assert(lamp.side[0]>lamp.side[2]+21&&lamp.side[0]>lamp.base[0]+40)
    assert(lamp.evening[0]>lamp.evening[3]+37)
    assert(test.bound)
    assert.equal(test.repeat,0)
    assert(test.area>210000&&test.rain>90000&&test.cloud>80000&&test.night>200000)
    assert(test.garden>120000&&test.season>190000)
    for(const [count,p95,p99] of [test.pan,test.far]){
      assert(count>30000&&p95<=6&&p99<=12)
    }
  }
  for(const key of ['road','evening']){
    const diff=results[0].lamp[key].map((channel,i)=>Math.abs(channel-results[1].lamp[key][i]))
    console.log(key,'maximum median change',Math.max(...diff))
    assert(Math.max(...diff)<12)
  }
}finally{await browser.close()}
