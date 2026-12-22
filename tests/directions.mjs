/** Ordinary Pages entry and public controls. Offline only: also simulate a
 * temporary absence of the optional route file, without affecting 3D. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'

const [device='desktop',tag='directions',suite='normal']=process.argv.slice(2)
const phone=device==='mobile',touch=phone||device==='landscape'
const {page,browser,errors}=await open(phone?{width:390,height:844,mobile:true}:
  touch?{width:844,height:390,mobile:true}:{width:1152,height:736})
page.setDefaultTimeout(90000)
const button=async id=>touch?page.tap('#'+id):page.click('#'+id)
const wait=fn=>page.waitForFunction(fn)
const loaded=()=>wait(()=>document.getElementById('atlas').open&&
  !document.getElementById('followRoute').disabled)
const shot=async title=>page.screenshot({path:'artifacts/'+tag+'-'+title+'.png',animations:'disabled'})
const metrics=()=>page.evaluate(()=>window.__metrics())
const read=async name=>page.textContent('#'+name)
const value=id=>page.locator('#'+id).inputValue()
const select=async (id,place)=>{await page.selectOption('#'+id,place);await loaded()}
const close=async()=>{await page.click('#atlas [data-close]');await page.waitForSelector('#atlas',{state:'hidden'})}
const stable=()=>wait(()=>{const m=window.__metrics();return m.scale===1&&!m.drawing&&!m.loading&&!m.fast&&!m.flight})
const requests=[]
const graph=/\/data\/walk\.json\?v=[a-f0-9]{12}$/
const dialogFit=async label=>{
  const issues=await page.evaluate(()=>{
    const dialog=document.getElementById('atlas')
    const failures=[]
    for(const id of ['routeStart','routeEnd','swapStops','plan','routeSummary','followRoute']){
      const el=document.getElementById(id)
      const r=el.getBoundingClientRect()
      if(!r.width||r.right>innerWidth+.1||r.bottom>innerHeight+.1||r.left<0||r.top<0)failures.push(id)
    }
    if(dialog.scrollHeight>dialog.clientHeight+1||dialog.scrollWidth>dialog.clientWidth+1)failures.push('overflow')
    return failures
  })
  assert.deepEqual(issues,[],label)
}
try{
  page.on('request',request=>{if(graph.test(request.url())||/\/wayfinder-[\w-]+\.(?:js|css)/.test(request.url()))requests.push(request.url())})
  const failure=suite==='retry'
  if(failure){
    assert.ok(!process.env.CAMPUS_URL)
    await page.route(graph,r=>r.fulfill({status:503,body:'test'}))
  }
  await page.goto(entry+'?quality=low&place=w599647565',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.deepEqual(requests,[],'route work on startup')
  assert.equal(await read('placeTitle'),'江安图书馆')
  await shot('card')
  await button('routeTo')
  if(failure){
    await page.waitForSelector('#retryRoute')
    assert.equal(requests.filter(url=>graph.test(url)).length,2)
    await shot('retry')
    await page.unroute(graph)
    for(const e of errors)assert.ok(e.includes('503'),e)
    errors.length=0
    await button('retryRoute')
  }
  await loaded()
  assert.equal(await value('routeStart'),'long')
  assert.equal(await value('routeEnd'),'w599647565')
  assert.match(await read('routeSummary'),/^110 米/)
  await dialogFit('short route')
  await shot('short')
  await button('swapStops')
  await loaded()
  assert.equal(await value('routeStart'),'w599647565')
  assert.equal(await value('routeEnd'),'long')
  await page.selectOption('#routeStart','long')
  assert.equal(await page.isDisabled('#followRoute'),true)
  assert.match(await read('routeSummary'),/同一位置/)
  await select('routeStart','east')
  await select('routeEnd','w925856181')
  console.log(device,'cross-campus',await read('routeSummary'))
  assert.match(await read('routeSummary'),/公里/)
  await dialogFit('cross-campus')
  await shot('wide')
  await button('mapPlus')
  await button('mapFit')
  if(phone){
    for(const [width,height] of [[320,568],[768,1024],[844,390],[667,320],[390,844]]){
      await page.setViewportSize({width,height})
      await wait(()=>{const c=document.querySelector('#plan');return c.width===c.clientWidth&&c.height===c.clientHeight})
      await dialogFit('rotation '+width)
      await shot('size'+width)
    }
  }
  await select('routeEnd','w599647565')
  await select('routeStart','long')
  await button('followRoute')
  await page.waitForSelector('#directions')
  assert.equal((await metrics()).mode,'walk')
  assert.equal(await page.isVisible('#info'),false)
  assert.match(await read('distance'),/江安图书馆.*110 米/)
  assert.equal(requests.filter(url=>graph.test(url)).length,failure?3:1)
  await stable()
  assert.deepEqual(await page.evaluate(()=>{
    const box=id=>document.getElementById(id).getBoundingClientRect()
    const hud=box('directions')
    return ['brand','topRight','mini','stick','centerDock'].filter(id=>{
      const r=box(id)
      return r.width&&r.left<hud.right&&r.right>hud.left&&r.top<hud.bottom&&r.bottom>hud.top
    })
  }),[],'guide covers another control')
  if(phone)assert.equal(await page.isVisible('#mini'),true)
  await shot('follow')
  const [x,,z]=(await metrics()).camera
  console.log('Start',x,z,await read('instruction'),await read('distance'))
  if(!touch){
    await page.keyboard.down('Shift')
    await page.keyboard.down('s')
    await page.waitForFunction(([x,z])=>{const c=window.__metrics().camera;return Math.hypot(c[0]-x,c[2]-z)>7.8},[x,z])
    await page.keyboard.up('s')
    await page.keyboard.up('Shift')
    await wait(()=>!document.getElementById('instruction').textContent.includes('规划'))
    console.log('After deviation',await read('instruction'),await read('distance'))
  }
  await button('readRoute')
  await loaded()
  assert.equal(await value('routeStart'),'current-position')
  assert.equal(await value('routeEnd'),'w599647565')
  await close()
  assert.equal(await page.isVisible('#directions'),true)
  await button('endRoute')
  assert.equal(await page.isVisible('#directions'),false)
  assert.equal((await metrics()).mode,'walk')
  await button('magnify')
  await page.fill('#query','一教')
  await page.waitForSelector('#match-0')
  await button('match-0')
  await button('routeTo')
  await loaded()
  assert.equal(await value('routeStart'),'current-position')
  assert.equal(await value('routeEnd'),'w604436540')
  await shot('reuse')
  await button('followRoute')
  await page.waitForSelector('#directions')
  await button('aerial')
  await page.waitForSelector('#directions',{state:'hidden'})
  await button('mini')
  await button('mapRoute')
  await loaded()
  await close()
  await button('mini')
  assert.equal(await page.isVisible('#bigView'),true)
  assert.equal(await page.isVisible('#routeStops'),false)
  await close()
  assert.deepEqual(errors,[])
  console.log('PASS',device,'route choices, legs, orientation, guidance and return',requests.map(u=>u.split('/').pop()))
}catch(e){
  console.error('STATE',(await metrics().catch(()=>null))?.mode,await read('routeSummary').catch(()=>''),errors)
  await shot('failure').catch(()=>{})
  throw e
}finally{await browser.close()}
