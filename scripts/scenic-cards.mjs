/** Render the campus itself under a Pages-style path. No campus photographs.
 * npm run build && node scripts/scenic-cards.mjs [shot,shot,...]
 * Inspect artifacts/scenic/ before replacing the corresponding public files. */
import {open,entry} from '../tests/browser.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const scenes=JSON.parse(await readFile('data/scenic.json','utf8'))
const requested=new Set(process.argv[2]?.split(',')||scenes.map(s=>s.id))
const work=scenes.filter(s=>requested.has(s.id))
assert.equal(work.length,requested.size,'Unknown scene')
await mkdir('artifacts/scenic',{recursive:true})
const {browser,page,errors}=await open({width:960,height:600})
page.setDefaultTimeout(85000)
try{
  let total=0
  for(const {id,season,weather} of work){
    const search=new URLSearchParams({shot:id,season,weather,quality:'medium'})
    await page.goto(entry+'?'+search,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(([s,w])=>{
      const m=window.__metrics()
      return m.frames>0&&m.triangles>0&&!m.loading&&!m.drawing&&!m.fast&&
        m.presentedSeason===s&&m.presentedWeather===w
    },[season,weather])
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
    await writeFile('artifacts/scenic/'+id+'.webp',bytes)
    console.log(id,season,weather,bytes.length)
  }
  console.log(work.length,'cards',total,'bytes')
}finally{await browser.close()}
