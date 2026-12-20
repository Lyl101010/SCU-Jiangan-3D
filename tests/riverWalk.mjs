/** Test the search link at walking height using real input. Compare each
 * stop with the built rail centreline, including the turn in the bank. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='riverWalk',weather='sunny',quality='medium',route='link']=process.argv.slice(2)
const bundle=await build({entryPoints:['src/model/riverPlan.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {crossPoint,riverSite}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const data=JSON.parse(await readFile('public/data/layout.json','utf8'))
const rail=riverSite(data).banks[0].walk.lane.map(r=>crossPoint(r,5.42))
const {browser,page,errors}=await open({width:968,height:648})
page.setDefaultTimeout(90000)

const start=[-578.426,-42.6]
const read=async()=>{
  const {camera:[x,y,z],frames,weather,mode,fast}=await page.evaluate(()=>window.__metrics())
  let bank=Infinity
  for(let i=1;i<rail.length;i++){
    const [a,b]=rail[i-1],dx=rail[i][0]-a,dz=rail[i][1]-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
    bank=Math.min(bank,Math.hypot(x-a-t*dx,z-b-t*dz))
  }
  return {x,y,z,frames,weather,mode,fast,bank}
}
const rest=async()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.flight&&!m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
const save=async key=>page.screenshot({path:'artifacts/'+tag+'-'+key+'.png'})
const hold=async(key,wait)=>{
  await page.keyboard.down(key)
  try{await wait()}finally{await page.keyboard.up(key)}
}
try{
  const target=route==='search'?'shot=river':'mode=walk&place=w291753949'
  await page.goto(entry+'?'+target+'&weather='+weather+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await rest()
  if(route==='search'){
    await page.click('#magnify')
    await page.fill('#query','河边步道')
    await page.waitForFunction(()=>document.querySelector('#match-0')?.textContent.includes('江安河'))
    await page.keyboard.press('Enter')
    await page.waitForSelector('#info')
    assert.equal(await page.textContent('#placeTitle'),'江安河')
    await page.click('#walkHere')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    await rest()
  }
  const a=await read()
  assert.equal(a.mode,'walk')
  assert.equal(a.weather,weather)
  assert(Math.hypot(a.x-start[0],a.z-start[1])<.002&&a.bank>1.7&&a.bank<1.86,JSON.stringify(a))
  await save('entry')
  await hold('Shift',()=>hold('w',()=>page.waitForFunction(([x,z])=>{
    const [i,,j]=window.__metrics().camera
    return Math.hypot(x-i,z-j)>=10.5
  },start)))
  await rest()
  const b=await read()
  assert(b.bank>.5&&b.bank<1.78,JSON.stringify(b))
  assert(Math.hypot(b.x-a.x,b.z-a.z)>=10.48)
  await save('walk')
  // Keep pressing toward the water, past the time needed to reach
  // the rail. Sliding along it is allowed, crossing it is not.
  await hold('d',async()=>{
    const [time,n]=await page.evaluate(()=>[performance.now(),window.__metrics().frames])
    await page.waitForFunction(([t,n])=>{
      const m=window.__metrics()
      return performance.now()-t>1620&&m.frames>=n+4
    },[time,n])
  })
  await rest()
  const c=await read()
  assert(c.bank>.474&&c.bank<.539,JSON.stringify(c))
  assert(Math.hypot(b.x-c.x,b.z-c.z)<2)
  await save('rail')
  for(const pose of [a,b,c]){
    assert(pose.y>.769&&pose.y<.896&&pose.mode==='walk',JSON.stringify(pose))
  }
  assert.deepEqual(errors,[])
  console.log('PASS Jiang’an river',route,weather,quality,'x,z,eye,rail distance',
    [a,b,c].map(({x,z,y,bank})=>[x,z,y,bank].map(n=>Number(n.toFixed(3)))))
}finally{await browser.close()}
