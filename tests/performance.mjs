import {open,entry,viewTimeout} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const [name='performance',mode='desktop',quality='medium',seconds='10',density='1']=process.argv.slice(2)
const small=mode==='mobile'
const deviceScaleFactor=Number(density)
assert.ok(Number.isFinite(deviceScaleFactor)&&deviceScaleFactor>0)
const viewport=small?{width:390,height:844,mobile:true,deviceScaleFactor}:{width:1280,height:800,deviceScaleFactor}
const {browser,page,errors}=await open(viewport)
page.setDefaultTimeout(viewTimeout(30000))
const info={url:entry,viewport,quality,browser:browser.version()}
const waitStable=(frame=-1)=>page.waitForFunction(n=>{
  const m=window.__metrics()
  return m.frames>n&&!m.fast&&!m.flight&&!m.loading&&!m.drawing&&m.scale===1
},frame,{timeout:viewTimeout(95000)})
const summary=()=>page.evaluate(()=>{
  const {frames,mode,quality,triangles,draws,width,height,active,scale,geometry,textures,camera}=window.__metrics()
  return {frames,mode,quality,triangles,draws,width,height,active,scale,geometry,textures,camera,at:performance.now(),jsHeap:performance.memory?.usedJSHeapSize}
})
async function motion(key,ms){
  // Observe the next animation callbacks after a key press. These are
  // application-side submission timings, not hardware presentation timestamps.
  await page.evaluate(()=>{
    const marks=window.motionMarks={frames:[]}
    document.addEventListener('keydown',e=>{
      const initial=window.__metrics()
      let latest=initial.frames
      marks.input=e.timeStamp
      marks.handled=performance.now()
      const observe=()=>{
        const s=window.__metrics()
        if(s.frames>latest){
          latest=s.frames
          if(s.camera.some((v,i)=>Math.abs(initial.camera[i]-v)>1e-6))
            marks.frames.push([s.frames,performance.now()])
        }
        if(!marks.up)requestAnimationFrame(observe)
      }
      requestAnimationFrame(observe)
    },{once:true})
    document.addEventListener('keyup',e=>{marks.up=e.timeStamp},{once:true})
  })
  const a=await summary()
  await page.keyboard.down(key)
  await page.waitForTimeout(ms)
  await page.keyboard.up(key)
  const b=await summary()
  const marks=await page.evaluate(()=>window.motionMarks)
  const times=marks.frames.map(f=>f[1])
  const gaps=times.map((t,i)=>t-(i?times[i-1]:marks.input))
  const elapsed=(b.at-a.at)/1000
  const result={seconds:elapsed,drawn:b.frames-a.frames,fps:Math.round((b.frames-a.frames)*100/elapsed)/100,distance:Math.hypot(...a.camera.map((v,i)=>v-b.camera[i])),after:b}
  result.timing={handlerMs:Math.round(marks.handled-marks.input),firstMs:Math.round(gaps[0]),
    longestMs:Math.round(Math.max(...gaps)),ms:gaps.map(Math.round)}
  assert.ok(gaps.length,'no moving camera observed during '+key)
  console.log(key,JSON.stringify(result))
  return result
}
try{
  await page.goto(entry+'?quality='+quality,{waitUntil:'domcontentloaded',timeout:viewTimeout(60000)})
  await page.waitForSelector('body[data-ready=campus]',{timeout:viewTimeout(95000)})
  info.first=await summary()
  await waitStable()
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
  info.settled=await summary()
  info.device=await page.evaluate(()=>{
    const gl=document.querySelector('#map').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
    const resources=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
      .filter(r=>new URL(r.name).origin===location.origin)
      .map(r=>[r.name.slice(new URL('./',document.baseURI).href.length)||'document',r.encodedBodySize,r.transferSize,Math.round(r.responseEnd)])
    const sums=i=>resources.reduce((s,a)=>s+a[i],0)
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',logicalCPU:navigator.hardwareConcurrency,dpr:devicePixelRatio,
      ready:performance.getEntriesByName('campus-ready')[0].startTime,firstSubmit:performance.getEntriesByName('campus-submitted')[0].startTime,
      encoded:sums(1),transfer:sums(2),resources}
  })
  assert.ok(Math.abs(info.device.dpr-deviceScaleFactor)<.01,'Unexpected browser pixel ratio')
  console.log('loaded',info.device.gpu,info.device.encoded,info.device.transfer,'ready',Math.round(info.device.ready),'settled',Math.round(info.settled.at),'ms')
  info.pan=await motion('ArrowRight',Number(seconds)*1000)
  await page.click('#reset')
  await waitStable()
  const lastAerial=await summary()
  await page.click('#walk')
  await page.waitForFunction(()=>window.__metrics().mode==='walk')
  await waitStable(lastAerial.frames)
  info.walkStart=await summary()
  info.walk=await motion('w',Number(seconds)*1000)
  await waitStable()
  info.settledWalk=await summary()
  info.errors=errors
  await writeFile('artifacts/'+name+'.json',JSON.stringify(info,null,2))
  assert.deepEqual(errors,[])
  assert.ok(info.pan.distance>0&&info.walk.distance>0)
}finally{await browser.close()}
