/** Pause the real tour and use the public next button. Wait for a whole
 * stationary frame and the neighborhood before checking the composition. */
import {open,entry} from './browser.mjs'
import {strict as assert} from 'node:assert'
const [key='stations',device='mobile',quality='medium',weather='sunny',from='0',length='0']=process.argv.slice(2)
const viewport=device==='mobile'?{width:390,height:844,mobile:true}:
  device==='landscape'?{width:844,height:390,mobile:true}:{width:1080,height:704}
const {browser,page,errors}=await open(viewport)
const inspect=()=>page.evaluate(()=>window.__metrics())
try{
  page.setDefaultTimeout(65000)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const total=Number(await page.textContent('#stationCount'))
  const start=+from,end=+length?start+(+length):total
  assert.ok(start>=0&&start<end&&end<=total)
  const seen=new Set()
  let count=(await inspect()).frames
  await page.click('#tour')
  await page.click('#pause')
  for(let i=0;i<end;i++){
    if(i){
      count=(await inspect()).frames
      await page.click('#next')
    }
    if(i<start)continue
    await page.waitForFunction(([step,frames])=>{
      const m=window.__metrics()
      return m.mode==='tour'&&m.paused&&m.step===step&&!m.fast&&!m.drawing&&
        !m.loading&&!m.flight&&m.scale===1&&m.frames>frames
    },[i,count])
    const now=await inspect()
    assert.equal(now.weather,weather)
    assert.ok(now.place&&!seen.has(now.place))
    seen.add(now.place)
    const shot=key+'-'+String(i+1).padStart(2,'0')+'-'+now.place
    await page.screenshot({path:'artifacts/'+shot+'.png',timeout:48000})
    console.log('PASS',shot,now.camera.map(v=>v.toFixed(2)).join(','),now.triangles)
  }
  assert.equal(seen.size,end-start)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
