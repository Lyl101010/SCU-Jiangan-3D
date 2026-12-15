/** Compare presented frames at a fixed bridge camera. The two sample boxes
 * are clear of land, lamps, labels, moving people and touch controls. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [tag='ripples',quality='medium']=process.argv.slice(2)
const {page,browser,errors}=await open({width:1024,height:682})
try{
  await page.goto(entry+'?shot=bridgePhoto&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]',{timeout:75000})
  await page.waitForSelector('#loader',{state:'hidden'})
  const frames=[]
  let last=0,eye
  for(let i=0;i<4;i++){
    await page.waitForFunction(n=>{
      const m=window.__metrics()
      return m.frames>n&&!m.drawing&&!m.fast&&!m.loading&&m.scale===1
    },last,{timeout:75000})
    const m=await page.evaluate(()=>window.__metrics())
    if(eye)assert.deepEqual(m.camera,eye)
    else eye=m.camera
    last=m.frames
    const image=await page.screenshot({path:'artifacts/'+tag+'-'+i+'.png',animations:'disabled'})
    frames.push(image.toString('base64'))
    console.log('frame',last,m.draws,m.triangles)
  }
  const changes=await page.evaluate(async frames=>{
    const surface=new OffscreenCanvas(1024,682)
    const ctx=surface.getContext('2d',{willReadFrequently:true})
    const samples=[]
    for(const frame of frames){
      const bytes=Uint8Array.from(atob(frame),v=>v.charCodeAt(0))
      const bmp=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
      ctx.drawImage(bmp,0,0)
      bmp.close()
      samples.push([[530,365,129,46],[568,302,109,32]].map(box=>{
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
  },frames)
  console.log('open lake / reflection',JSON.stringify(changes))
  // Detect a stalled surface or a large jump in exposure. This cannot test
  // the perceived smoothness of movement on a physical device.
  assert.ok(changes.some(([a])=>a.meanAbs>.075))
  for(const pair of changes)for(const patch of pair)assert.ok(Math.abs(patch.shift)<8)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
