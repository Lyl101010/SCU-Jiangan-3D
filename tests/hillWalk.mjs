/** Headless production-bundle check. Search, clipboard, the walking deep
 * link and the virtual stick all have to reach the same stone. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'

const [tag='hillWalk',device='desktop',weather='sunny',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1032,height:692})
const place='w681334505',start=[-605.97,-90.1897],face=[-615.186,-100.237]
const dir=Math.atan2(face[0]-start[0],start[1]-face[1])
const rest=async()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.flight&&!m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
const state=async()=>{
  const {camera:[x,y,z],mode,heading,weather,fast}=await page.evaluate(()=>window.__metrics())
  const dist=Math.hypot(face[0]-x,face[1]-z)
  return {x,y,z,mode,heading,weather,fast,dist}
}
const waitDistance=async(distance,approach=true)=>page.waitForFunction(([face,goal,near])=>{
  const [x,,z]=window.__metrics().camera
  const d=Math.hypot(face[0]-x,face[1]-z)
  return near?d<=goal:d>=goal
},[face,distance,approach])
const save=async name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',timeout:45000})
const move=async(forward,run,observe)=>{
  if(!mobile){
    const key=forward?'w':'s'
    if(run)await page.keyboard.down('Shift')
    await page.keyboard.down(key)
    try{await observe()}finally{
      await page.keyboard.up(key)
      if(run)await page.keyboard.up('Shift')
    }
    return
  }
  const cdp=await page.context().newCDPSession(page)
  const box=await page.locator('#stick').boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  const touch=async(type,dy)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{id:0,x,y:y+dy}]
  })
  await touch('touchStart',0)
  await touch('touchMove',forward?-42:42)
  try{await observe()}finally{await touch('touchEnd',0);await cdp.detach()}
}
try{
  page.setDefaultTimeout(80000)
  if(!mobile)await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(entry).origin})
  const target=mobile?'mode=walk&place='+place:'shot=whiteWalk'
  await page.goto(entry+'?'+target+'&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await rest()
  if(!mobile){
    await page.click('#magnify')
    await page.fill('#query','不高山石碑')
    await page.waitForFunction(()=>document.querySelector('#match-0')?.textContent.includes('不高山'))
    await page.keyboard.press('Enter')
    await page.waitForSelector('#info')
    await rest()
    assert.equal(await page.textContent('#placeTitle'),'不高山')
    const preview=await state()
    assert(Math.hypot(preview.x-start[0],preview.z-start[1])<.01,JSON.stringify(preview))
    await page.click('#copyPlace')
    const copied=new URL(await page.evaluate(()=>navigator.clipboard.readText()))
    assert.equal(copied.searchParams.get('place'),place)
    assert.equal(copied.searchParams.get('weather')??'sunny',weather)
    assert.equal(copied.origin+copied.pathname,entry)
    await save('search')
    await page.click('#walkHere')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    await rest()
  }
  const a=await state()
  assert(a.mode==='walk'&&a.weather===weather&&Math.abs(a.heading-dir)<.001,JSON.stringify(a))
  assert(Math.hypot(a.x-start[0],a.z-start[1])<.001&&Math.abs(a.y-1.726)<.004)
  await save('entry')
  let b
  await move(true,true,async()=>{
    await waitDistance(.452)
    b=await state()
    const [t,n]=await page.evaluate(()=>[performance.now(),window.__metrics().frames])
    await page.waitForFunction(([t,n])=>performance.now()-t>590&&window.__metrics().frames>=n+3,[t,n])
  })
  await rest()
  const c=await state()
  assert(c.dist>.31&&c.dist<.57&&Math.hypot(c.x-b.x,c.z-b.z)<.31,JSON.stringify([b,c]))
  assert(c.y>2.248&&c.y<2.38,JSON.stringify(c))
  await save('stop')
  await move(false,false,()=>waitDistance(4.075,false))
  await rest()
  const d=await state()
  assert(d.dist>4.05&&d.dist<9.5&&d.y<c.y-.196,JSON.stringify(d))
  await save('back')
  assert.deepEqual(errors,[])
  console.log('PASS Bugaoshan',device,weather,quality,'distance, eye height',
    [a,b,c,d].map(p=>[p.dist,p.y].map(x=>Number(x.toFixed(3)))))
}finally{await browser.close()}
