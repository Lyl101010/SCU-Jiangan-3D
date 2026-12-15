/** Trigger a second gesture as the stationary image is being drawn.
 * No artificial clocks, controller calls or development hooks. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
const [tag='refinement',mode='aerial',weather='sunny']=process.argv.slice(2)
const {page,browser,errors}=await open({width:1024,height:668})
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics?.()
  return m&&!m.fast&&!m.drawing&&!m.flight&&!m.loading&&m.scale===1
},null,{timeout:90000})
const stats=()=>page.evaluate(()=>window.__metrics())
const capture=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',timeout:60000})
try{
  await page.goto(entry+'?mode='+mode+'&quality=medium&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]',{timeout:90000})
  await page.waitForSelector('#loader',{state:'hidden'})
  await stable()
  const home=await stats()
  await capture('start')
  let interrupted=0
  for(const [i,delay] of [80,340,710].entries()){
    const key=mode==='walk'?(i%2?'s':'w'):(i%2?'ArrowLeft':'ArrowRight')
    await page.keyboard.down(key)
    await page.waitForTimeout(i===0?1450:780)
    await page.keyboard.up(key)
    if(home.software)await page.waitForFunction(()=>window.__metrics().drawing,null,{timeout:20000})
    await page.waitForTimeout(delay)
    const initial=await stats()
    const start=performance.now()
    await page.keyboard.down(key)
    await page.waitForFunction(s=>{
      const m=window.__metrics()
      return m.frames>s.frames&&m.camera.some((v,i)=>Math.abs(v-s.camera[i])>.0001)
    },initial,{timeout:16000})
    await page.keyboard.up(key)
    if(initial.drawing)interrupted++
    // Includes Playwright dispatch, polling and the key-up round trip.
    console.log('move',i,'interrupted',initial.drawing,'round trip ms',Math.round(performance.now()-start))
  }
  if(home.software)assert.ok(interrupted>0,'failed to exercise an active refinement')
  if(mode==='aerial'){
    await page.click('#reset')
    await page.waitForFunction(c=>window.__metrics().camera.every((v,i)=>Math.abs(v-c[i])<.01),home.camera)
  }
  await stable()
  const end=await stats()
  assert.equal(end.width,home.width)
  assert.equal(end.height,home.height)
  assert.equal(end.weather,weather)
  if(mode==='aerial'){
    assert.deepEqual(end.active,home.active)
    assert.deepEqual(end.detail,home.detail)
    console.log('returned to original neighbourhood',end.active.join(' '),'landmarks',end.detail.length)
  }
  assert.ok(end.triangles>10000)
  await capture('end')
  assert.deepEqual(errors,[])
  console.log('PASS',mode,weather,end.width,end.height,end.geometry,end.textures)
}finally{await browser.close()}
