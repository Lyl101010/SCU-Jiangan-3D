/** Approach the arch from the separate East Entrance. Use only visitor
 * controls, including the 2D address bar and the old arch link. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
import {walkInput} from './walkInput.mjs'

const [tag='portal',device='desktop',weather='sunny',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile:true}:{width:1056,height:700})
const {stop,save,tap,drive,search}=walkInput(page,mobile,tag)
const read=()=>page.evaluate(()=>window.__metrics())
const qs='&quality='+quality+'&weather='+weather
const center=[521.01958345,-315.37963030]
const cos=1/Math.hypot(1,.7675),sin=.7675*cos
const station=async(label)=>{
  await stop()
  const m=await read()
  const [x,h,z]=m.camera
  const a=x-center[0],b=z-center[1]
  const u=-a*sin-b*cos,v=a*cos-b*sin
  console.log(label,m.mode,'(u,v,h)',[u,v,h].map(n=>n.toFixed(2)).join(', '))
  assert.equal(m.weather,weather)
  assert.equal(m.mode,'walk')
  assert.ok(Math.abs(u)<.01&&h>1.633&&h<1.769)
  await save(label)
  return v
}
const reach=(v,inward=true)=>page.waitForFunction(([x,z,c,s,v,toward])=>{
  const [a,,b]=window.__metrics().camera
  const at=(a-x)*c-(b-z)*s
  return toward?at<=v:at>=v
},[...center,cos,sin,v,inward])
try{
  page.setDefaultTimeout(134000)
  await page.goto(entry+'?flat=1&place=east-entrance'+qs,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=fallback]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.equal(await page.textContent('#placeTitle'),'东大门')
  const button=page.locator('#openCampus')
  assert.equal(new URL(await button.getAttribute('href')).searchParams.get('place'),'east-entrance')
  await save('flat')
  await page.goto(entry+'?place='+(mobile?'east-entrance&mode=walk':'east')+qs,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  if(!mobile){
    await stop()
    assert.equal(await page.textContent('#placeTitle'),'东门牌坊')
    const info=await search('东门','东大门')
    assert.match(info,/环路/)
    assert.equal((await read()).place,'east-entrance')
    await save('info')
    await tap('walkHere')
  }
  await page.waitForFunction(()=>window.__metrics().mode==='walk')
  assert.ok(Math.abs(await station('start')-71)<.01)
  await drive(true,async()=>{
    await reach(60.19)
    await save('moving')
    await reach(52.79)
  })
  const v=await station('inside')
  assert.ok(v>38&&v<52.86)
  if(mobile){
    await drive(false,()=>reach(68.33,false))
    const end=await station('back')
    assert.ok(end>68.23&&end<75.94)
  }else{
    await drive(true,()=>reach(-2.62))
    const end=await station('through')
    assert.ok(end< -2.56&&end> -9)
  }
  await tap('aerial')
  await page.waitForFunction(()=>window.__metrics().mode==='aerial')
  await stop()
  await search('仿古校门','东门牌坊')
  assert.equal((await read()).place,'east')
  assert.deepEqual(errors,[])
  console.log('PASS East entrance and arch',device,weather,quality)
}finally{await browser.close()}
