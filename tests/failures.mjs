/** Test only the intercepted release. No requests are sent to the live site.
 * The console will include intentional 404s and a lost WebGL context. */
import { strict as assert } from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'Use the isolated production build to inject failures')
const {browser,page,errors}=await open({width:832,height:538})
const go=async qs=>page.goto(entry+qs,{waitUntil:'domcontentloaded'})
const ready=async(kind='campus')=>{
  await page.waitForSelector('body[data-ready='+kind+']')
  await page.waitForSelector('#loader',{state:'hidden'})
}
const checkError=async pattern=>{
  await page.waitForSelector('#recovery')
  assert.match(await page.textContent('#stage'),pattern)
  assert.ok(await page.isVisible('#retry'))
  assert.ok(await page.isVisible('#flat'))
}
const missing=route=>route.fulfill({status:404,body:'Simulated missing resource'})
const failure=/\/data\/earth\.json(?:\?.*)?$/
page.setDefaultTimeout(viewTimeout(60000))
const at='?quality=low&place=w599647565'
try{
  await page.addInitScript(()=>{
    if(new URL(location.href).searchParams.has('forceNoGL')){
      Object.defineProperty(window,'WebGL2RenderingContext',{value:undefined})
    }
    window.nearIssues=0
    window.addEventListener('tileerror',()=>window.nearIssues++)
  })
  await go(at+'&forceNoGL=1')
  await ready('fallback')
  assert.equal(await page.textContent('#placeTitle'),'江安图书馆')
  assert.ok(await page.isVisible('#fallbackNote'))
  assert.ok(!await page.isVisible('#openCampus'))
  assert.match(await page.textContent('#fallbackNote'),/三维暂不可用/)
  assert.ok(!await page.isVisible('#walkHere'))
  assert.deepEqual(errors,[])
  console.log('PASS unavailable WebGL2, selected location preserved on the 2D plan')
  const needles=/\/data\/lake-trees\.webp(?:\?.*)?$/
  await page.route(needles,missing)
  await go('?shot=overview&quality=low')
  await ready()
  await page.waitForFunction(()=>window.__metrics().frames&&!window.__metrics().loading)
  assert.equal(await page.evaluate(()=>window.__metrics().lakeTrees),'initial')
  assert.deepEqual(errors,[])
  await go('?shot=libraryNorth&season=autumn&quality=low')
  await ready()
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return window.nearIssues>0&&m.lakeTrees==='fallback'&&!m.loading&&!m.drawing&&m.frames>0
  })
  assert.ok(errors.some(e=>e.includes('lake-trees.webp')&&e.includes('404')))
  assert.ok(errors.every(e=>e.includes('404')),errors.join('\\n'))
  await page.unroute(needles,missing)
  errors.length=0
  console.log('PASS deferred lake trees and fallback crowns after an optional texture error')
  await page.route(failure,missing)
  await go(at)
  await checkError(/没有加载完整/)
  assert.ok(errors.some(e=>e.includes('earth.json')&&e.includes('404')))
  await page.unroute(failure,missing)
  errors.length=0
  const optional=/\/data\/tiles\/[^/?]+\.json(?:\?.*)?$/
  await page.route(optional,missing)
  await page.click('#retry')
  await ready()
  await page.waitForFunction(()=>window.nearIssues>0&&!window.__metrics().loading)
  assert.ok(errors.some(e=>/404 .*\/tiles\//.test(e)))
  assert.ok(errors.every(e=>e.includes('404')),errors.join('\n'))
  assert.equal(await page.textContent('#placeTitle'),'江安图书馆')
  await page.click('#walkHere')
  await page.waitForFunction(()=>window.__metrics().mode==='walk')
  await go('?quality=low&shot=libraryBroad&mode=walk')
  await ready()
  await page.waitForFunction(()=>window.nearIssues>0&&!window.__metrics().loading&&!window.__metrics().drawing)
  const blocked=await page.evaluate(()=>window.__metrics())
  assert.equal(blocked.mode,'walk')
  assert.equal(blocked.active.length,0)
  assert.ok(blocked.furniture.seats>0,'bench missing when all optional tiles fail')
  assert.ok(errors.every(e=>e.includes('404')),errors.join('\n'))
  console.log('PASS missing terrain, retry, missing tiles, street furniture and walking')
  await page.unroute(optional,missing)
  errors.length=0
  await page.reload({waitUntil:'domcontentloaded'})
  await ready()
  await page.waitForFunction(()=>window.__metrics().active.length>0&&!window.__metrics().loading)
  assert.deepEqual(errors,[])
  // A modal is in the top layer. A recovery panel underneath would be unusable.
  await page.click('#magnify')
  await page.fill('#query','明远楼')
  await page.waitForSelector('#match-0')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__metrics().place==='w604461376')
  await page.click('#mini')
  await page.waitForSelector('#atlas[open]')
  const invoked=await page.evaluate(()=>{
    const gl=document.querySelector('#map').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_lose_context')
    ext?.loseContext()
    return !!ext
  })
  assert.ok(invoked,'Missing context loss extension')
  await checkError(/显卡/)
  assert.equal(await page.locator('dialog[open]').count(),0)
  await page.click('#flat')
  await ready('fallback')
  assert.equal(await page.textContent('#placeTitle'),'明远楼')
  const link=new URL(await page.getAttribute('#openCampus','href'))
  assert.equal(link.searchParams.get('place'),'w604461376')
  assert.ok(!link.searchParams.has('flat'))
  assert.deepEqual(errors,[])
  console.log('PASS clean retry, WebGL context loss, recovery with flat map')
}catch(error){
  console.error('DETECTED ERRORS',errors)
  await page.screenshot({path:'artifacts/failure-recovery.png'}).catch(()=>{})
  throw error
}finally{await browser.close()}
