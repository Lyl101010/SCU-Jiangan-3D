/** Inject errors into an isolated build only. Observe the real UI and the
 * versioned URL at the next request, without replacing model data. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'fault injection is offline only')
const {page,browser,errors}=await open({width:832,height:538})
page.setDefaultTimeout(Number(process.env.CAMPUS_VIEW_TIMEOUT_MS)||85000)
const layout=/\/data\/layout\.json(?:\?.*)?$/
const tiles=/\/data\/tiles\/[^/?]+\.json(?:\?.*)?$/
const go=query=>page.goto(entry+query,{waitUntil:'domcontentloaded'})
const ready=async kind=>{
  await page.waitForSelector('body[data-ready='+kind+']')
  await page.waitForSelector('#loader',{state:'hidden'})
}
const answer=(route,status,headers={})=>route.fulfill({status,body:'simulated response',headers})
const history=[]
const crash=[]
page.on('pageerror',e=>crash.push(String(e)))
try{
  await page.addInitScript(()=>{
    window.lostTiles=0
    window.addEventListener('tileerror',()=>window.lostTiles++)
  })
  await page.route(layout,route=>{
    history.push({url:route.request().url(),time:performance.now()})
    if(history.length===1)return answer(route,503,{'Retry-After':'1'})
    return route.fallback()
  })
  const flat='?flat=1&place=w599647565'
  await go(flat)
  await ready('fallback')
  assert.equal(history.length,2)
  assert.equal(history[0].url,history[1].url)
  assert.match(history[0].url,/\?v=[0-9a-f]{12}$/)
  assert.ok(history[1].time-history[0].time>=995)
  assert.equal(await page.textContent('#placeTitle'),'江安图书馆')
  assert.ok(!await page.isVisible('#recovery'))
  console.log('PASS layout',Math.round(history[1].time-history[0].time),'ms, requested place')
  await page.unroute(layout)
  for(const [status,needed] of [[502,2],[404,1]]){
    let count=0
    await page.route(layout,route=>{count++;return answer(route,status)})
    await go(flat)
    await page.waitForSelector('#recovery')
    assert.match(await page.textContent('#stage'),/没有加载完整/)
    assert.ok(await page.isVisible('#retry'))
    assert.equal(count,needed)
    await page.unroute(layout)
    console.log('PASS persistent',status,count,'requests, retry available')
  }
  // Isolate console and network errors from the expected startup failures.
  errors.length=0
  let chosen='',cell=''
  const counts=new Map()
  await page.route(tiles,route=>{
    const url=route.request().url()
    const n=(counts.get(url)??0)+1
    counts.set(url,n)
    if(!chosen){
      chosen=url
      cell=new URL(url).pathname.split('/').at(-1).slice(0,-5)
      return answer(route,503)
    }
    return route.fallback()
  })
  await go('?shot=bridgeWalk&quality=medium')
  await ready('campus')
  await page.waitForFunction(()=>{
    const m=window.__metrics?.()
    return m&&m.frames>0&&!m.drawing&&!m.loading&&!m.fast
  })
  assert.ok(chosen)
  assert.match(chosen,/\?v=[0-9a-f]{12}$/)
  for(const [u,n] of counts)assert.equal(n,u===chosen?2:1)
  const stats=await page.evaluate(()=>({issues:window.lostTiles,active:window.__metrics().active}))
  assert.equal(stats.issues,0)
  assert.ok(stats.active.includes(cell))
  assert.deepEqual(crash,[])
  assert.equal(errors.filter(e=>e==='503 '+chosen).length,1)
  assert.deepEqual(errors.filter(e=>e!=='503 '+chosen&&!/Failed to load resource:.*503/.test(e)),[])
  console.log('PASS',cell,'active after 503, all other tiles requested once')
}finally{await browser.close()}
