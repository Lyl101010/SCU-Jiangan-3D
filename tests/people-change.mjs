/** Software WebGL. Interrupt a real background renewal from the normal UI,
 * then verify the new view, hidden actors, weather, quality and photo. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='people-change',device='desktop',shot='bridgeWalk']=process.argv.slice(2)
const mobile=device==='mobile'
const first=mobile?{width:390,height:844}:{width:968,height:622}
const second=mobile?{width:844,height:390}:{width:894,height:544}
const {page,browser,errors}=await open({...first,mobile})
page.setDefaultTimeout(viewTimeout(80000))
const read=()=>page.evaluate(()=>window.__metrics())
const click=q=>mobile?page.tap(q):page.click(q)
const capture=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png'})
const ready=async(before,active)=>{
  await page.waitForFunction(([f,active])=>{
    const s=window.__metrics?.()
    return s&&s.frames>f&&!s.fast&&!s.drawing&&!s.loading&&!s.flight&&s.scale===1&&
      s.weather===s.presentedWeather&&s.season===s.presentedSeason&&s.peopleActive===active
  },[before,active])
  const m=await read()
  console.log(m.frames,m.peopleFrames,m.weather,m.quality,m.visitors,m.width,m.height,'textures',m.textures)
  return m
}
const animate=p=>page.waitForFunction(p=>window.__metrics().peopleFrames>p+3,p)
const next=async(selector,active)=>{
  const m=await read()
  await click(selector)
  return ready(m.frames,active)
}
try{
  await page.goto(entry+'?quality=medium&shot='+shot,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.ok((await read()).software)
  const base=await ready(0,true)
  await animate(base.peopleFrames)
  // No user input. Observe a full background refresh and its intermediate
  // animation using the counters also exposed by the public build.
  const interleaved=await page.evaluate(f=>new Promise(resolve=>{
    const start=performance.now()
    let count=0,last=window.__metrics().peopleFrames
    function check(){
      const m=window.__metrics()
      if(performance.now()-start>25000)return resolve(-1)
      if(m.frames>f)return resolve(count)
      if(m.drawing&&m.peopleFrames>last)count++
      last=m.peopleFrames
      requestAnimationFrame(check)
    }
    check()
  }),base.frames)
  assert.ok(interleaved>0,'no presentation between bg passes')
  console.log('intermediate presentations',interleaved)
  const end=await ready(base.frames,true)
  await capture('before')
  await page.waitForFunction(()=>window.__metrics().drawing)
  await page.setViewportSize(second)
  const after=await ready(end.frames,true)
  assert.deepEqual([after.width,after.height],[second.width,second.height])
  await animate(after.peopleFrames)
  await capture('resized')
  await page.setViewportSize(first)
  let prior=await ready(after.frames,true)
  await click('#settings')
  const history=[]
  for(let i=0;i<3;i++){
    const off=await next('#visitors',false)
    assert.ok(!off.visitors&&!off.sunPatches)
    if(i===0)await capture('hidden')
    prior=await next('#visitors',true)
    assert.ok(prior.visitors)
    await animate(prior.peopleFrames)
    history.push([off.textures,prior.textures])
  }
  console.log('texture pairs',history)
  assert.deepEqual(history[1],history[2])
  const high=await next('[data-quality=high]',false)
  assert.equal(high.quality,'high')
  const low=await next('[data-quality=low]',true)
  assert.equal(low.quality,'low')
  await animate(low.peopleFrames)
  await next('[data-quality=medium]',true)
  await click('#settings')
  await click('#weather')
  const night=await next('[data-sky=night]',true)
  assert.equal(night.weather,'night')
  assert.equal(night.sunPatches,0)
  await animate(night.peopleFrames)
  await capture('night')
  await click('#weather')
  const day=await next('[data-sky=sunny]',true)
  await animate(day.peopleFrames)
  if(mobile){
    await click('#settings')
    await click('#takePhoto')
  }else await page.keyboard.press('h')
  await page.waitForSelector('body[data-framing] #shutter')
  const priorPhoto=await read()
  await click('#shutter')
  await page.waitForSelector('#printPhoto[open]')
  await page.evaluate(()=>document.getElementById('printImage').decode())
  const print=await read()
  assert.ok(print.frames>priorPhoto.frames)
  assert.deepEqual(await page.locator('#printImage').evaluate(i=>[i.naturalWidth,i.naturalHeight]),[first.width,first.height])
  await capture('photo')
  if(!process.env.CAMPUS_URL){
    await page.evaluate(()=>document.querySelector('canvas#map').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await page.waitForSelector('#recovery')
    assert.equal(await page.locator('dialog[open]').count(),0)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',device,shot)
}finally{await browser.close()}
