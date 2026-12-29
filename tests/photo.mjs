/** Exercise the actual photographer UI on a production build, including
 * the final downloaded bytes. No WebGL internals or image mocking. */
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'

const [tag='photo',device='desktop',mode='aerial']=process.argv.slice(2)
const mobile=device!=='desktop'
const [width,height]=device==='phone'?[390,844]:mobile?[844,390]:[1024,668]
const {page,browser,errors}=await open({width,height,mobile})
page.setDefaultTimeout(viewTimeout(95000))
const metrics=()=>page.evaluate(()=>window.__metrics())
const ui=id=>mobile?page.tap('#'+id):page.click('#'+id)
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.loading&&!m.fast&&!m.drawing&&m.scale===1&&m.frames>0
})
const capture=async label=>page.screenshot({path:'artifacts/'+tag+'-'+label+'.png'})
const show=async()=>{
  if(mobile){
    await ui('settings')
    await ui('takePhoto')
  }else await page.keyboard.press('h')
  await page.waitForSelector('body[data-framing] #shutter')
  for(const key of ['top','labels','tools','mini','centerDock','reticle','stick','settingsPanel'])
    assert.ok(!await page.locator('#'+key).isVisible(),'visible '+key)
  assert.ok(await page.locator('footer a').isVisible())
}
async function shoot(label,keyboard=false){
  if(keyboard)await page.keyboard.press('Space')
  else await ui('shutter')
  await page.waitForSelector('#printPhoto[open]')
  const image=await page.evaluate(async()=>{
    const img=document.getElementById('printImage')
    await img.decode()
    const v=document.createElement('canvas')
    v.width=64;v.height=48
    const ctx=v.getContext('2d')
    ctx.drawImage(img,0,0,64,48)
    // Exclude the credit at the bottom when looking for a blank picture.
    const rgba=ctx.getImageData(0,0,64,40).data
    const levels=rgba.filter((v,i)=>i%4!==3)
    const info=window.__metrics()
    const data=await (await fetch(img.src)).arrayBuffer()
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)))
    const boxes=['#photoTitle','#printImage','#downloadPhoto','#printPhoto [data-close]'].map(q=>{
      const {x,y,right,bottom,width,height}=document.querySelector(q).getBoundingClientRect()
      return x>=-1&&y>=-1&&right<=innerWidth+1&&bottom<=innerHeight+1&&width>0&&height>0
    })
    return {source:[img.naturalWidth,img.naturalHeight],resolution:[info.width,info.height],
      range:Math.max(...levels)-Math.min(...levels),url:img.src,hash,boxes}
  })
  assert.ok(image.boxes.every(Boolean),'clipped preview '+image.boxes)
  assert.ok(image.range>35,'blank photo')
  assert.deepEqual(image.source,image.resolution)
  await capture(label+'-dialog')
  const download=page.waitForEvent('download')
  await ui('downloadPhoto')
  const item=await download
  assert.match(item.suggestedFilename(),/\.png$/)
  const dest='artifacts/'+tag+'-'+label+'.png'
  await item.saveAs(dest)
  const data=await readFile(dest)
  assert.equal(data.toString('ascii',1,4),'PNG')
  assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],image.source)
  assert.deepEqual(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))),image.hash)
  if(mobile)await page.tap('#printPhoto .secondary')
  else await page.keyboard.press('Escape')
  await page.waitForSelector('#printPhoto',{state:'hidden'})
  await page.waitForFunction(()=>!document.querySelector('#downloadPhoto').hasAttribute('href'))
  assert.ok(await page.evaluate(url=>window.releasedPhotos.includes(url),image.url))
  console.log('PASS',label,image.source.join('x'),data.length,'bytes, range',image.range,'reclaimed')
}
try{
  await page.addInitScript(()=>{
    const revoke=URL.revokeObjectURL.bind(URL)
    window.releasedPhotos=[]
    URL.revokeObjectURL=url=>{window.releasedPhotos.push(url);revoke(url)}
  })
  const query=mode==='walk'?'?place=w956998276&mode=walk&weather=night':mode==='tour'?'?mode=tour':
    mobile?'?shot=eastSix&weather=overcast':'?scene=libraryNorth'
  await page.goto(entry+query,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  if(mode!=='tour')await stable()
  await ui('settings')
  await ui('names')
  await ui('settings')
  const start=await metrics()
  assert.equal(start.labels,false)
  await show()
  if(mode==='tour')assert.ok((await metrics()).paused)
  await stable()
  await capture('frame')
  await shoot('print',!mobile)
  if(!mobile&&mode==='aerial'){
    // Cancel in the same task and make sure a delayed encode cannot reopen
    // the preview. Send a real pointer drag, then take a second exposure.
    await page.evaluate(()=>{document.querySelector('#shutter').click();document.querySelector('#leavePhoto').click()})
    await page.waitForSelector('body:not([data-framing])')
    await show()
    await page.mouse.move(430,320)
    await page.mouse.down()
    await page.mouse.move(517,356,{steps:5})
    await page.mouse.up()
    await shoot('turned')
    assert.notDeepEqual((await metrics()).camera,start.camera)
  }
  if(mobile)await ui('leavePhoto')
  else await page.keyboard.press('Escape')
  await page.waitForSelector('body:not([data-framing])')
  const end=await metrics()
  assert.equal(end.mode,start.mode)
  assert.equal(end.labels,start.labels)
  assert.equal(end.weather,start.weather)
  assert.equal(end.season,start.season)
  if(mobile&&mode!=='tour')assert.deepEqual(end.camera,start.camera)
  if(mode==='tour')assert.equal(end.paused,false)
  assert.ok(await page.locator('#settings').isVisible())
  assert.ok(await page.locator('#printPhoto').isHidden())
  assert.deepEqual(errors,[])
  console.log('PASS',device,mode,'restored',end.mode,end.weather,entry)
}finally{await browser.close()}
