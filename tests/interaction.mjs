/** Additional input coverage. All input is sent through the page's normal
 * pointer, touch and keyboard events. This script can also run on Pages. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
const [name='controls',device='desktop']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile:true}:{width:1024,height:672})
page.setDefaultTimeout(60000)
const metrics=()=>page.evaluate(()=>window.__metrics())
const wait=(predicate,arg)=>page.waitForFunction(predicate,arg,{timeout:78000})
const button=id=>mobile?page.tap('#'+id):page.click('#'+id)
const stable=async()=>{
  await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(true)))))
  await wait(()=>{const s=window.__metrics();return !s.fast&&!s.flight&&!s.loading&&s.scale===1})
}
const drag=async(x,y,dx,dy,button='left')=>{
  await page.mouse.move(x,y);await page.mouse.down({button})
  await page.mouse.move(x+dx,y+dy,{steps:4});await page.mouse.up({button})
}
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const shot=s=>page.screenshot({path:'artifacts/'+name+'-'+s+'.png',timeout:60000})
const planHash=()=>page.evaluate(()=>{
  const canvas=document.querySelector('#plan'),d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  let sum=991
  for(let i=0;i<d.length;i+=101)sum=(Math.imul(33,sum)^d[i])>>>0
  return sum
})
const visit=async qs=>{
  await page.goto(entry+qs,{timeout:60000,waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await stable()
}
const inspect=async(x,y,id)=>{
  await page.mouse.click(x,y)
  const chosen=await metrics()
  assert.equal(chosen.place,id,'selected object at '+[x,y])
  await button('closeInfo')
}
try{
  if(mobile){
    await visit('?quality=low&place=w599647565')
    await button('closeInfo')
    const cdp=await page.context().newCDPSession(page)
    const touch=async(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({id,x,y}))})
    const pinch=async(x,y)=>{
      await touch('touchStart',[[x-32,y],[x+32,y]])
      await touch('touchMove',[[x-53,y+4],[x+53,y-4]])
      await touch('touchMove',[[x-83,y+7],[x+83,y-7]])
      await touch('touchEnd',[])
    }
    const before=await metrics()
    await pinch(190,330)
    await stable()
    const after=await metrics()
    assert.ok(distance(before.camera,after.camera)>2)
    assert(!after.place,'two finger zoom should not inspect a building')
    await button('mini')
    const box=await page.locator('#plan').boundingBox()
    const original=await planHash()
    await pinch(box.x+box.width*.5,box.y+box.height*.5)
    await page.waitForTimeout(250)
    assert.notEqual(await planHash(),original,'pinch changed the map')
    await shot('pinch')
    await button('mapFit')
    assert.equal(await planHash(),original)
    const x=box.x+box.width/2,y=box.y+box.height/2
    await touch('touchStart',[[x,y]]);await touch('touchMove',[[x-67,y+25]]);await touch('touchEnd',[])
    assert.notEqual(await planHash(),original,'drag changed the map')
    await button('mapFit')
    // A tap on a lake causes navigation, not a stuck modal.
    await page.touchscreen.tap(x-box.width*.088,y)
    await page.waitForSelector('#atlas',{state:'hidden'})
    console.log('PASS mobile map, pan, pinch, location selection')
  }else{
    await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(entry).origin})
    await visit('?quality=low&shot=gate')
    // The architrave is above the horizon. Its clickable area is distinct
    // from the foot of the gate and from the canal visible through it.
    await inspect(512,333,'east')
    await button('help')
    await page.waitForSelector('#manual[open]')
    await page.keyboard.press('Escape')
    await button('settings');await button('visitors')
    assert.equal((await metrics()).visitors,false)
    await button('visitors');await button('miniSwitch')
    assert(!await page.locator('#mini').isVisible())
    await button('miniSwitch');await button('settings')
    console.log('PASS arch selection, manual, visibility')
    const a=await metrics()
    await drag(506,360,137,28)
    await stable()
    const b=await metrics()
    assert.ok(Math.abs(a.heading-b.heading)>.08,'orbit')
    await drag(530,299,86,-19,'right')
    await stable()
    const c=await metrics()
    assert.ok(distance(c.focus,b.focus)>1,'ground pan')
    await page.mouse.wheel(0,-288)
    await stable()
    const d=await metrics()
    assert.ok(distance(d.camera,d.focus)<distance(c.camera,c.focus)-1,'wheel zoom')
    await button('north');await stable()
    assert.ok(Math.abs((await metrics()).heading)<.012,'face north')
    if(await page.locator('#fullscreen').isVisible()){
      await button('fullscreen')
      await wait(()=>Boolean(document.fullscreenElement))
      await button('fullscreen');await wait(()=>!document.fullscreenElement)
      console.log('PASS fullscreen')
    }
    console.log('PASS orbit, right-button pan, wheel, north')
    await button('mini')
    await page.waitForSelector('#atlas[open]')
    const hash=await planHash()
    await button('mapPlus');assert.notEqual(await planHash(),hash)
    await button('mapFit');assert.equal(await planHash(),hash)
    await button('mapLocate');assert.notEqual(await planHash(),hash)
    const rect=await page.locator('#plan').boundingBox()
    await drag(rect.x+rect.width*.47,rect.y+rect.height*.31,60,66)
    assert(await page.locator('#atlas').isVisible())
    await page.mouse.wheel(0,-255);await button('mapFit')
    await shot('atlas')
    await page.keyboard.press('Escape')
    await button('tour');await button('pause')
    await button('next')
    const pause=await metrics()
    assert(pause.paused&&pause.step===1&&!pause.flight)
    await button('prev');assert((await metrics()).paused)
    await page.keyboard.press('Space')
    await wait(()=>!window.__metrics().paused)
    await button('exitTour')
    console.log('PASS map zoom, position, drag, paused tour navigation')
    await visit('?quality=low&shot=library')
    await inspect(537,272,'w599647565')
    await page.mouse.click(510,281)
    await button('copyPlace')
    const copied=await page.evaluate(()=>navigator.clipboard.readText())
    const dest=new URL(copied)
    assert.equal(dest.href,entry+'?place=w599647565')
    await button('walkHere');await stable()
    await page.mouse.click(511,329)
    await wait(()=>window.__metrics().locked)
    await page.keyboard.press('Escape')
    await wait(()=>!window.__metrics().locked)
    assert.equal((await metrics()).mode,'walk')
    await page.keyboard.press('e')
    assert.equal((await metrics()).place,'w599647565')
    await button('aerial')
    console.log('PASS library click, copy, pointer lock, Escape and E')
    await visit('?quality=low&shot=hall')
    await inspect(711,400,'hall')
    console.log('PASS independent auditorium hit')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',device,entry)
}catch(error){
  console.error('FAIL',await metrics().catch(()=>null),errors)
  await shot('failure').catch(()=>{})
  throw error
}finally{await browser.close()}
