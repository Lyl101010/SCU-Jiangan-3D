/** Simulate a gateway error on every external stylesheet, in the isolated
 * build only. Optionally give a previous dist/ to show the earlier failure. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL,'Style fault injection needs a local build')
const [tag='style',prior]=process.argv.slice(2)

async function check(width,height,mode,old=false){
  const {browser,page,errors}=await open({width,height,mobile:width<600,
    javaScriptEnabled:mode!=='static',root:old?prior:'dist'})
  try{
    const failed=[]
    await page.route(/\.css(?:\?.*)?$/,route=>{
      failed.push(route.request().url())
      return route.fulfill({status:503,body:'Temporary stylesheet failure'})
    })
    page.setDefaultTimeout(120000)
    const route=mode==='flat'?'?flat=1':mode==='view'
      ?'?shot=libraryMirror&quality=medium&weather=sunny&season=summer&capture=1':''
    await page.goto(entry+route,{waitUntil:'domcontentloaded'})
    if(mode==='static'){
      const link=page.locator('#loader noscript a')
      await link.waitFor({state:'visible'})
      assert.equal(await link.evaluate(a=>a.href),new URL('campus-plan.svg',entry).href)
    }else{
      await page.waitForSelector('body[data-ready='+(mode==='flat'?'fallback':'campus')+']')
      await page.waitForSelector('#loader',{state:'hidden'})
      if(mode==='view')await page.waitForFunction(()=>{
        const m=window.__metrics()
        return !m.loading&&!m.drawing&&!m.fast&&m.frames>0
      })
    }
    const read=async id=>page.locator(id).boundingBox()
    const box=await read(mode==='static'?'#loader':'#map')
    const full=box&&Math.abs(box.x)<1&&Math.abs(box.y)<1&&
      Math.abs(box.width-width)<1&&Math.abs(box.height-height)<1
    const name=[tag,old?'before':'now',mode,width].join('-')
    await page.screenshot({path:'artifacts/'+name+'.png',timeout:60000})
    console.log(name,box,'stylesheet failures',failed.length)
    if(old){
      assert.equal(failed.length,1)
      assert.ok(errors.some(msg=>msg.includes('503')))
      assert(!full,'The original failure did not reproduce')
    }else{
      assert.deepEqual(errors,[])
      assert.deepEqual(failed,[])
      assert(full,'map or static plan does not fill the viewport')
      if(mode!=='static'){
        const r=await read('#brand')
        assert.ok(r&&r.width>80&&r.x>0&&r.y>0&&r.x+r.width<=width)
      }
      assert.equal(await page.evaluate(()=>getComputedStyle(document.body).margin),'0px')
    }
  }finally{await browser.close()}
}
if(prior)await check(1098,732,'flat',true)
for(const [w,h] of [[1098,732],[390,844]]){
  await check(w,h,'static')
  await check(w,h,'flat')
}
await check(1098,732,'view')
console.log('PASS static page, map and library view with all external styles unavailable')
