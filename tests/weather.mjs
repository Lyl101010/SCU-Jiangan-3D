/** Use the public menu at a single camera. Multiple presets, one context.
 * Wait for rendered pixels instead of checking the selected text alone. */
import {open,entry} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
const [name='weather',shot='gate',device='desktop',quality='medium',list='sunny,dusk,night,rain,overcast,sunny']=process.argv.slice(2)
const size=device==='mobile'?{width:390,height:844,mobile:true}:device==='landscape'?
  {width:844,height:390,mobile:true}:{width:1024,height:668}
const {browser,page,errors}=await open(size)
const read=()=>page.evaluate(()=>window.__metrics())
const ready=async (frames,weather)=>{
  await page.waitForFunction(([f,w])=>{
    const m=window.__metrics()
    return m.weather===w&&m.frames>f&&!m.fast&&!m.drawing&&!m.loading&&!m.flight&&m.scale===1
  },[frames,weather],{timeout:75000})
}
try{
  page.setDefaultTimeout(75000)
  await page.goto(entry+'?quality='+quality+'&shot='+shot,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await ready(0,'sunny')
  const ref=await read()
  assert.equal(await page.locator('#weatherPanel [data-sky]').count(),5)
  let prior=''
  for(const [i,weather] of list.split(',').entries()){
    const before=await read()
    if(before.weather!==weather){
      await page.click('#weather')
      await page.locator('[data-sky='+weather+']').click()
      await ready(before.frames,weather)
    }
    const after=await read()
    assert.equal(after.weather,weather)
    const expectWet=weather==='rain'&&after.quality!=='low'&&after.camera[1]>.32&&after.camera[1]<70
    if(expectWet){
      assert.equal(after.wetAllocated,true)
      assert.ok(after.wetPasses>before.wetPasses&&after.wetReflection,shot+' wet surface')
      const max=after.quality==='high'?544:352
      assert.equal(Math.max(...after.wetReflection),max)
    }else{
      assert.equal(after.wetReflection,null)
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
    console.log('PASS',shot,weather,png.length,after.frames,after.triangles,after.textures,after.wetReflection,after.wetPasses)
  }
}finally{await browser.close()}
