/** Visit the production URL once, reframe the untouched home view, then
 * turn a phone during a walk. No profiling hooks or artificial camera. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='home',device='desktop',quality='medium']=process.argv.slice(2)
const phone=device==='mobile'
const sizes=phone?[[390,844],[320,897],[600,900],[844,390]]:[[1136,720],[1440,900],[1000,862],[768,910]]
const [width,height]=sizes[0]
const {browser,page,errors}=await open({width,height,mobile:phone})
page.setDefaultTimeout(viewTimeout(80000))
const metrics=()=>page.evaluate(()=>window.__metrics())
const stable=async()=>{
  await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(true)))))
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.frames>0&&m.scale===1&&!m.fast&&!m.loading&&!m.flight&&!m.drawing
  })
}
const click=id=>phone?page.tap('#'+id):page.click('#'+id)
const resize=async([width,height])=>{
  await page.setViewportSize({width,height})
  await page.waitForFunction(([x,y])=>innerWidth===x&&innerHeight===y,[width,height])
  await stable()
}
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const expected=['w599647565','long','r9454822']
const problems=[]
async function read(tag){
  const m=await metrics()
  const pins=await page.evaluate(ids=>ids.map(id=>{
    const p=document.getElementById('pin-'+id)
    const {left,top,width,height}=p.querySelector('span').getBoundingClientRect()
    const centre=document.elementFromPoint(left+width/2,top+height/2)
    if(p.hidden||width===0)return 'hidden'
    if(!p.contains(centre)||left<0||top<0||left+width>innerWidth||top+height>innerHeight)return 'covered'
    return [left,top,width,height].map(Math.round)
  }),expected)
  for(const [i,p] of pins.entries())if(!Array.isArray(p))problems.push([tag,expected[i],p])
  console.log(tag,m.camera.map(x=>+x.toFixed(1)),JSON.stringify(pins))
  await page.screenshot({path:'artifacts/'+tag+'.png'})
  return m
}
try{
  await page.goto(entry+'?quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const first=[]
  for(const size of sizes){
    await resize(size)
    const m=await read(tag+'-'+size.join('x'))
    first.push(m)
    assert.equal(m.mode,'aerial')
  }
  if(phone){
    // Same aspect, different dock clearance. Fit the untouched preset;
    // rotating a walker below must still leave their position alone.
    await resize([360,360])
    const short=await read(tag+'-360x360')
    await resize([720,720])
    const square=await read(tag+'-720x720')
    assert.ok(short.fov-square.fov>10&&dist(short.camera,square.camera)<.02)
    await resize(sizes.at(-1))
  }
  await click('walk')
  await page.waitForFunction(()=>window.__metrics().mode==='walk')
  await stable()
  const walk=await metrics()
  assert.ok(dist(walk.camera,[-123.52,1.82,193.52])<.14,'expected starting point on the long bridge')
  await resize(sizes[0])
  assert.ok(dist((await metrics()).camera,walk.camera)<.02,'rotation moved walker')
  await click('aerial')
  await stable()
  assert.ok(dist((await metrics()).camera,first[0].camera)<.1,'incorrect framing on return')
  await click('walk')
  await stable()
  assert.ok(dist((await metrics()).camera,walk.camera)<.02,'home did not enter at long bridge')
  await click('reset')
  await stable()
  assert.ok(dist((await metrics()).camera,first[0].camera)<.1,'reset did not restore home')
  for(const id of expected){
    if(problems.some(([key,i])=>key.endsWith(sizes[0].join('x'))&&i===id))continue
    await click('pin-'+id)
    await page.waitForFunction(id=>window.__metrics().place===id,id)
    await click('closeInfo')
    await click('home')
    await stable()
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(problems,[])
  console.log('PASS',device,'home pins, bridge start, orientation and return')
}finally{await browser.close()}
