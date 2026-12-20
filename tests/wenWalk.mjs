/** Exercise the duplicate-name directory, inspect all three roof profiles,
 * and walk to the glazed entry via the shortcut on its information card. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
import {walkInput} from './walkInput.mjs'

const [tag='wen',device='desktop',weather='sunny',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile:true}:{width:1072,height:712})
const {stop,save,tap,drive,search}=walkInput(page,mobile,tag)
const read=()=>page.evaluate(()=>window.__metrics())
const inspect=async(id,eave,ridge)=>{
  const text=await page.innerText('#info')
  assert.ok(text.includes('名称核实到楼群'),text)
  assert.ok(text.includes('檐高约 '+eave+' 米，屋脊约 '+ridge+' 米'),text)
  const m=await read()
  assert.equal(m.place,'w604433'+id)
  assert.equal(m.weather,weather)
  await save('wing'+id)
  console.log(id,'framed at',m.camera)
}
// The local origin is the midpoint of the entrance on the map edge.
const pos=()=>{
  const {camera:[x,h,z],mode}=window.__metrics()
  const a=x-497.0051,b=z+372.3764
  const l=Math.hypot(43.14,32.26)
  return {u:(a*43.14-b*32.26)/l,v:(b*43.14+a*32.26)/l,h,mode}
}
try{
  page.setDefaultTimeout(120000)
  await page.goto(entry+'?place=w604433541&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForSelector('#info')
  await stop()
  await inspect(541,23,28)
  await search('文科楼一区','文襄楼·一区')
  await inspect(538,29,34)
  await search('文襄楼','文襄楼')
  await inspect(542,26,30)
  await tap('walkHere')
  await page.waitForFunction(()=>window.__metrics().mode==='walk')
  await stop()
  const start=await page.evaluate(pos)
  console.log('Start',start)
  assert.ok(Math.abs(start.u)<.003&&Math.abs(start.h-1.715)<.001&&Math.abs(start.v-9.10)<.005)
  await save('walk')
  await drive(true,async()=>{
    await page.waitForFunction(()=>{
      const [x,,z]=window.__metrics().camera
      return Math.hypot(x-497.0051,z+372.3764)<1.335
    })
    const n=(await read()).frames
    await page.waitForFunction(n=>window.__metrics().frames>n+2,n)
  })
  await stop()
  const door=await page.evaluate(pos)
  console.log('At the double door',door)
  assert.equal(door.mode,'walk')
  assert.ok(Math.abs(door.u)<.004&&door.v>1.31&&door.v<1.334)
  await save('door')
  await drive(false,()=>page.waitForFunction(()=>{
    const [x,,z]=window.__metrics().camera
    return Math.hypot(x-497.0051,z+372.3764)>7.5
  }))
  await stop()
  const back=await page.evaluate(pos)
  assert.ok(Math.abs(back.u)<.004&&back.v>7.45)
  await tap('aerial')
  await page.waitForFunction(()=>window.__metrics().mode==='aerial')
  await stop()
  assert.deepEqual(errors,[])
  console.log('PASS Wenxiang',device,weather,quality)
}finally{await browser.close()}
