/** Time the actual tour without advancing clocks or calling the controller.
 * Each loop visits all stops in order, followed by the initial lake camera.
 * Take like-for-like memory samples after a forced GC only at the loop ends. */
import {open,entry} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [name='tour',quality='medium',count='2',device='desktop']=process.argv.slice(2)
const viewport=device==='mobile'?{width:390,height:844,mobile:true}:{width:1080,height:704}
const {browser,page,errors}=await open(viewport)
const cdp=await page.context().newCDPSession(page)
const info={viewport,browser:browser.version(),quality,entry,errors,loops:[]}
const report=async()=>writeFile('artifacts/'+name+'.json',JSON.stringify(info,null,2))
const measure=async()=>{
  await cdp.send('HeapProfiler.collectGarbage')
  const memory=await cdp.send('Runtime.getHeapUsage')
  const view=await page.evaluate(()=>window.__metrics())
  return {view,memory}
}
const settle=()=>page.waitForFunction(()=>{
  const v=window.__metrics()
  return !v.loading&&!v.fast&&!v.flight&&v.scale===1&&v.mode==='aerial'
},null,{timeout:90000})
try{
  page.setDefaultTimeout(90000)
  await page.goto(entry+'?quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await settle()
  info.start=await measure()
  const total=Number(await page.textContent('#stationCount'))
  assert.equal(total,22)
  for(let run=1;run<=Number(count);run++){
    await page.evaluate(()=>{
      window.tourSamples=[]
      let active=false
      const capture=()=>{
        const m=window.__metrics()
        if(m.mode==='tour')active=true
        if(active){
          const {mode,step,place,camera,flight,fast,active:tiles,geometry,textures,loading,frames,detail}=m
          const t=Math.round(performance.now())
          window.tourSamples.push({t,mode,step,place,camera,flight,fast,tiles,geometry,textures,loading,frames,detail})
          if(mode!=='tour')return
        }
        setTimeout(capture,320)
      }
      capture()
    })
    await page.click('#tour')
    await page.waitForFunction(()=>window.tourSamples.at(-1)?.mode==='aerial',null,{timeout:total*24500,polling:500})
    await settle()
    const final=await measure()
    const samples=await page.evaluate(()=>window.tourSamples)
    const stops=Array.from({length:total},(_,i)=>samples.filter(a=>a.mode==='tour'&&a.step===i))
    const steady=stops.map(stop=>stop.findLast(a=>!a.fast&&!a.flight&&!a.loading))
    const places=steady.map(a=>a?.place)
    const seconds=(samples.at(-1).t-samples[0].t)/1000
    const active=[...new Set(samples.flatMap(a=>a.tiles))]
    const largest=field=>Math.max(...samples.map(a=>a[field]))
    const summary={run,places,seconds,active,maxGeometry:largest('geometry'),maxTextures:largest('textures'),maxTiles:Math.max(...samples.map(a=>a.tiles.length)),
      retained:final.view.active,jsHeap:final.memory.usedSize,geometry:final.view.geometry,textures:final.view.textures}
    info.loops.push({summary,final,samples})
    console.log(JSON.stringify(summary))
    await report()
    assert.ok(places.every(Boolean),'a stop was not displayed with detail')
    assert.equal(new Set(places).size,total)
    if(run>1)assert.deepEqual(places,info.loops[0].summary.places)
    assert.ok(active.length>final.view.active.length)
    assert.deepEqual(final.view.active,info.start.view.active)
    assert.ok(Math.hypot(...final.view.camera.map((v,i)=>v-info.start.view.camera[i]))<.05)
    assert.deepEqual(errors,[])
  }
  console.log('PASS',count,'full tours',entry)
}catch(e){
  await report()
  await page.screenshot({path:'artifacts/'+name+'-failure.png'}).catch(()=>{})
  throw e
}finally{await browser.close()}
