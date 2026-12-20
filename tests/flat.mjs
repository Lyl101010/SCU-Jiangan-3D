/** Check a direct 2D address and the manual return to 3D. Can run on Pages. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'

const {page,browser,errors}=await open({width:390,height:844,mobile:true})
page.setDefaultTimeout(65000)
const button=page.locator('#openCampus')
const link=async()=>new URL(await button.getAttribute('href'))
const clean=entry+'?quality=low&weather=overcast&season=autumn'
const key='w604461376'
try{
  await page.goto(clean+'&place=e-south-dorm-a&flat=1&mode=tour&shot=home&white=1',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=fallback]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.equal((await link()).href,clean+'&place=e-south-dorm-b')
  const sizes=[[320,568],[360,740],[390,844],[430,932],[568,320],[844,390],[932,430],[1280,800]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    assert.ok(await button.isVisible())
    const hit=await button.evaluate(el=>{
      const r=el.getBoundingClientRect(),header=document.querySelector('#brand').getBoundingClientRect()
      return r.left>=header.right&&r.right<=innerWidth&&r.height>=40&&
        el.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5))
    })
    assert.ok(hit,'switch overlaps the header or is blocked on '+width+'×'+height)
  }
  await page.setViewportSize({width:390,height:844})
  await page.tap('#closeInfo')
  assert.equal((await link()).href,clean)
  await page.tap('#magnify')
  assert.ok(!await button.isVisible())
  await page.fill('#query','明远楼')
  await page.tap('#match-0')
  assert.equal((await link()).href,clean+'&place='+key)
  assert.match(await button.getAttribute('aria-label'),/明远楼/)
  assert.deepEqual(errors,[])
  await button.tap()
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.ok(!await button.isVisible())
  const m=await page.evaluate(()=>window.__metrics())
  assert.deepEqual([m.mode,m.place,m.quality,m.weather,m.season],['aerial',key,'low','overcast','autumn'])
  assert.equal(await page.textContent('#placeTitle'),'明远楼')
  assert.deepEqual(errors,[])
  console.log('PASS',sizes.length,'map sizes, reset, touch search, 3D switch, selection, weather, season and quality')
}finally{await browser.close()}
