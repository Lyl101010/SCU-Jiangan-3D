/** Use the public walk link and actual keyboard input to walk up to the
 * entrance and back. Includes the software motion and full quality paths. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'

const [tag='officeWalk',weather='sunny',quality='medium',site='mingyuan']=process.argv.slice(2)
const fromMap=process.argv.includes('--from-map')
const entries={
  mingyuan:{place:'w604461376',basis:[113.62,343.66,18.58,24.45],height:3.55,
    ascend:()=>window.__metrics().camera[1]>3.492,
    arrived:(u,v)=>u>9.8&&u<12.7&&v>.28&&v<3.97},
  qiming:{place:'w604436540',basis:[-62.49,187.81,-110.65,79.89],height:2.08,
    ascend:()=>window.__metrics().camera[1]>2.05,
    arrived:(u,v)=>Math.abs(u-16.1164)<.04&&v>=-2.54&&v< -1.18},
  gym:{place:'w573621755',basis:[424.1457,-93.3143,Math.cos(-2.43728),-Math.sin(-2.43728)],height:1.734,
    ascend:()=>{
      const [x,,z]=window.__metrics().camera
      return (x-424.1457)*Math.sin(-2.43728)+(z+93.3143)*Math.cos(-2.43728)<47.83
    },
    descend:()=>{
      const [x,,z]=window.__metrics().camera
      return (x-424.1457)*Math.sin(-2.43728)+(z+93.3143)*Math.cos(-2.43728)>57
    },
    arrived:(u,v)=>Math.abs(u-4.05)<.05&&v>=46.95&&v<47.84},
  swim:{place:'w1174250744',basis:[507.2,-178.39,Math.cos(-.938),-Math.sin(-.938)],height:2.198,tolerance:.012,
    ascend:()=>{
      const [x,y,z]=window.__metrics().camera
      return y>2.19&&(x-507.2)*Math.sin(-.938)+(z+178.39)*Math.cos(-.938)<30.207
    },
    arrived:(u,v)=>Math.abs(u+.28)<.05&&v>30.204&&v<=30.207},
  library:{place:'w599647565',basis:[-107.5,88.225,62.72,-60.63],height:3.14,tolerance:.016,
    ascend:()=>window.__metrics().camera[1]>3.123,
    arrived:(u,v)=>Math.abs(u)<1.1&&v>.30&&v<=2.65}
}
assert.ok(Object.hasOwn(entries,site),'unknown walk '+site)
const {place,basis,height,tolerance=.06,ascend,descend,arrived}=entries[site]
const {page,browser,errors}=await open({width:1072,height:710})
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.loading&&!m.fast&&!m.drawing&&!m.flight&&m.scale===1
},null,{timeout:viewTimeout(90000)})
const read=()=>page.evaluate(()=>window.__metrics())
const capture=view=>page.screenshot({path:'artifacts/'+tag+'-'+view+'.png',timeout:viewTimeout(60000)})
async function move(key,until) {
  await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try{
    await page.waitForFunction(until,null,{timeout:viewTimeout(45000)})
  }finally{
    await page.keyboard.up(key)
    await page.keyboard.up('Shift')
  }
  await stable()
  return read()
}
try{
  const next=entry+'?quality='+quality+'&weather='+weather+'&place='+place
  if(fromMap){
    await page.goto(next+'&flat=1',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=fallback]')
    await page.waitForSelector('#loader',{state:'hidden'})
    const enter=page.locator('#openCampus')
    assert.equal(await enter.getAttribute('href'),next)
    assert.equal(await page.locator('body').getAttribute('data-place'),place)
    await capture('plan')
    await enter.click()
  }else await page.goto(entry+'?mode=walk&place='+place+'&weather='+weather+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]',{timeout:viewTimeout(80000)})
  await page.waitForSelector('#loader',{state:'hidden',timeout:viewTimeout(80000)})
  await stable()
  if(fromMap){
    const at=await read()
    assert.equal(at.place,place)
    assert.equal(at.weather,weather)
    assert.equal(at.quality,quality)
    await capture('place')
    await page.click('#walkHere')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    await stable()
  }
  const begin=await read()
  assert.equal(begin.mode,'walk')
  assert.equal(begin.weather,weather)
  assert.ok(Math.abs(begin.camera[1]-1.69)<.04)
  await capture('square')
  const reached=await move('w',ascend)
  const [x,y,z]=reached.camera
  assert.ok(Math.abs(y-height)<tolerance,'wrong top landing '+y)
  const [ox,oz,ux,uz]=basis
  const d=Math.hypot(ux,uz)
  const u=((x-ox)*ux+(z-oz)*uz)/d
  const v=((z-oz)*ux-(x-ox)*uz)/d
  assert.ok(arrived(u,v),'missed entrance '+u+' '+v)
  await capture('doors')
  const end=await move('s',descend??(()=>window.__metrics().camera[1]<1.743))
  assert.ok(Math.abs(end.camera[1]-1.71)<.04)
  await capture('return')
  assert.deepEqual(errors,[])
  console.log('PASS',weather,'height',begin.camera[1].toFixed(3),y.toFixed(3),end.camera[1].toFixed(3),
    'door',u.toFixed(2),v.toFixed(2),'frames',end.frames-begin.frames)
}finally{await browser.close()}
