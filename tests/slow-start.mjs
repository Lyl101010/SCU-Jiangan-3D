/** Hold the 3D terrain in a local build. The user can keep waiting or
 * switch to the existing lightweight plan before an error is reported. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL,'Inject delays only in a local build')
const [tag='slow-start',mode='plan']=process.argv.slice(2)
assert.ok(['plan','wait','late'].includes(mode))
const {browser,page,errors}=await open({width:390,height:844,mobile:true})
page.setDefaultTimeout(90000)
const plan=page.locator('#quickPlan')
let release,requests=0
const gate=new Promise(resolve=>{release=resolve})
await page.route(/\/data\/earth\.json(?:\?.*)?$/,async route=>{
  requests++
  await gate
  await route.fallback()
})
try{
  const url=entry+'?place=w599647565&quality=low&weather=overcast&season=autumn'
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const initial=await page.locator('#loadingTrack').boundingBox()
  assert.ok(!await plan.isVisible())
  await plan.waitFor({state:'visible'})
  assert.equal(requests,1)
  const shown=await page.evaluate(()=>performance.now())
  assert.ok(shown>7900)
  assert.ok(!await page.isVisible('#recovery'))
  assert.deepEqual(await page.locator('#loadingTrack').boundingBox(),initial)
  const target=mode==='plan'?'fallback':'campus'
  if(mode==='plan'){
    for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
      await page.setViewportSize({width,height})
      const ok=await plan.evaluate(el=>{
        const r=el.getBoundingClientRect()
        return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.height>=40&&r.bottom<=innerHeight&&
          el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
      })
      assert.ok(ok,'button inaccessible at '+width+' × '+height)
    }
    await page.screenshot({path:'artifacts/'+tag+'-option.png'})
    await plan.tap()
    await page.waitForURL(url+'&flat=1')
  }else if(mode==='late'){
    await page.waitForSelector('#recovery')
    assert.ok(!await plan.isVisible())
    assert.ok(await page.isVisible('#flat'))
    assert.match(await page.innerText('#stage'),/继续等待/)
  }
  release()
  await page.waitForSelector('body[data-ready='+target+']')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.equal(await page.innerText('#placeTitle'),'江安图书馆')
  if(mode==='plan')assert.equal(await page.getAttribute('#openCampus','href'),
    entry+'?quality=low&weather=overcast&season=autumn&place=w599647565')
  assert.ok(await plan.evaluate(el=>el.hidden))
  assert.ok(await page.locator('#recovery').evaluate(el=>el.hidden))
  assert.equal(requests,1)
  assert.deepEqual(errors,[])
  console.log('PASS',mode,Math.round(shown),'ms, location and preferences preserved')
}finally{release();await browser.close()}
