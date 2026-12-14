import {open,entry} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const [name='performance',mode='desktop',quality='medium',seconds='10']=process.argv.slice(2)
const small=mode==='mobile'
const viewport=small?{width:390,height:844,mobile:true}:{width:1280,height:800}
const {browser,page,errors}=await open(viewport)
const info={url:entry,viewport,quality,browser:browser.version()}
const waitStable=(frame=-1)=>page.waitForFunction(n=>{
  const m=window.__metrics()
  return m.frames>n&&!m.fast&&!m.flight&&!m.loading&&m.scale===1
},frame,{timeout:95000})
const summary=()=>page.evaluate(()=>{
  const {frames,mode,quality,triangles,draws,width,height,active,scale,geometry,textures,camera}=window.__metrics()
  return {frames,mode,quality,triangles,draws,width,height,active,scale,geometry,textures,camera,at:performance.now(),jsHeap:performance.memory?.usedJSHeapSize}
})
async function motion(key,ms){
  const a=await summary()
  await page.keyboard.down(key)
  await page.waitForTimeout(ms)
  await page.keyboard.up(key)
  const b=await summary()
  const elapsed=(b.at-a.at)/1000
  const result={seconds:elapsed,drawn:b.frames-a.frames,fps:Math.round((b.frames-a.frames)*100/elapsed)/100,distance:Math.hypot(...a.camera.map((v,i)=>v-b.camera[i])),after:b}
  console.log(key,JSON.stringify(result))
  return result
}
try{
  await page.goto(entry+'?quality='+quality,{waitUntil:'domcontentloaded',timeout:60000})
  await page.waitForSelector('body[data-ready=campus]',{timeout:95000})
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
