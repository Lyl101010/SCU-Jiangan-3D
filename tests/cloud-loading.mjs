/** Keep the optional fair-weather sky off the critical path, even if
 * the response is late or broken. Use only isolated production builds. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [mode='late',tag='cloud']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL&&['late','corrupt'].includes(mode))
const late=mode==='late'
const {browser,page,errors}=await open({width:686,height:484})
page.setDefaultTimeout(150000)
let release
const held=new Promise(r=>{release=r})
const requests=[]
await page.route(/\/data\/cumulus\.webp(?:\?|$)/,async route=>{
  requests.push(route.request().url())
  if(late){
    await held
    await route.fallback()
  }else await route.fulfill({contentType:'image/webp',body:Buffer.from('incomplete')})
})
const stats=()=>page.evaluate(()=>window.__metrics())
const settle=async sky=>page.waitForFunction(w=>{
  const m=window.__metrics()
  return m.presentedWeather===w&&!m.fast&&!m.loading&&!m.drawing&&m.scale===1
},sky)
const select=async sky=>{
  await page.click('#weather')
  await page.locator('[data-sky='+sky+']').click()
}
try{
  const first=late?'sunny':'overcast'
  await page.goto(entry+'?shot=lakeSummer&quality=low&weather='+first,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const before=await stats()
  assert(before.frames>=1&&before.triangles>0&&before.presentedWeather===first)
  assert.equal(before.cloudField,late?'loading':'idle')
  if(late){
    await page.keyboard.down('ArrowRight')
    try{
      await page.waitForFunction(m=>{
        const next=window.__metrics()
        return next.frames>m.frames&&next.cloudField==='loading'&&next.camera[0]!==m.camera[0]
      },before)
    }finally{await page.keyboard.up('ArrowRight')}
    assert.equal(requests.length,1)
    release()
  }else{
    assert.equal(requests.length,0)
    await select('sunny')
  }
  const wanted=late?'ready':'fallback'
  await page.waitForFunction(status=>window.__metrics().cloudField===status,wanted)
  await settle('sunny')
  const after=await stats()
  assert(after.frames>before.frames)
  const timing=await page.evaluate(()=>{
    const submitted=performance.getEntriesByName('campus-submitted')[0].startTime
    const files=performance.getEntriesByType('resource').filter(r=>r.name.includes('/cumulus.webp'))
    return [submitted,...files.map(r=>r.startTime)]
  })
  assert.equal(timing.length,2)
  assert(timing[1]>=timing[0])
  assert.match(requests[0],/\/cumulus\.webp\?v=[a-f0-9]{12}$/)
  await page.screenshot({path:'artifacts/'+tag+'-'+mode+'.png'})
  if(!late){
    await select('night')
    await settle('night')
    await select('sunny')
    await settle('sunny')
    assert.equal((await stats()).cloudField,'fallback')
  }
  assert.equal(requests.length,1)
  assert.deepEqual(errors,[])
  console.log('PASS',mode,first,before.cloudField,'to',after.cloudField,
    'first submission and cloud request ms',timing.map(Math.round),'frames',before.frames,after.frames)
}finally{
  release()
  await browser.close()
}
