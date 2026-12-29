/** Render the campus itself under a Pages-style path. No campus photographs.
 * npm run build && node scripts/scenic-cards.mjs [shot,shot,...]
 * Inspect artifacts/scenic/ before replacing the corresponding public files. */
import {open,entry,viewTimeout} from '../tests/browser.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

// Supply a separate list to shoot candidate views without releasing a
// menu whose pictures do not exist yet. Validate against real camera keys.
const scenes=JSON.parse(await readFile(process.argv[3]||'data/scenic.json','utf8'))
const viewModule=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {views}=await import('data:text/javascript;base64,'+Buffer.from(viewModule.outputFiles[0].contents).toString('base64'))
const requested=new Set(process.argv[2]?.split(',')||scenes.map(s=>s.id))
const work=scenes.filter(s=>requested.has(s.id))
assert.equal(work.length,requested.size,'Unknown scene')
await mkdir('artifacts/scenic',{recursive:true})
const {browser,page,errors}=await open({width:960,height:600})
page.setDefaultTimeout(viewTimeout(85000))
try{
  let total=0
  for(const {id,season,weather} of work){
    assert.ok(Object.hasOwn(views,id)&&/^[a-z][A-Za-z0-9]*$/.test(id),'Unknown camera '+id)
    const search=new URLSearchParams({shot:id,season,weather,quality:'medium'})
    await page.goto(entry+'?'+search,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(([s,w])=>{
      const m=window.__metrics()
      return m.frames>0&&m.triangles>0&&!m.loading&&!m.drawing&&!m.fast&&
        m.presentedSeason===s&&m.presentedWeather===w
    },[season,weather])
    const shot=await page.evaluate(()=>window.__metrics())
    const target=views[id]
    assert.ok(Math.hypot(...shot.camera.map((x,i)=>x-target.eye[i]),...shot.focus.map((x,i)=>x-target.aim[i]))<.002,
      'The browser did not settle at '+id)
    await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    const frame=await page.screenshot()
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
    console.log(id,season,weather,bytes.length)
  }
  console.log(work.length,'cards',total,'bytes')
}finally{await browser.close()}
