/** Visit the law entrance through its directory page. Use ordinary
 * controller input for the main approach, the door stop and the descent. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'

const [tag='law',device='desktop',weather='sunny',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile:true}:{width:1072,height:712})
const id='w604433535'
const stop=async()=>{
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  await page.waitForFunction(()=>{
    const s=window.__metrics()
    return s.frames>0&&!s.flight&&!s.fast&&!s.drawing&&!s.loading&&s.scale===1
  })
}
const save=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',timeout:45000})
const tap=async key=>mobile?page.tap('#'+key):page.click('#'+key)
const local=()=>{
  const {camera:[x,h,z],mode}=window.__metrics()
  const a=x-213.35,b=z+250.68
  return {u:a*.61269282+b*.79032114,v:-a*.79032114+b*.61269282,h,mode}
}
const drive=async(forward,until)=>{
  if(!mobile){
    const key=forward?'w':'s'
    await page.keyboard.down('Shift')
    await page.keyboard.down(key)
    try{await until()}finally{
      await page.keyboard.up(key)
      await page.keyboard.up('Shift')
    }
    return
  }
  const cdp=await page.context().newCDPSession(page)
  const rect=await page.locator('#stick').boundingBox()
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2
  const touch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy}]
  })
  await touch('touchStart')
  await touch('touchMove',forward?-44:44)
  try{await until()}finally{
    await touch('touchEnd')
    await cdp.detach()
  }
}

try{
  page.setDefaultTimeout(75000)
  const first=mobile?'shot=lawPhoto':'shot=lawThresh'
  await page.goto(entry+'?'+first+'&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await stop()
  if(!mobile){
    await tap('north')
    await stop()
    const [x,y,z]=await page.evaluate(()=>window.__metrics().camera)
    assert.ok(Math.abs(x-247.9482)<.01&&Math.abs(y-14.31)<.01&&z> -195)
    console.log('Porch north',x,y,z)
  }
  await tap('magnify')
  await page.fill('#query','法学院')
  await page.waitForFunction(()=>document.querySelector('#match-0')?.textContent.includes('文襄楼·法学院'))
  if(mobile)await tap('match-0')
  else await page.keyboard.press('Enter')
  await page.waitForSelector('#info')
  await stop()
  assert.equal(await page.textContent('#placeTitle'),'文襄楼·法学院')
  const text=await page.innerText('#info')
  assert.ok(text.includes('5 至 7 层')&&text.includes('21 米和 29 米'),text)
  assert.equal(await page.evaluate(()=>window.__metrics().weather),weather)
  await save('visit')
  await tap('walkHere')
  await page.waitForFunction(()=>window.__metrics().mode==='walk')
  await stop()
  const start=await page.evaluate(local)
  console.log('Law start',start)
  assert.ok(Math.hypot(start.u-51.1675,start.v-9)<.02&&Math.abs(start.h-1.69)<.01)
  await save('street')
  await drive(true,async()=>{
    await page.waitForFunction(()=>{
      const {camera:[x,h,z]}=window.__metrics()
      const v=-(x-213.35)*.79032114+(z+250.68)*.61269282
      return v< -2.12&&h>2.89
    })
    const n=await page.evaluate(()=>window.__metrics().frames)
    await page.waitForFunction(n=>window.__metrics().frames>n+2,n)
  })
  await stop()
  const end=await page.evaluate(local)
  console.log('Law door',end)
  assert.equal(end.mode,'walk')
  assert.ok(Math.abs(end.u-start.u)<.004&&end.v> -2.16&&end.v< -2.12&&Math.abs(end.h-2.96)<.012)
  // Even at the 390 px portrait stop, the centre must be on glass.
  // The original straight approach stopped 2 mm off the centre mullion.
  assert.ok(Math.abs(end.u-51.1675)<.005,'aim at the leaf, clear of both handle and central post')
  await save('door')
  await drive(false,()=>page.waitForFunction(()=>{
    const {camera:[x,,z]}=window.__metrics()
    return -(x-213.35)*.79032114+(z+250.68)*.61269282>6.1
  }))
  await stop()
  const back=await page.evaluate(local)
  console.log('Law back',back)
  assert.ok(back.v>6&&back.v<15&&Math.abs(back.h-1.69)<.036)
  await tap('aerial')
  await page.waitForFunction(()=>window.__metrics().mode==='aerial')
  await stop()
  assert.deepEqual(errors,[])
  console.log('PASS law entrance',device,weather,quality)
}finally{await browser.close()}
