/** Run against a Pages-style build or CAMPUS_URL. Use normal keyboard or
 * touch input across the deck, along the avenue and up to both edges. */
import assert from 'node:assert/strict'
import {entry,open} from './browser.mjs'

const [tag='canal',device='desktop',weather='sunny',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1032,height:692})
const stop=async()=>{
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await page.waitForFunction(()=>{
    const s=window.__metrics()
    return s.frames>0&&!s.flight&&!s.fast&&!s.drawing&&!s.loading&&s.scale===1
  })
}
const button=id=>mobile?page.tap('#'+id):page.click('#'+id)
const save=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',timeout:45000})
const sites=[
  {id:'culture-walk',text:'历史文化长廊',term:'日历雕塑',
    start:[398.451611,-220.059202],face:[402.706279,-236.518175],height:1.71,edge:2.15},
  {id:'culture-west',text:'文化长廊西段',term:'西段斜桥',
    start:[116.076316,-3.235316],face:[99.076947,-3.381816],height:1.71,edge:-2.15},
  {id:'corridor-bridge',text:'长廊桥',term:'苏铁花池',
    start:[256.2776,-114.4681],face:[274.9988,-104.2465],height:1.77,edge:-3.08}
]
const drive=async(key,observe)=>{
  if(!mobile){
    await page.keyboard.down('Shift')
    await page.keyboard.down(key)
    try{await observe()}finally{
      await page.keyboard.up(key)
      await page.keyboard.up('Shift')
    }
    return
  }
  const cdp=await page.context().newCDPSession(page)
  const box=await page.locator('#stick').boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  const touch=(type,dx,dy)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{id:0,x:x+dx,y:y+dy}]
  })
  await touch('touchStart',0,0)
  await touch('touchMove',...({w:[0,-42],s:[0,42],a:[-42,0],d:[42,0]})[key])
  try{await observe()}finally{await touch('touchEnd');await cdp.detach()}
}
const location=async({start:[x,z],face:[u,v]})=>{
  const s=await page.evaluate(()=>window.__metrics())
  const [a,h,b]=s.camera,d=Math.atan2(u-x,z-v),sin=Math.sin(d),cos=Math.cos(d)
  assert.equal(s.mode,'walk')
  assert.equal(s.weather,weather)
  assert.ok(Math.abs(s.heading-d)<.001,JSON.stringify([s.heading,d]))
  return {along:(a-x)*sin-(b-z)*cos,side:(a-x)*cos+(b-z)*sin,h}
}
const arrive=(site,axis,target,sign)=>page.waitForFunction(([{start:[x,z],face:[u,v]},axis,end,sign])=>{
  const [a,,b]=window.__metrics().camera,d=Math.atan2(u-x,z-v),sin=Math.sin(d),cos=Math.cos(d)
  const t=axis==='side'?(a-x)*cos+(b-z)*sin:(a-x)*sin-(b-z)*cos
  return (t-end)*sign>=0
},[site,axis,target,sign])

try{
  page.setDefaultTimeout(85000)
  if(!mobile)await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(entry).origin})
  const first=mobile?'mode=walk&place=culture-walk':'shot=canalSky'
  await page.goto(entry+'?'+first+'&weather='+weather+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await stop()
  for(const site of sites){
    const {id,term,text,edge,height}=site
    if(!mobile||id!=='culture-walk'){
      await button('magnify')
      await page.fill('#query',term)
      await page.waitForFunction(text=>document.querySelector('#match-0')?.textContent.includes(text),text)
      if(mobile)await button('match-0')
      else await page.keyboard.press('Enter')
      await page.waitForSelector('#info')
      await stop()
      assert.equal(await page.textContent('#placeTitle'),text)
      const s=await page.evaluate(()=>window.__metrics())
      assert.equal(s.place,id)
      const [x,h,z]=s.camera
      assert.ok(Math.hypot(x-site.start[0],z-site.start[1])<.65&&Math.abs(h-height)<.02,JSON.stringify(s.camera))
      await save(id+'-search')
      if(!mobile){
        await button('copyPlace')
        const copied=new URL(await page.evaluate(()=>navigator.clipboard.readText()))
        assert.equal(copied.searchParams.get('place'),id)
        assert.equal(copied.searchParams.get('weather')??'sunny',weather)
        assert.equal(copied.origin+copied.pathname,entry)
      }
      await button('walkHere')
      await page.waitForFunction(()=>window.__metrics().mode==='walk')
      await stop()
    }
    const a=await location(site)
    assert.ok(Math.hypot(a.along,a.side,a.h-height)<.005,JSON.stringify(a))
    await save(id+'-start')
    const sign=Math.sign(edge)
    await drive(sign>0?'d':'a',async()=>{
      await arrive(site,'side',edge-sign*.065,sign)
      const n=await page.evaluate(()=>window.__metrics().frames)
      await page.waitForFunction(n=>window.__metrics().frames>n+2,n)
    })
    const limit=await location(site)
    assert.ok(Math.abs(limit.side-edge)<.075&&Math.abs(limit.along)<.03,JSON.stringify(limit))
    console.log('Edge',id,limit)
    // Return to the selected landing with a second, normal UI action.
    await button('aerial')
    await page.waitForFunction(()=>window.__metrics().mode==='aerial')
    await button('magnify')
    await page.fill('#query',text)
    await page.waitForFunction(text=>document.querySelector('#match-0')?.textContent.includes(text),text)
    await button('match-0')
    await button('walkHere')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    await drive('w',()=>arrive(site,'along',16,1))
    const end=await location(site)
    assert.ok(end.along>=15.99&&end.along<26&&Math.abs(end.side)<.01,JSON.stringify(end))
    await stop()
    await save(id+'-across')
    await drive('s',()=>arrive(site,'along',.7,-1))
    const ret=await location(site)
    assert.ok(ret.along<.71&&ret.along> -9&&Math.abs(ret.side)<.01,JSON.stringify(ret))
    await button('aerial')
    await page.waitForFunction(()=>window.__metrics().mode==='aerial')
    console.log('PASS',text,device,weather,quality,'metres',end.along,ret.along)
  }
  assert.deepEqual(errors,[])
}catch(e){
  await save('failure').catch(()=>{})
  throw e
}finally{await browser.close()}
