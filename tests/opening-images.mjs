/** A browser can decline speculative decoding and still load an image.
 * Exercise both the load and error paths in the local production archive. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'only inject failures in an isolated build')
const {browser,page,errors}=await open({width:390,height:844,mobile:true})
page.setDefaultTimeout(75000)
const ground=/\/data\/ground\.webp\?v=/
const fast=entry+'?quality=low&shot=overview'
let count=0
const missing=route=>route.fulfill({status:404,body:'test'})
try{
  page.on('request',r=>{if(ground.test(r.url()))count++})
  await page.route(ground,missing)
  await page.goto(fast,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#recovery')
  assert.match(await page.textContent('#stage'),/没有加载完整/)
  assert.ok(errors.some(item=>item.includes('404')&&ground.test(item)))
  assert.equal(count,1)
  await page.unroute(ground,missing)
  errors.length=0
  await page.addInitScript(()=>{
    window.declined=[]
    const decode=HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode=function(){
      const file=this.src.split('/').at(-1)?.split('?')[0]
      if(!['ground.webp','trees.webp','crowns.webp'].includes(file))return decode.call(this)
      window.declined.push(file)
      return Promise.reject(new DOMException('insufficient resources','EncodingError'))
    }
  })
  await page.click('#retry')
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(()=>{const m=window.__metrics();return !m.drawing&&!m.loading&&!m.fast&&m.frames>0})
  assert.equal(count,2)
  assert.deepEqual(await page.evaluate(()=>window.declined.sort()),['crowns.webp','ground.webp','trees.webp'])
  assert.deepEqual(errors,[])
  console.log('PASS single request, missing ground, retry, declined decode hints, settled WebGL')
}finally{await browser.close()}
