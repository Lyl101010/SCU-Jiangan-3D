/** Reuse the campus materials and tree atlas, toggling only the two
 * sun projections in the previously empty part of the plaza map. */
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'local lighting diagnostic only')
const tag=process.argv[2]||'gate'
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {loadMap} from './src/core/assets'
  import {views} from './src/core/views'
  import {Materials,conditions} from './src/world/materials'
  import {Motion} from './src/world/motion'
  import {Atmosphere} from './src/world/atmosphere'
  import {Batch} from './src/model/batch'
  import {eastGate} from './src/model/axial'
  window.measure=async()=>{
    const [ground,trees]=await Promise.all([loadMap('ground.webp'),loadMap('trees.webp',true)])
    const env=conditions(),m=new Materials(env,ground,trees,trees)
    const w=684,h=456,scene=new T.Scene(),r=new T.WebGLRenderer({preserveDrawingBuffer:true})
    r.setSize(w,h)
    r.toneMapping=T.ACESFilmicToneMapping
    const motion=new Motion(m,env.sun.value),air=new Atmosphere(scene,m,r)
    air.sky.visible=false
    const view=views.gate,camera=new T.PerspectiveCamera(view.fov,w/h,.13,500)
    const focus=new T.Vector3(...view.aim)
    camera.position.fromArray(view.eye)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    const gl=r.getContext(),photos=[],rows=[]
    const map=m.plazaMask,ctx=map.image.getContext('2d')
    const strip=ctx.getImageData(768,0,384,768)
    const fill=enabled=>{
      if(enabled)ctx.putImageData(strip,768,0)
      else {ctx.fillStyle='#fff';ctx.fillRect(768,0,384,768)}
      map.needsUpdate=true
    }
    const draw=()=>{
      r.render(scene,camera)
      const p=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p)
      if(gl.getError())throw Error('Gate draw failed')
      return p
    }
    for(const fast of [false,true]){
      const batch=new Batch(m)
      eastGate(batch,!fast)
      const gate=batch.build('east')
      scene.add(gate)
      motion.set(gate,fast)
      for(const weather of ['sunny','dawn','overcast','night','afternoon']){
        air.set(weather)
        air.tick(camera,focus,camera.position.distanceTo(focus),'medium',fast)
        if(fast)motion.lighting()
        const on=draw()
        const key=weather+(fast?'-moving':'-still')
        const snap=label=>photos.push([label,r.domElement.toDataURL().split(',')[1]])
        if(weather==='sunny'||weather==='dawn')snap(key)
        fill(false)
        const off=draw()
        if(!fast&&(weather==='sunny'||weather==='dawn'))snap(key+'-clear')
        fill(true)
        const repeat=draw()
        let darker=0,brighter=0,restored=0,peak=0
        for(let i=1;i<on.length;i+=4){
          const diff=off[i]-on[i]
          if(diff>4)darker++
          if(diff< -4)brighter++
          if(on[i-1]!==repeat[i-1]||on[i]!==repeat[i]||on[i+1]!==repeat[i+1])restored++
          peak=Math.max(peak,diff)
        }
        rows.push({weather,fast,darker,brighter,peak,restored})
      }
      scene.remove(gate)
    }
    return {rows,photos}
  }
`},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
page.setDefaultTimeout(viewTimeout(90000))
try{
  await page.route(entry+'gate-test.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'gate-test.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {rows,photos}=await page.evaluate(()=>window.measure())
  console.table(rows)
  for(const [name,png] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(png,'base64'))
  assert.deepEqual(errors,[])
  assert.equal(rows.length,10)
  for(const r of rows){
    assert.equal(r.brighter,0)
    assert.equal(r.restored,0)
    if(['sunny','dawn'].includes(r.weather))assert.ok(r.darker>300&&r.peak>12,JSON.stringify(r))
    else assert.equal(r.peak,0,JSON.stringify(r))
  }
}finally{await browser.close()}
