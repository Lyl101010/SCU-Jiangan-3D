/** Real 2D canvas at device scale 2. A separate mobile browser context
 * also lets Playwright keep the same viewport during screenshots. */
import {open,entry} from './browser.mjs'
import assert from 'node:assert/strict'

const [tag='detail']=process.argv.slice(2)
const {page,browser,errors}=await open({width:390,height:844,mobile:true,deviceScaleFactor:2})
const cdp=await page.context().newCDPSession(page)
const scaleNear=async(width,height,zoom)=>{
  const expected=Math.min(width/2580,height/1670)*zoom
  await page.waitForFunction(([w,h])=>{
    const el=document.querySelector('#map')
    return el.width===w*2&&el.height===h*2
  },[width,height])
  const [w,h,dpr,mark,pixels]=await page.evaluate(()=>{
    const el=document.querySelector('#map+.planScale')
    return [innerWidth,innerHeight,devicePixelRatio,parseInt(el.textContent),el.getBoundingClientRect().width]
  })
  assert.deepEqual([w,h,dpr],[width,height,2])
  if(height>400)assert.ok(mark>0&&Math.abs(mark*expected-pixels)<.08,[mark,expected,pixels].join(','))
  else assert.equal(pixels,0)
}
const shot=async(key,w,h)=>{
  const png=await page.screenshot({path:'artifacts/'+tag+'-'+key+'.png'})
  assert.equal(png.readUInt32BE(16),2*w)
  assert.equal(png.readUInt32BE(20),2*h)
}
try{
  await page.goto(entry+'?flat=1&place=r9454823',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=fallback]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await scaleNear(390,844,7)
  await page.tap('#closeInfo')
  await page.tap('#reset')
  await scaleNear(390,844,1)
  const pinch=async(type,gap=0)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:gap?[{x:195-gap,y:422,id:1},{x:195+gap,y:422,id:2}]:[]})
  await pinch('touchStart',34)
  await pinch('touchMove',68)
  await pinch('touchMove',136)
  await pinch('touchEnd')
  await page.waitForFunction(()=>parseInt(document.querySelector('.planScale').textContent)===100)
  await scaleNear(390,844,4)
  await shot('phone',390,844)
  await scaleNear(390,844,4)
  await page.setViewportSize({width:844,height:390})
  await scaleNear(844,390,4)
  await shot('landscape',844,390)
  await page.setViewportSize({width:390,height:844})
  await scaleNear(390,844,4)
  await page.tap('#reset')
  await scaleNear(390,844,1)
  assert.deepEqual(errors,[])
  console.log('PASS map at DPR 2, pinch, scale, portrait, landscape, reset',entry)
}finally{await browser.close()}
