/** Open an actual walking link. Move, change settings or take a picture
 * while the first simplified view is being replaced on a software renderer. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
const [tag='arrival',action='touch']=process.argv.slice(2)
assert.ok(['touch','photo','settings'].includes(action))
const mobile=action==='touch'
const [width,height]=mobile?[390,844]:[1024,668]
const {browser,page,errors}=await open({width,height,mobile})
page.setDefaultTimeout(95000)
const read=()=>page.evaluate(()=>window.__metrics())
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>1&&!m.fast&&!m.loading&&!m.flight&&!m.drawing&&m.scale===1
})
try{
  const query='?quality=medium&mode=walk&place='+(action==='photo'?'east':'long')
  await page.goto(entry+query,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const start=await read()
  assert.equal(start.mode,'walk')
  assert.ok(start.software&&start.fast,'need an actual preview frame on software WebGL')
  if(mobile){
    const session=await page.context().newCDPSession(page)
    const box=await page.locator('#stick').boundingBox()
    assert.ok(box,'missing walking control')
    const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y}]})
    const x=box.x+box.width*.5,y=box.y+box.height*.5
    await touch('touchStart',x,y)
    try{
      await touch('touchMove',x,y-38)
      await page.waitForFunction(a=>{
        const b=window.__metrics()
        return b.frames>a.frames&&Math.hypot(b.camera[0]-a.camera[0],b.camera[2]-a.camera[2])>.25
      },start,{timeout:18000})
    }finally{await touch('touchEnd')}
    const moved=await read()
    assert.ok(moved.fast&&moved.mode==='walk')
    await stable()
    const end=await read()
    assert.ok(Math.hypot(end.camera[0]-start.camera[0],end.camera[2]-start.camera[2])>.25)
    assert.ok(end.detail.includes('long'))
    console.log('moved',start.camera,end.camera,end.detail)
  }else if(action==='photo'){
    await page.keyboard.press('h')
    await page.keyboard.press('Space')
    await page.waitForSelector('#printPhoto[open]')
    const source=await page.evaluate(async()=>{
      const img=document.getElementById('printImage')
      await img.decode()
      return [img.naturalWidth,img.naturalHeight]
    })
    assert.deepEqual(source,[width,height])
    const m=await read()
    assert.ok(!m.fast&&m.detail.includes('east'))
    const download=page.waitForEvent('download')
    await page.click('#downloadPhoto')
    await (await download).saveAs('artifacts/'+tag+'-print.png')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#printPhoto',{state:'hidden'})
    await page.keyboard.press('Escape')
    await page.waitForSelector('body:not([data-framing])')
    console.log('photo',source,m.detail)
  }else{
    await page.click('#settings')
    await page.click('#visitors')
    await page.click('[data-quality=low]')
    await page.click('#settings')
    await stable()
    const end=await read()
    assert.ok(!end.visitors&&!end.peopleActive)
    assert.equal(end.quality,'low')
    assert.equal(end.peopleFrames,0)
    assert.equal(end.sunPatches,0)
    assert.ok(end.camera.every((v,i)=>Math.abs(v-start.camera[i])<.01))
    // The place link stores an oblique bridge view before entering
    // first person. The aerial button returns to it, while reset goes home.
    await page.click('#aerial')
    await stable()
    const back=await read()
    assert.ok(back.mode==='aerial'&&!back.visitors)
    assert.ok(back.camera.every((v,i)=>Math.abs(v-[-78.76,21.36,197.54][i])<.025),back.camera.join())
    await page.click('#reset')
    await stable()
    const home=await read()
    assert.ok(home.mode==='aerial'&&!home.visitors&&home.camera[1]>30)
    console.log('returned',back.camera,home.camera,home.quality)
  }
  await page.screenshot({path:'artifacts/'+tag+'-'+action+'.png'})
  assert.deepEqual(errors,[])
  console.log('PASS',action,entry)
}finally{await browser.close()}
