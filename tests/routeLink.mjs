/** Follow a public route link, copy the URL and walk the last metres using
 * real keyboard input. This uses only the production UI and public metrics. */
import {open,entry} from './browser.mjs'
import assert from 'node:assert/strict'

const [tag='walk-link',test='link']=process.argv.slice(2)
const rows=test==='rows',east=test==='east'
const pair=east||rows
const limit=Number(process.env.CAMPUS_VIEW_TIMEOUT_MS??0)
assert.ok(Number.isSafeInteger(limit)&&limit>=0,'Invalid route timeout')
const {page,browser,errors}=await open({width:1024,height:672})
page.setDefaultTimeout(limit||100000)
const ready=()=>page.waitForFunction(()=>document.getElementById('atlas').open&&
  document.getElementById('routeStart').value&&!document.getElementById('followRoute').disabled)
const pick=async (id,key)=>{await page.selectOption('#'+id,key);await ready()}
const summary=()=>page.innerText('#routeSummary')
const save=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',animations:'disabled'})
const tap=id=>page.click('#'+id)
const data=()=>page.evaluate(()=>window.__metrics())
const a='w573626705',b='w573626727'
try{
  const link=entry+(east?'?from=w923118807&to=w923118700':rows?'?from=w599535946&to=w599535947':'?from=long&to=w599647565')
  await page.context().grantPermissions(test==='copy'?['clipboard-read','clipboard-write']:[],{origin:new URL(entry).origin})
  await page.goto(link,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await ready()
  const length=east?/^22 米/:rows?/^25 米/:/^110 米/
  assert.match(await summary(),length)
  if(east)assert.match(await page.innerText('#routeStart option:checked'),/东园4舍 · 门前/)
  if(rows)assert.match(await page.innerText('#routeStart option:checked'),/未命名建筑 · 门前（估计）/)
  assert.match(await page.innerText('#routeEnd option:checked'),east?/东园5舍 · 门前（估计）/:rows?/材料实验室 · 门前（估计）/:/正门台阶/)
  await save('route')
  await tap('routeLink')
  if(test==='copy'){
    await page.waitForFunction(()=>document.getElementById('routeNote').textContent.includes('已复制'))
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),link)
  }else{
    await page.waitForSelector('#routeUrl')
    assert.equal(await page.inputValue('#routeUrl'),link)
  }
  if(pair){
    for(const start of east?['w923118700','w923118807']:['w599535947','w599535946']){
      await tap('swapStops')
      await ready()
      assert.equal(await page.inputValue('#routeStart'),start)
      assert.match(await summary(),length)
    }
  }else{
    await pick('routeStart',a)
    await pick('routeEnd',b)
    assert.match(await summary(),/^7 米/)
  }
  assert.ok(!await page.isVisible('#routeUrl'))
  await tap('followRoute')
  await page.waitForSelector('#directions')
  const [x,,z]=(await data()).camera
  await page.keyboard.down('w')
  try{await page.waitForSelector('#directions',{state:'hidden',timeout:limit||42000})}
  finally{await page.keyboard.up('w')}
  const m=await data()
  const d=Math.hypot(x-m.camera[0],z-m.camera[2])
  assert.equal(m.mode,'walk')
  assert.ok(east?d>19.7&&d<24.3:rows?d>22.8&&d<27.3:d>4.9&&d<11,'overshoot or freeze '+d)
  assert.match(await page.textContent('#toast'),east?/已到达东园5舍 · 门前（估计）附近/:rows?/已到达材料实验室 · 门前（估计）附近/:/已到达东园1舍附近/)
  await save('arrival')
  console.log('Arrived',m.camera.map(n=>n.toFixed(2)),d.toFixed(2),'m')
  await tap('mini')
  await tap('mapRoute')
  await ready()
  assert.equal(await page.inputValue('#routeStart'),'current-position')
  assert.ok(!await page.isVisible('#routeLink'),'never share a free coordinate')
  await tap('swapStops')
  await ready()
  await tap('followRoute')
  await page.waitForSelector('#directions')
  await tap('readRoute')
  await ready()
  assert.equal(await page.inputValue('#routeStart'),'current-position')
  assert.ok((await page.inputValue('#routeEnd')).startsWith('marked-point'))
  assert.ok(!await page.isVisible('#routeLink'))
  await page.keyboard.press('Escape')
  await page.waitForSelector('#atlas',{state:'hidden'})
  await tap('endRoute')
  await page.waitForSelector('#directions',{state:'hidden'})
  assert.deepEqual(errors,[])
  console.log('PASS route link, '+test+', walking arrival, swapped origin and location privacy')
}catch(e){
  console.error('STATE',(await data().catch(()=>null))?.mode,await summary().catch(()=>''),errors)
  await save('failure').catch(()=>{})
  throw e
}finally{await browser.close()}
