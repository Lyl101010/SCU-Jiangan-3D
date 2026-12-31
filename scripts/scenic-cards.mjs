/** Render the campus itself under a Pages-style path. No campus photographs.
 * npm run build && node scripts/scenic-cards.mjs [shot,shot,...]
 * Add --gallery to navigate the existing menu and test switching scenes
 * in a single visit. Inspect artifacts/scenic/ before replacing assets. */
import {open,entry,viewTimeout} from '../tests/browser.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

// Supply a separate list to shoot candidate views without releasing a
// menu whose pictures do not exist yet. Validate against real camera keys.
const gallery=process.argv.includes('--gallery')
const [ids,catalog]=process.argv.slice(2).filter(arg=>arg!=='--gallery')
assert.ok(!gallery||!catalog,'Gallery mode uses the built-in menu')
const scenes=JSON.parse(await readFile(catalog||'data/scenic.json','utf8'))
const viewModule=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {views}=await import('data:text/javascript;base64,'+Buffer.from(viewModule.outputFiles[0].contents).toString('base64'))
const requested=new Set(ids?.split(',')||scenes.map(s=>s.id))
const work=scenes.filter(s=>requested.has(s.id))
assert.equal(work.length,requested.size,'Unknown scene')
await mkdir('artifacts/scenic',{recursive:true})
const {browser,page,errors}=await open({width:960,height:600})
page.setDefaultTimeout(viewTimeout(85000))
try{
  let total=0,count=0
  for(const {id,title,season,weather} of work){
    const start=Date.now()
    assert.ok(Object.hasOwn(views,id)&&/^[a-z][A-Za-z0-9]*$/.test(id),'Unknown camera '+id)
    let previous=0
    if(gallery&&count){
      await page.click('#sceneTitle')
      const card=page.locator('button[data-scene-id="'+id+'"]')
      await card.scrollIntoViewIfNeeded()
      await card.locator('img').evaluate(async img=>{
        await img.decode()
        if(img.naturalWidth!==384||img.naturalHeight!==240)throw Error('Bad preview '+img.src)
      })
      previous=await page.evaluate(()=>window.__metrics().frames)
      await card.click()
      await page.waitForSelector('#gallery',{state:'hidden'})
    }else{
      const view=gallery?{scene:id}:{shot:id,season,weather}
      const search=new URLSearchParams({...view,quality:'medium'})
      await page.goto(entry+'?'+search,{waitUntil:'domcontentloaded'})
      await page.waitForSelector('body[data-ready=campus]')
      await page.waitForSelector('#loader',{state:'hidden'})
    }
    await page.waitForFunction(([s,w,name,min])=>{
      const m=window.__metrics()
      return (!name||m.scene===name)&&m.frames>min&&m.triangles>0&&!m.loading&&!m.drawing&&!m.fast&&
        !m.flight&&m.scale===1&&m.presentedSeason===s&&m.presentedWeather===w
    },[season,weather,gallery?id:'',previous])
    if(gallery)assert.equal(await page.textContent('#sceneTitle'),title)
    const shot=await page.evaluate(()=>window.__metrics())
    const target=views[id]
    assert.ok(Math.hypot(...shot.camera.map((x,i)=>x-target.eye[i]),...shot.focus.map((x,i)=>x-target.aim[i]))<.002,
      'The browser did not settle at '+id)
    const hide=await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    const frame=await page.screenshot()
    if(gallery)await hide.evaluate(style=>style.remove())
    // Read the composited frame. The renderer can discard its drawing buffer.
    const webp=await page.evaluate(async png=>{
      const image=new Image()
      image.src='data:image/png;base64,'+png
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=384
      canvas.height=240
      const g=canvas.getContext('2d')
      g.imageSmoothingQuality='high'
      g.drawImage(image,0,0,canvas.width,canvas.height)
      const bytes=g.getImageData(0,0,canvas.width,canvas.height).data
      let low=255,high=0
      for(let i=0;i<bytes.length;i+=4){
        low=Math.min(low,bytes[i+1])
        high=Math.max(high,bytes[i+1])
      }
      if(high-low<64)throw Error('No contrast in render')
      return canvas.toDataURL('image/webp',.8)
    },frame.toString('base64'))
    assert.match(webp,/^data:image\/webp;base64,/)
    assert.deepEqual(errors,[])
    const bytes=Buffer.from(webp.split(',')[1],'base64')
    total+=bytes.length
    // Keep the exact unscaled frame beside the card for inspection.
    // Only the WebP file is a deployable asset.
    await writeFile('artifacts/scenic/'+id+'.png',frame)
    await writeFile('artifacts/scenic/'+id+'.webp',bytes)
    count++
    console.log(id,season,weather,bytes.length,Date.now()-start,'ms')
  }
  console.log(work.length,'cards',total,'bytes')
}finally{await browser.close()}
