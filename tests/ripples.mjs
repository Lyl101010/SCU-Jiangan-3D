/** Compare presented frames at a fixed lake camera. The sample boxes
 * are clear of land, lamps, labels, moving people and touch controls. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
import {waterWindows} from './waterWindows.mjs'

const [tag='ripples',quality='medium',shot='bridgePhoto',weather='sunny']=process.argv.slice(2)
assert(Object.hasOwn(waterWindows,shot),'Expected bridgePhoto or lakeSummer')
assert(['sunny','afternoon'].includes(weather))
const {width,height,boxes}=waterWindows[shot]
const {page,browser,errors}=await open({width,height})
page.setDefaultTimeout(viewTimeout(150000))
try{
  await page.goto(entry+'?shot='+shot+'&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const frames=[]
  let last=0,eye
  for(let i=0;i<4;i++){
    await page.waitForFunction(n=>{
      const m=window.__metrics()
      return m.frames>n&&!m.drawing&&!m.fast&&!m.loading&&m.scale===1&&m.cloudField==='ready'
    },last)
    const m=await page.evaluate(()=>window.__metrics())
    assert.equal(m.presentedWeather,weather)
    assert.equal(m.presentedSeason,'summer')
    assert.equal(m.quality,quality)
    if(eye)assert.deepEqual(m.camera,eye)
    else eye=m.camera
    last=m.frames
    const image=await page.screenshot({path:'artifacts/'+tag+'-'+i+'.png',animations:'disabled'})
    frames.push(image.toString('base64'))
    console.log('frame',last,m.draws,m.triangles)
  }
  const changes=await page.evaluate(async({frames,width,height,boxes})=>{
    const surface=new OffscreenCanvas(width,height)
    const ctx=surface.getContext('2d',{willReadFrequently:true})
    const samples=[]
    for(const frame of frames){
      const bytes=Uint8Array.from(atob(frame),v=>v.charCodeAt(0))
      const bmp=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
      if(bmp.width!==width||bmp.height!==height)throw Error('Unexpected frame size')
      ctx.drawImage(bmp,0,0)
      bmp.close()
      samples.push(boxes.map(box=>{
        const image=ctx.getImageData(...box).data
        const y=[]
        for(let k=0;k<image.length;k+=4)y.push((image[k]*.213+image[k+1]*.715+image[k+2]*.072))
        return y
      }))
    }
    return samples.slice(1).map((s,i)=>s.map((patch,k)=>{
      const delta=patch.map((v,j)=>v-samples[i][k][j])
      const abs=delta.map(Math.abs).sort((x,y)=>x-y)
      const mean=v=>v.reduce((x,y)=>x+y,0)/v.length
      return {shift:+mean(delta).toFixed(3),meanAbs:+mean(abs).toFixed(3),p99:+abs[Math.floor(.99*abs.length)].toFixed(3)}
    }))
  },{frames,width,height,boxes:shot==='bridgePhoto'?boxes.slice(0,2):boxes})
  console.log(shot==='bridgePhoto'?'open lake / reflection':'grove / Qiming / right / front',JSON.stringify(changes))
  // Detect a stalled surface or a large jump in exposure. This cannot test
  // the perceived smoothness of movement on a physical device.
  assert.ok(changes.some(([a])=>a.meanAbs>.075))
  for(const group of changes)for(const patch of group)assert.ok(Math.abs(patch.shift)<(shot==='bridgePhoto'?8:2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
