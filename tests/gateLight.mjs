/** Reuse the campus materials and tree atlas, toggling only the two
 * sun projections in the previously empty part of the plaza map.
 * With --paving, isolate the actual forecourt, at rest and moving. */
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'local lighting diagnostic only')
const tag=process.argv[2]||'gate'
const paving=process.argv.includes('--paving')
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {loadMap} from './src/core/assets'
  import {views} from './src/core/views'
  import {Materials,conditions} from './src/world/materials'
  import {Motion} from './src/world/motion'
  import {Atmosphere} from './src/world/atmosphere'
  import {Batch} from './src/model/batch'
  import {eastGate} from './src/model/axial'
  import {gateFrame} from './src/model/axialPlan'
  import {gateGarden} from './src/model/gateGarden'
  window.measure=async()=>{
    const paving=${paving}
    const [ground,trees]=await Promise.all([loadMap('ground.webp'),loadMap('trees.webp',true)])
    const env=conditions(),m=new Materials(env,ground,trees,trees)
    const w=paving?1000:684,h=paving?667:456,scene=new T.Scene(),r=new T.WebGLRenderer({preserveDrawingBuffer:true})
    r.setSize(w,h)
    r.toneMapping=T.ACESFilmicToneMapping
    const motion=new Motion(m,env.sun.value),air=new Atmosphere(scene,m,r)
    air.sky.visible=false
    const view=paving?views.gateDusk:views.gate,camera=new T.PerspectiveCamera(view.fov,w/h,.13,500)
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
    // Sample the centre and two flanks of each course in the fixed
    // backlit view. WebGL pixel rows start at the bottom of the frame.
    const sample=(pixels,u,v)=>{
      const pos=new T.Vector3(...gateFrame.p(u,.084,v)).project(camera)
      const x=Math.floor((pos.x*.5+.5)*w),y=Math.floor((pos.y*.5+.5)*h)
      if(x<0||x>=w||y<0||y>=h||Math.abs(pos.z)>1)return NaN
      const i=(x+y*w)*4
      return pixels[i]*.213+pixels[i+1]*.715+pixels[i+2]*.072
    }
    const contrast=(pixels,side,across,offset,start,end)=>{
      const diffs=[]
      for(let i=0;i<72;i++){
        const x=start+(end-start)*(i+.5)/72
        const at=d=>across?sample(pixels,x*side,offset+d):sample(pixels,(offset+d)*side,x)
        const span=across?.58:.34
        const diff=at(0)-.5*(at(-span)+at(span))
        if(Number.isFinite(diff))diffs.push(diff)
      }
      if(diffs.length<18)throw Error('Not enough paving samples '+[side,offset,diffs.length])
      return +diffs.sort((a,b)=>a-b)[Math.floor(diffs.length/2)].toFixed(1)
    }
    const measure=pixels=>[-1,1].flatMap(s=>[
      contrast(pixels,s,false,9.08,6,12.2),
      contrast(pixels,s,false,6.3,14,17),
      contrast(pixels,s,true,13.1,6.7,8.6)
    ])
    const lower=new Map()
    function comparison(weather,fast,pixels){
      const bytes=73*w*4
      if(!fast){lower.set(weather,pixels.slice(0,bytes));return 0}
      const still=lower.get(weather)
      let total=0
      for(let i=0;i<bytes;i++)if(i%4!==3)total+=Math.abs(pixels[i]-still[i])
      return +(total/(bytes*.75)).toFixed(2)
    }
    for(const fast of [false,true]){
      const batch=new Batch(m)
      if(paving)gateGarden(batch,!fast)
      else eastGate(batch,!fast)
      const gate=batch.build('east')
      if(paving)for(const obj of gate.children)obj.visible=obj.name==='tile'
      scene.add(gate)
      motion.set(gate,fast)
      const skies=paving?['sunny','golden','dusk','overcast','rain','night']:['sunny','dawn','overcast','night','afternoon']
      for(const weather of skies){
        air.set(weather)
        air.tick(camera,focus,camera.position.distanceTo(focus),'medium',fast)
        if(fast)motion.lighting()
        const on=draw()
        const key=weather+(fast?'-moving':'-still')
        const snap=label=>photos.push([label,r.domElement.toDataURL().split(',')[1]])
        if(paving){
          const [left,outerL,turnL,right,outerR,turnR]=measure(on)
          rows.push({weather,fast,left,outerL,turnL,right,outerR,turnR,change:comparison(weather,fast,on)})
          snap(key)
          continue
        }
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
  assert.equal(rows.length,paving?12:10)
  for(const r of rows){
    if(paving){
      assert.ok(r.change<7,JSON.stringify(r))
      for(const key of ['left','outerL','turnL','right','outerR','turnR']){
        assert.ok(Number.isFinite(r[key])&&r[key]>0,JSON.stringify(r))
        // A different division into slabs is allowed at a distance.
        // The change in local contrast should stay small, even at dusk.
        if(r.fast){
          const still=rows.find(s=>s.weather===r.weather&&!s.fast)
          assert.ok(Math.abs(r[key]-still[key])<7,JSON.stringify({key,still,r}))
        }
      }
      continue
    }
    assert.equal(r.brighter,0)
    assert.equal(r.restored,0)
    if(['sunny','dawn'].includes(r.weather))assert.ok(r.darker>300&&r.peak>12,JSON.stringify(r))
    else assert.equal(r.peak,0,JSON.stringify(r))
  }
}finally{await browser.close()}
