/** Re-shoot both covers from our own running production build.
 * No supplied photographs. Inspect artifacts/opening before copying files.
 * npm run build && node scripts/opening-view.mjs [wide|tall]
 */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from '../tests/browser.mjs'

assert(!process.env.CAMPUS_URL,'Use the matching local production archive')
const pick=process.argv[2]
const frames={
  wide:{width:1440,height:900,budget:96*1024},
  tall:{width:768,height:1440,budget:68*1024}
}
assert(!pick||Object.hasOwn(frames,pick))
const bundle=await build({entryPoints:['src/core/views.ts'],bundle:true,write:false,format:'esm',platform:'node'})
const {frameView}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
await mkdir('artifacts/opening',{recursive:true})
for(const [key,{width,height,budget}] of Object.entries(frames)){
  if(pick&&key!==pick)continue
  const expected=frameView('sun',width/height)
  const {browser,page,errors}=await open({width,height,mobile:key==='tall'})
  page.setDefaultTimeout(160000)
  try{
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(entry+'?scene=sun&quality=medium',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames>0&&m.triangles>0&&!m.flight&&!m.loading&&!m.drawing&&!m.fast&&m.scale===1
    })
    const s=await page.evaluate(()=>window.__metrics())
    assert.equal(s.presentedWeather,'golden')
    assert.equal(s.presentedSeason,'summer')
    assert.equal(s.scene,'sun')
    assert.equal(s.quality,'medium')
    assert.deepEqual([s.width,s.height],[width,height])
    assert(Math.hypot(...s.camera.map((v,i)=>v-expected.eye[i]),...s.focus.map((v,i)=>v-expected.aim[i]))<.003)
    assert(Math.abs(s.fov-expected.fov)<.002)
    await page.addStyleTag({content:'body>:not(#map){display:none!important}'})
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
    const png=await page.screenshot({path:'artifacts/opening/'+key+'.png'})
    const {src,quality}=await page.evaluate(async ({encoded,budget})=>{
      const image=new Image()
      image.src='data:image/png;base64,'+encoded
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.naturalWidth
      canvas.height=image.naturalHeight
      const context=canvas.getContext('2d')
      context.drawImage(image,0,0)
      const pixels=context.getImageData(0,0,canvas.width,canvas.height).data
      let high=0,low=255
      for(let i=0;i<pixels.length;i+=16){
        low=Math.min(low,pixels[i+1])
        high=Math.max(high,pixels[i+1])
      }
      if(high-low<150)throw Error('Insufficient contrast in the rendered image')
      for(const quality of [.84,.79,.74,.69,.64,.59,.54,.49]){
        const src=canvas.toDataURL('image/webp',quality)
        if(atob(src.split(',')[1]).length<=budget)return {src,quality}
      }
      throw Error('Review the image dimensions and byte limit')
    },{encoded:png.toString('base64'),budget})
    assert.match(src,/^data:image\/webp;base64,/)
    assert.deepEqual(errors,[])
    const webp=Buffer.from(src.split(',')[1],'base64')
    await writeFile('artifacts/opening/bridge-'+key+'.webp',webp)
    console.log(key,width,height,s.triangles,quality,webp.length)
  }finally{await browser.close()}
}
