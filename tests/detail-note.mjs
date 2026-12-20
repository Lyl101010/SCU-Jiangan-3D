/** The preview indicator lives in the existing title. It may never cover
 * search or change the size of the title, including at narrow widths. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
const [tag='detail-note',kind='desktop']=process.argv.slice(2)
const mobile=kind==='mobile'
const [width,height]=mobile?[320,897]:[1280,800]
const {browser,page,errors}=await open({width,height,mobile})
page.setDefaultTimeout(90000)
const read=()=>page.evaluate(()=>{
  const get=id=>document.getElementById(id)
  const source=get('detailNote')
  const box=el=>{const {left,top,right,bottom}=el.getBoundingClientRect();return [left,top,right,bottom]}
  const field=get('magnify')
  const [x,y,r,b]=box(field)
  return {
    state:getComputedStyle(source).visibility,caption:getComputedStyle(source.previousElementSibling).visibility,
    animation:source.getAnimations({subtree:true}).length,icon:!!source.querySelector('svg'),
    status:get('detailStatus').textContent,
    bounds:box(get('home')),area:box(source),search:box(field),
    hit:field.contains(document.elementFromPoint((x+r)/2,(y+b)/2))
  }
})
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.fast&&!m.drawing&&!m.loading&&!m.flight
})
try{
  if(mobile)await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const preview=await read()
  assert.equal(preview.state,'visible')
  assert.equal(preview.caption,'hidden')
  assert.ok(preview.icon)
  assert.equal(preview.animation,0)
  assert.match(preview.status,/可操作/)
  assert.ok(preview.hit&&preview.area.every((v,i)=>i<2?v>=preview.bounds[i]:v<=preview.bounds[i]))
  await page.screenshot({path:'artifacts/'+tag+'-preview.png'})
  await stable()
  const ready=await read()
  assert.equal(ready.state,'hidden')
  assert.equal(ready.caption,'visible')
  assert.equal(ready.status,'')
  assert.deepEqual(ready.bounds,preview.bounds)
  assert.deepEqual(ready.search,preview.search)
  assert.ok(ready.hit)
  await page.screenshot({path:'artifacts/'+tag+'-complete.png'})
  const n=await page.evaluate(()=>window.__metrics().frames)
  await page.keyboard.down('ArrowRight')
  try{
    await page.waitForFunction(n=>window.__metrics().frames>n+2&&window.__metrics().fast,n)
    assert.equal((await read()).state,'hidden')
  }finally{await page.keyboard.up('ArrowRight')}
  await page.waitForSelector('#detailNote',{state:'visible'})
  assert.equal((await read()).status,'')
  await stable()
  assert.equal((await read()).state,'hidden')
  assert.deepEqual(errors,[])
  console.log('PASS',kind,preview.bounds,preview.search,preview.animation,'arrive, complete, move, rest')
}finally{await browser.close()}
