/** Pull back from the actual home screen and return with the UI buttons.
 * Corrupt one response in a local build. No synthetic requests go online. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [device='mobile']=process.argv.slice(2),mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1050,height:742})
const texture=/\/data\/district\.webp(?:\?.*)?$/
let requests=0
const local=!process.env.CAMPUS_URL
page.setDefaultTimeout(90000)
page.on('request',r=>{if(texture.test(r.url()))requests++})
const settled=async high=>{
  await page.waitForFunction(high=>{
    const m=window.__metrics()
    return (m.camera[1]>800)===high&&!m.loading&&!m.fast&&!m.flight&&!m.drawing&&m.scale===1
  },high)
  const m=await page.evaluate(()=>window.__metrics())
  assert(m.draws>0&&m.triangles>0)
  console.log(device,high?'overview':'home',m.camera[1],m.district,'requests',requests)
  return m
}
const press=async high=>{
  const id=high?'#overview':'#reset'
  await (mobile?page.tap(id):page.click(id))
  return settled(high)
}
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  if(local)await page.route(texture,route=>route.fulfill({contentType:'image/webp',body:'invalid WebP'}),{times:1})
  await page.goto(entry+'?quality=medium&capture=1',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  assert.equal((await settled(false)).district,false)
  assert.equal(requests,0,'unneeded high view texture at startup')
  if(local){
    assert.equal((await press(true)).district,false,'bad resource must fall back')
    assert.equal(requests,1)
    assert.equal((await press(false)).district,false)
  }
  assert.equal((await press(true)).district,true)
  assert.equal(requests,local?2:1)
  assert.equal((await press(false)).district,false,'reset must release the texture')
  assert.equal((await press(true)).district,true)
  assert.equal((await press(false)).district,false)
  assert.deepEqual(errors,[])
  console.log('PASS',device,local?'invalid bytes and retry':'live','release, return and re-entry')
}finally{await browser.close()}
