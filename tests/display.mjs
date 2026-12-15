/** Check paused tour rotation and resizing at the public controls. */
import {open,entry} from './browser.mjs'
import {strict as assert} from 'node:assert'
const key=process.argv[2]||'display'
const portrait={width:390,height:844}
const {page,browser,errors}=await open({...portrait,mobile:true})
const read=()=>page.evaluate(()=>window.__metrics())
const wait=frames=>page.waitForFunction(f=>{
  const m=window.__metrics()
  return m.frames>f&&!m.fast&&!m.drawing&&!m.loading&&!m.flight&&m.scale===1
},frames,{timeout:60000})
const shot=name=>page.screenshot({path:'artifacts/'+key+'-'+name+'.png'})
try{
  page.setDefaultTimeout(65000)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await wait(0)
  await page.click('#tour')
  await page.click('#pause')
  await wait(0)
  const gate=await read()
  assert.ok(gate.paused&&gate.place==='east')
  await shot('gate-tall')
  await page.setViewportSize({width:844,height:390})
  await wait(gate.frames)
  const wide=await read()
  assert.ok(wide.paused&&wide.place==='east'&&wide.width===844)
  assert.notEqual(gate.fov,wide.fov)
  const panel=await page.locator('#tourPanel').boundingBox()
  assert.ok(panel&&panel.y>=315&&panel.x>=0&&panel.x+panel.width<=844,'obstructed landscape view')
  await shot('gate-wide')
  await page.setViewportSize(portrait)
  await wait(wide.frames)
  const back=await read()
  assert.deepEqual(back.camera,gate.camera)
  assert.equal(back.fov,gate.fov)
  await page.click('#exitTour')
  await page.click('#settings')
  await page.evaluate(()=>{
    const size=()=>[document.querySelector('#map').width,document.querySelector('#map').height]
    const track=e=>e.target.closest('[data-quality]')
    document.addEventListener('click',e=>{if(track(e))window.priorBuffer=size()},true)
    document.addEventListener('click',e=>{if(track(e))window.afterClick=size()})
  })
  for(const q of ['low','medium']){
    const before=await read()
    await page.locator('[data-quality='+q+']').click()
    const sizes=await page.evaluate(()=>[window.priorBuffer,window.afterClick])
    assert.deepEqual(sizes[0],sizes[1],'buffer cleared synchronously on '+q)
    await shot(q+'-changing')
    await wait(before.frames)
    const after=await read()
    assert.equal(after.quality,q)
    assert.equal(after.width,Math.floor(390*(q==='low'?.82:1)))
    assert.ok(after.draws>0&&after.triangles>0)
    console.log('PASS',q,sizes[0],after.width,after.height)
  }
  assert.deepEqual(errors,[])
  console.log('PASS portrait / landscape / portrait',gate.fov,wide.fov,back.fov)
}finally{await browser.close()}
