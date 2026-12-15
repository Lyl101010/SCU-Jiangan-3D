/** Walk into the lake bench through the regular URL, then back up.
 * Wait for completed movement instead of assuming a target frame rate. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
const [tag='chair',weather='sunny',quality='low']=process.argv.slice(2)
const {browser,page,errors}=await open({width:896,height:602})
const metrics=()=>page.evaluate(()=>window.__metrics())
const rest=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.fast&&!m.loading&&!m.drawing
})
const snap=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png'})
page.setDefaultTimeout(55000)
try{
  await page.goto(entry+'?shot=libraryBroad&mode=walk&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await rest()
  const start=await metrics()
  assert.equal(start.mode,'walk')
  assert.equal(start.weather,weather)
  assert.ok(Math.abs(start.camera[0]+198.2)<.1)
  assert.ok(start.furniture.seats>0)
  await snap('approach')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.camera[0]<-199.4&&m.furniture.seats>0&&(!m.software||m.fast)
  })
  const moving=await metrics()
  assert.ok(moving.furniture.seats>0)
  await snap('moving')
  await page.waitForFunction(()=>window.__metrics().camera[0]<-205.38)
  const rim=await metrics()
  await page.waitForFunction((frames)=>window.__metrics().frames>=frames+3,rim.frames)
  await page.keyboard.up('w')
  await rest()
  const halt=await metrics()
  const [x,,z]=halt.camera
  const along=(x+206.21)*Math.cos(1.381)-(z-51.64)*Math.sin(1.381)
  const front=(x+206.21)*Math.sin(1.381)+(z-51.64)*Math.cos(1.381)
  assert.ok(Math.abs(along)<.926&&front>.564&&front<.70,'unexpected contact '+[along,front])
  await page.keyboard.down('s')
  await page.waitForFunction(()=>window.__metrics().camera[0]>-202.4)
  await page.keyboard.up('s')
  await rest()
  const away=await metrics()
  await snap('retreat')
  assert.ok(away.furniture.seats>0)
  assert.deepEqual(errors,[])
  console.log('PASS',quality,weather,'seats at rest and moving',start.furniture.seats,moving.furniture.seats,
    'front clearance',(front-.261).toFixed(3),'m, moved back',(away.camera[0]-x).toFixed(2),'m')
}finally{await browser.close()}
