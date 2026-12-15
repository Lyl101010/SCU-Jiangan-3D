/** Use the public walk link and actual keyboard input to walk up to the
 * entrance and back. Includes the software motion and full quality paths. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [tag='officeWalk',weather='sunny',quality='medium']=process.argv.slice(2)
const {page,browser,errors}=await open({width:1072,height:710})
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.loading&&!m.fast&&!m.drawing&&!m.flight&&m.scale===1
},null,{timeout:90000})
const read=()=>page.evaluate(()=>window.__metrics())
const capture=view=>page.screenshot({path:'artifacts/'+tag+'-'+view+'.png',timeout:60000})
async function move(key,until) {
  await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try{
    await page.waitForFunction(until,null,{timeout:45000})
  }finally{
    await page.keyboard.up(key)
    await page.keyboard.up('Shift')
  }
  await stable()
  return read()
}
try{
  await page.goto(entry+'?mode=walk&place=w604461376&weather='+weather+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]',{timeout:80000})
  await page.waitForSelector('#loader',{state:'hidden',timeout:80000})
  await stable()
  const begin=await read()
  assert.equal(begin.mode,'walk')
  assert.equal(begin.weather,weather)
  assert.ok(Math.abs(begin.camera[1]-1.69)<.04)
  await capture('square')
  const reached=await move('w',()=>window.__metrics().camera[1]>3.492)
  assert.ok(Math.abs(reached.camera[1]-3.55)<.06)
  const [x,y,z]=reached.camera
  const d=Math.hypot(18.58,24.45)
  const u=((x-113.62)*18.58+(z-343.66)*24.45)/d
  const v=((z-343.66)*18.58-(x-113.62)*24.45)/d
  assert.ok(u>9.8&&u<12.7&&v>.28&&v<3.97,'missed entrance '+u+' '+v)
  await capture('doors')
  const end=await move('s',()=>window.__metrics().camera[1]<1.743)
  assert.ok(Math.abs(end.camera[1]-1.71)<.04)
  await capture('return')
  assert.deepEqual(errors,[])
  console.log('PASS',weather,'height',begin.camera[1].toFixed(3),y.toFixed(3),end.camera[1].toFixed(3),
    'door',u.toFixed(2),v.toFixed(2),'frames',end.frames-begin.frames)
}finally{await browser.close()}
