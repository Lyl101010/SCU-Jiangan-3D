/** Hold the optional city response until the user can move. Check the
 * software motion pass and restore the original city when they stop. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'Delay context only in the isolated release')
const [tag='skyline']=process.argv.slice(2)
const {browser,page,errors}=await open({width:390,height:844,mobile:true})
page.setDefaultTimeout(viewTimeout(65000))
let resume
const gate=new Promise(done=>{resume=done})
let requests=0
try{
  await page.route(/\/data\/context\.json(?:\?.*)?$/,async route=>{
    requests++
    await gate
    await route.fallback()
  })
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const initial=await page.evaluate(()=>window.__metrics())
  assert.equal(requests,1)
  assert.ok(initial.software&&initial.loading>0&&initial.frames>=1)
  assert.equal(initial.skyline,0)
  await page.keyboard.down('ArrowRight')
  try{
    await page.waitForFunction(first=>{
      const m=window.__metrics()
      return m.frames>first.frames&&m.camera[0]!==first.camera[0]&&m.fast&&m.skyline===0
    },initial)
    resume()
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.fast&&m.skyline>0&&!m.loading
    })
    console.log('moving skyline triangles',await page.evaluate(()=>window.__metrics().skyline))
    await page.screenshot({path:'artifacts/'+tag+'-moving.png'})
  }finally{await page.keyboard.up('ArrowRight')}
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.fast&&!m.loading&&!m.drawing&&m.scale===1
  })
  const ready=await page.evaluate(()=>window.__metrics())
  assert.equal(ready.skyline,0)
  assert.equal(requests,1)
  assert.deepEqual(errors,[])
  await page.screenshot({path:'artifacts/'+tag+'-still.png'})
  console.log('PASS optional background, motion during delay, late skyline, stationary city')
}finally{resume();await browser.close()}
