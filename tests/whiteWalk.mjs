/** Use actual keys and the public link from the search card. */
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
const [tag='whiteWalk',weather='night',quality='medium']=process.argv.slice(2)
const spec=JSON.parse(await readFile('data/white-bridge.json','utf8'))
const [a,b]=spec.start,dx=spec.end[0]-a,dz=spec.end[1]-b
const length=Math.hypot(dx,dz),c=dx/length,s=dz/length
const {browser,page,errors}=await open({width:960,height:644})
page.setDefaultTimeout(90000)
const read=async()=>{
  const {camera:[x,y,z],mode,frames,weather,fast}=await page.evaluate(()=>window.__metrics())
  return {u:(x-a)*c+(z-b)*s,v:(z-b)*c-(x-a)*s,y,mode,frames,weather,fast}
}
const save=async label=>page.screenshot({path:'artifacts/'+tag+'-'+label+'.png'})
const rest=async()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.flight&&!m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
const forward=async u=>page.waitForFunction(([u,a,b,c,s])=>{
  const [x,,z]=window.__metrics().camera
  return (x-a)*c+(z-b)*s>=u
},[u,a,b,c,s])
try{
  await page.goto(entry+'?mode=walk&place=w953612114&weather='+weather+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await rest()
  const start=await read()
  assert.equal(start.weather,weather)
  assert.equal(start.mode,'walk')
  assert(Math.abs(start.v-spec.lane)<.005&&Math.abs(start.u-3.85)<.01,JSON.stringify(start))
  await save('start')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  let moving
  try{
    await forward(28)
    moving=await read()
    await save('moving')
    await forward(66.7)
  }finally{
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
  }
  await rest()
  const across=await read()
  assert(across.u>=66.65&&across.u<length-2)
  for(const p of [start,moving,across]){
    assert(Math.abs(p.v-spec.lane)<.025&&Math.abs(p.y-1.865)<.05,JSON.stringify(p))
  }
  await save('across')
  await page.keyboard.down('d')
  try{
    await page.waitForFunction(([a,b,c,s,edge])=>{
      const [x,,z]=window.__metrics().camera
      return (z-b)*c-(x-a)*s>=edge-.66
    },[a,b,c,s,spec.rail[1]])
    await page.waitForFunction(n=>window.__metrics().frames>=n+7,(await read()).frames)
  }finally{await page.keyboard.up('d')}
  await rest()
  const rail=await read()
  assert(rail.v<=spec.rail[1]-.59&&rail.v>spec.rail[1]-.66,JSON.stringify(rail))
  assert(rail.u<length&&Math.abs(rail.u-across.u)<.08)
  assert.deepEqual(errors,[])
  console.log('PASS white bridge',weather,quality,moving.fast?'motion':'standard',
    [start,moving,across,rail].map(({u,v,y})=>[u,v,y].map(n=>Number(n.toFixed(3)))))
}finally{await browser.close()}
