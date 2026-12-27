/** Keep only the entry module pending. DOMContentLoaded cannot fire yet. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'Use an isolated release for delay tests')
const {browser,page,errors}=await open({width:320,height:568,mobile:true})
page.setDefaultTimeout(Number(process.env.CAMPUS_VIEW_TIMEOUT_MS)||30000)
const main=/\/assets\/index-[\w-]+\.js$/
let resume
const gate=new Promise(ok=>{resume=ok})
let requests=0
await page.route(main,async route=>{
  requests++
  await gate
  await route.fallback()
})
try{
  const url=entry+'?flat=1&place=w599647565'
  await page.goto(url,{waitUntil:'commit'})
  await page.locator('#loadingTrack').waitFor()
  assert.equal(await page.innerText('#percent'),'0%')
  assert.ok(!await page.isVisible('#recovery'))
  await page.locator('#staticPlan').waitFor()
  const shown=await page.evaluate(()=>performance.now())
  assert.ok(shown>7900)
  assert.equal(requests,1)
  assert.match(await page.innerText('#stage'),/继续等待/)
  assert.equal(await page.locator('#staticPlan').evaluate(el=>el.href),new URL('campus-plan.svg',entry).href)
  for(const id of ['retry','staticPlan']){
    const reachable=await page.locator('#'+id).evaluate(el=>{
      const r=el.getBoundingClientRect()
      return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>=40&&
        el.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5))
    })
    assert.ok(reachable,id+' not reachable')
  }
  resume()
  await page.waitForSelector('body[data-ready=fallback]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.equal(await page.innerText('#placeTitle'),'江安图书馆')
  assert.ok(await page.locator('#staticPlan').evaluate(el=>el.hidden))
  assert.ok(await page.locator('#recovery').evaluate(el=>el.hidden))
  assert.equal(requests,1)
  assert.deepEqual(errors,[])
  console.log('PASS entry delayed',Math.round(shown),'ms, static plan accessible, live plan recovered')
}finally{
  resume()
  await browser.close()
}
