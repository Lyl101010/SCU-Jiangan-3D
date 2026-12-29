import { strict as assert } from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
const [kind='desktop',key=kind]=process.argv.slice(2)
const phone=kind==='mobile',two=kind==='flat',touch=phone||kind==='landscape'
const {browser,page,errors}=await open(phone?{width:390,height:844,mobile:true}:touch?{width:844,height:390,mobile:true}:{width:1136,height:720})
const snap=name=>page.screenshot({path:'artifacts/'+key+'-'+name+'.png',timeout:viewTimeout(60000),animations:'disabled'})
const metrics=()=>page.evaluate(()=>window.__metrics?.())
const wait=predicate=>page.waitForFunction(predicate,null,{timeout:viewTimeout(60000)})
const button=async id=>{
  if(touch)await page.tap('#'+id,{timeout:viewTimeout(25000)})
  else await page.click('#'+id,{timeout:viewTimeout(25000)})
}
const opening=process.argv.includes('--opening')&&!two
const doorway=process.argv.includes('--doorway')&&!two
const captureDoor=async (label,before)=>{
  if(!doorway)return
  // The input handler changes mode before the next walking frame arrives.
  await page.waitForFunction(frames=>{
    const m=window.__metrics()
    return m.mode==='walk'&&m.frames>frames&&m.detail.includes('w604436540')
  },before,{timeout:viewTimeout(60000)})
  await settle()
  await snap(label)
  const {camera,heading,frames,fast,scale}=await metrics()
  assert.ok(!fast&&scale===1,'capture after the walking frame settles')
  console.log(label,camera.map(v=>+v.toFixed(3)),+heading.toFixed(5),frames)
}
const covers=[]
if(opening)page.on('request',req=>{
  const url=new URL(req.url())
  if(url.pathname.startsWith(new URL('opening/',entry).pathname))covers.push(url)
})
const delay=ms=>page.waitForTimeout(ms)
const settle=async()=>{
  await wait(()=>{
    const m=window.__metrics()
    return !m.flight&&!m.loading&&!m.fast&&!m.drawing&&m.presentedWeather===m.weather&&m.scale===1
  })
  await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(true)))))
}
const logged=async label=>{const m=await metrics();console.log(label,m?.mode,m?.weather,m?.quality,m?.camera?.map(v=>+v.toFixed(2)),m?.frames)}
const moved=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
try{
  page.setDefaultTimeout(viewTimeout(30000))
  // The cover is deliberately short-lived. On a busy renderer, the first
  // Playwright poll after DOMContentLoaded can arrive after its removal.
  // Observe its real activation without delaying any campus request.
  if(opening)await page.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
      const img=document.querySelector('#loader.scenic:not([hidden]) #openingView img')
      if(!img)return
      window.openingSample=[img.naturalWidth,img.naturalHeight,img.currentSrc]
      observer.disconnect()
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
  })
  await page.goto(entry+(two?'?flat=1':phone?'':'?quality=low'),{waitUntil:'domcontentloaded',timeout:viewTimeout(65000)})
  if(opening){
    await page.waitForFunction(()=>window.openingSample||document.body?.dataset.ready,null,{timeout:viewTimeout(28000)})
    const file='bridge-'+(phone?'tall':'wide')+'.webp'
    assert.equal(covers.length,1)
    assert.equal(covers[0].href.split('?')[0],new URL('opening/'+file,entry).href)
    assert.match(covers[0].searchParams.get('v')||'',/^[0-9a-f]{12}$/)
    const loaded=await page.evaluate(()=>window.openingSample)
    assert.ok(loaded,'The requested cover did not activate before the campus opened')
    assert.deepEqual(loaded,[...(phone?[768,1440]:[1440,900]),covers[0].href])
    // Use opening-paint.mjs for early images. A normal screenshot may wait for the scene.
    console.log('Opening',file,covers[0].search)
  }
  await page.waitForSelector('body[data-ready='+(two?'fallback':'campus')+']',{timeout:viewTimeout(65000)})
  if(!two)await settle()
  await page.waitForSelector('#loader',{state:'hidden'})
  if(opening){
    assert.equal(await page.locator('#openingView').count(),0)
    assert.equal(covers.length,1)
  }
  await snap('home')
  if(!two)await logged('ready')
  await button('magnify')
  await page.fill('#query','一教')
  await wait(()=>document.querySelector('#match-0')?.textContent.includes('启明楼A座'))
  await snap('results')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#info')
  assert.equal(await page.textContent('#placeTitle'),'启明楼A座')
  if(two){
    await snap('entry');await button('closeInfo');await button('reset')
    await button('plus');await button('minus');await button('about')
    await page.waitForSelector('#credits[open]')
  }else{
    await settle();await snap('entry');await logged('search')
    const beforeWalk=doorway?(await metrics()).frames:0
    await button('walkHere')
    await wait(()=>window.__metrics().mode==='walk')
    await captureDoor('doorway',beforeWalk)
    const a=await metrics()
    if(touch){
      const session=await page.context().newCDPSession(page)
      const box=await page.locator('#stick').boundingBox()
      assert.ok(box)
      const drag=async(x,y,dx,dy,ms)=>{
        const touch=async(type,tx,ty)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:0,x:tx,y:ty}]})
        await touch('touchStart',x,y)
        await touch('touchMove',x+dx,y+dy)
        await delay(ms);await touch('touchEnd',0,0)
      }
      await drag(box.x+box.width/2,box.y+box.height/2,4,-38,1300)
      await delay(280)
      const b=await metrics()
      assert.ok(moved(a.camera,b.camera)>.09,'touch movement')
      await captureDoor('approach',a.frames)
      await drag(280,213,-100,17,520)
      await delay(380)
      assert.ok(Math.abs((await metrics()).heading-b.heading)>.04,'touch look')
    }else{
      await page.keyboard.down('w');await delay(1250);await page.keyboard.up('w');await delay(320)
      assert.ok(moved(a.camera,(await metrics()).camera)>.09,'walking')
      await captureDoor('approach',a.frames)
      await page.mouse.move(578,421);await page.mouse.down();await page.mouse.move(698,405,{steps:4});await page.mouse.up()
      await delay(230)
      assert.ok(Math.abs((await metrics()).heading-a.heading)>.06,'drag look')
    }
    await snap('walk');await logged('walk')
    if(doorway){
      const end=await metrics()
      console.log('Turn',+(end.heading-a.heading).toFixed(5),'rad, distance',+moved(a.camera,end.camera).toFixed(3),'m')
    }
    await button('aerial');await settle()
    await button('weather');await page.locator('[data-sky=night]').click()
    assert.equal((await metrics()).weather,'night');await settle();await snap('night')
    await button('settings');await button('names')
    assert.equal((await metrics()).labels,false)
    await button('names')
    await page.locator('[data-quality=low]').click()
    await snap('settings')
    await button('settings')
    await button('mini')
    await page.waitForSelector('#atlas[open]')
    await snap('atlas')
    await button('bigView');await settle();await logged('map')
    await button('tour');await wait(()=>window.__metrics().mode==='tour')
    await button('pause');await wait(()=>window.__metrics().paused)
    await button('next');await wait(()=>window.__metrics().step===1)
    await button('prev');await wait(()=>window.__metrics().step===0)
    await wait(()=>{const m=window.__metrics();return !m.fast&&!m.loading&&!m.flight&&!m.drawing})
    await snap('tour')
    await button('exitTour');await wait(()=>window.__metrics().mode==='aerial')
    await button('reset');await settle()
    await page.reload({waitUntil:'domcontentloaded',timeout:viewTimeout(65000)})
    await page.waitForSelector('body[data-ready=campus]',{timeout:viewTimeout(65000)})
    await logged('reload')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',kind,entry)
}catch(err){
  console.error('STATE',await metrics().catch(()=>null),errors)
  await snap('failure').catch(()=>{})
  throw err
}finally{await browser.close()}
