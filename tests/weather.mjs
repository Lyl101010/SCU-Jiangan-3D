/** Use the public menu at a single camera. Multiple presets, one context.
 * Wait for rendered pixels instead of checking the selected text alone. */
import {open,entry,viewTimeout} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const [name='weather',shot='gate',device='desktop',quality='medium',list='sunny,dawn,afternoon,golden,dusk,night,rain,overcast,sunny']=process.argv.slice(2)
const size=device==='mobile'?{width:390,height:844,mobile:true}:device==='landscape'?
  {width:844,height:390,mobile:true}:{width:1024,height:668}
const {browser,page,errors}=await open(size)
const read=()=>page.evaluate(()=>window.__metrics())
const ready=async (frames,weather)=>{
  await page.waitForFunction(([f,w])=>{
    const m=window.__metrics()
    return m.weather===w&&m.presentedWeather===w&&m.frames>f&&!m.fast&&!m.drawing&&!m.loading&&!m.flight&&m.scale===1
  },[frames,weather],{timeout:viewTimeout(75000)})
}
try{
  page.setDefaultTimeout(viewTimeout(75000))
  await page.goto(entry+'?quality='+quality+'&shot='+shot,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await ready(0,'sunny')
  const ref=await read()
  assert.deepEqual(await page.locator('#weatherPanel [data-sky]').evaluateAll(nodes=>nodes.map(b=>b.dataset.sky)),
    ['sunny','overcast','rain','dawn','afternoon','golden','dusk','night'])
  // Read synchronously after the menu handler but before requestAnimationFrame.
  // A rain frame can arrive between opening the menu and choosing a new sky.
  await page.evaluate(()=>{
    window.addEventListener('click',e=>{
      if(!e.target.closest?.('[data-sky]'))return
      const {frames,weather,presentedWeather,drawing,wetAllocated}=window.__metrics()
      window.__skyClick={frames,weather,presentedWeather,drawing,wetAllocated}
    })
  })
  let prior=''
  for(const [i,weather] of list.split(',').entries()){
    const before=await read()
    if(before.weather!==weather){
      await page.click('#weather')
      await page.locator('[data-sky='+weather+']').click()
      const click=await page.evaluate(()=>window.__skyClick)
      assert.equal(click.weather,weather)
      assert.equal(click.presentedWeather,before.weather)
      assert.equal(click.drawing,true)
      console.log('queued',click.presentedWeather,'to',click.weather,'frame',click.frames,'reflection',click.wetAllocated)
      await ready(click.frames,weather)
    }
    const after=await read()
    assert.equal(after.weather,weather)
    assert.equal(after.presentedWeather,weather)
    if(shot==='overview'){
      assert.equal(after.district,true,'land cover loaded')
      assert.equal(after.streetLight,weather==='night','night road lighting at altitude')
    }else if(after.camera[1]<121)assert.equal(after.streetLight,false)
    assert.equal(after.crownMask,weather==='dawn'||weather==='afternoon'||weather==='golden','wrong tree projection allocation')
    if((weather!=='sunny'&&weather!=='dawn'&&weather!=='afternoon'&&weather!=='golden')||quality==='low')assert.equal(after.sunPatches,0,'no direct silhouette')
    if(i===0&&weather==='sunny'&&quality!=='low'&&['bridgeCycle','bridgeWalk','plazaWalk','youthWalk','qimingDoor'].includes(shot))
      assert.ok(after.sunPatches>0,'missing direct shadows on pedestrians')
    const expectWet=weather==='rain'&&after.quality!=='low'&&after.camera[1]>.32&&after.camera[1]<70
    if(expectWet){
      assert.equal(after.wetAllocated,true)
      assert.ok(after.wetPasses>before.wetPasses&&after.wetReflection,shot+' wet surface')
      const max=after.quality==='high'?544:352
      assert.equal(Math.max(...after.wetReflection),max)
      if(['bridgeWalk','bridgeCycle','plazaWalk','youthWalk','westCafe','qimingDoor'].includes(shot)){
        assert.equal(Math.max(...after.wetMotion),Math.round(max*.68))
        await ready(after.frames,weather)
        const next=await read()
        assert.ok(next.wetMovingPasses>after.wetMovingPasses)
        assert.equal(next.wetPasses,after.wetPasses,'static scenery should remain cached')
        await page.click('#settings')
        await page.click('#visitors')
        const hidden=await read()
        await ready(hidden.frames,weather)
        const empty=await read()
        assert.equal(empty.visitors,false)
        assert.equal(empty.wetMotion,null)
        assert.equal(empty.wetMovingPasses,hidden.wetMovingPasses)
        assert.ok(empty.wetReflection)
        await page.click('#visitors')
        await page.click('#settings')
        await ready((await read()).frames,weather)
        const shown=await read()
        assert.deepEqual(shown.wetMotion,after.wetMotion)
        assert.ok(shown.wetMovingPasses>empty.wetMovingPasses)
        console.log('PASS rain actors',next.wetMovingPasses,empty.wetMovingPasses,shown.wetMovingPasses,
          'textures',next.textures,empty.textures,shown.textures)
      }
    }else{
      assert.equal(after.wetReflection,null)
      assert.equal(after.wetMotion,null)
      if(weather!=='rain'||after.quality==='low')assert.equal(after.wetAllocated,false)
    }
    assert.ok(after.draws>0&&after.triangles>1000)
    assert.ok(after.camera.every((v,k)=>Math.abs(v-ref.camera[k])<.02))
    assert.equal(await page.locator('[data-sky='+weather+']').getAttribute('aria-pressed'),'true')
    const path='artifacts/'+name+'-'+shot+'-'+i+'-'+weather+'.png'
    const png=await page.screenshot({path,animations:'disabled'})
    const center=await page.screenshot({clip:{x:Math.floor(size.width*.2),y:Math.floor(size.height*.27),
      width:Math.floor(size.width*.55),height:Math.floor(size.height*.43)}})
    const digest=createHash('sha256').update(center).digest('hex')
    assert.notEqual(digest,prior,'no change to the scene at '+weather)
    prior=digest
    assert.deepEqual(errors,[])
    console.log('PASS',shot,weather,png.length,after.frames,after.triangles,after.textures,after.wetReflection,after.wetPasses,after.wetMotion)
  }
}finally{await browser.close()}
