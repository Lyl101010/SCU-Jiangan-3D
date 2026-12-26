/** Check the actual shared East courtyard, using public controls and
 * production metrics. The software renderer reuses a stationary view. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
import {walkInput} from './walkInput.mjs'

const [tag='east-people',device='desktop']=process.argv.slice(2)
const mobile=device==='mobile'
const {page,browser,errors}=await open(mobile?{width:390,height:844,mobile}:{width:900,height:588})
page.setDefaultTimeout(250000)
const press=q=>mobile?page.tap(q):page.click(q)
const read=()=>page.evaluate(()=>window.__metrics())
const snap=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',animations:'disabled'})
const {drive}=walkInput(page,mobile,tag)
async function ready(scene,weather,animated,previous=0){
  await page.waitForFunction(([scene,weather,animated,previous])=>{
    const m=window.__metrics?.()
    return m&&m.frames>previous&&!m.fast&&!m.drawing&&!m.loading&&!m.flight&&m.scale===1&&
      (m.scene||'')===scene&&m.mode===(scene?'aerial':'walk')&&m.presentedWeather===weather&&
      m.weather===weather&&m.presentedSeason===m.season&&(!m.software||m.peopleActive===animated)
  },[scene,weather,animated,previous])
  const before=await read()
  if(before.software&&animated)
    await page.waitForFunction(n=>window.__metrics().peopleFrames>=n+2,before.peopleFrames)
  const m=await read()
  assert.deepEqual(m.camera,before.camera)
  console.log(tag,scene||'walk',weather,m.visitors,m.frames,m.peopleFrames,m.textures,m.geometry)
  return m
}
try{
  const url=entry+'?scene=eastLane&quality='+(mobile?'low&mode=walk':'medium')
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  if(!mobile){
    const view=await ready('eastLane','overcast',true)
    assert.ok(view.visitors)
    await snap('street')
    await press('#settings')
    await press('#visitors')
    const off=await ready('eastLane','overcast',false,view.frames)
    assert.ok(!off.visitors&&!off.sunPatches)
    assert.deepEqual(off.camera,view.camera)
    await snap('off')
    await press('#visitors')
    const on=await ready('eastLane','overcast',true,off.frames)
    assert.ok(on.visitors)
    assert.deepEqual(on.camera,view.camera)
    await press('#settings')
    await press('#sceneBack')
    const away=await ready('eastPorch','sunny',false,on.frames)
    assert.ok(!away.sunPatches)
    await press('#sceneNext')
    const back=await ready('eastLane','overcast',true,away.frames)
    assert.deepEqual(back.camera,view.camera)
    await snap('back')
    await press('#walk')
  }
  const foot=await ready('','overcast',true)
  assert.ok(foot.visitors&&Math.hypot(...foot.camera.map((x,i)=>x-[244.8213,1.685,-510.8327][i]))<.02)
  await snap('landing')
  await drive(true,()=>page.waitForFunction(([x,,z])=>{
    const {camera:[u,,v]}=window.__metrics()
    return Math.hypot(u-x,v-z)>3.5
  },foot.camera))
  const moved=await ready('','overcast',true,foot.frames)
  const dx=moved.camera[0]-foot.camera[0],dz=moved.camera[2]-foot.camera[2]
  assert.ok(dx< -2&&dz< -2&&Math.abs(dx/dz-.85964)<.02)
  await snap('steps')
  if(!mobile){
    await press('#weather')
    await press('[data-sky=rain]')
    const rain=await ready('','rain',false,moved.frames)
    assert.ok(rain.visitors&&!rain.sunPatches)
    await snap('rain')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',device,Math.hypot(dx,dz),'m')
}finally{await browser.close()}
