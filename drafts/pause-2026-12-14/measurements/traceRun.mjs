import {open,entry} from '../../../tests/browser.mjs'
import {writeFile} from 'node:fs/promises'
const {page,browser,errors}=await open()
const [tag,sample='8',mode='aerial',options='normal']=process.argv.slice(2)
const key=mode==='walk'?'w':'ArrowRight'
try{
  await page.addInitScript(()=>{
    const orig=window.requestAnimationFrame.bind(window),data=window.timeline=[]
    window.requestAnimationFrame=cb=>orig(t=>{
      const s=performance.now()
      const r=cb(t)
      const time=performance.now()-s
      const m=window.__metrics?.()
      if(m&&data.at(-1)?.[3]!==m.frames)data.push([Math.round(s),Math.round(s-t),+time.toFixed(2),m.frames,Math.round(m.camera[0]*100)/100,m.width,m.loading,m.triangles,m.draws])
      return r
    })
    document.addEventListener('keydown',e=>window.timeline.push([Math.round(performance.now()),e.code,'down']))
    document.addEventListener('keyup',e=>window.timeline.push([Math.round(performance.now()),e.code,'up']))
  })
  await page.goto(entry+'?quality=medium&mode='+mode,{waitUntil:'domcontentloaded',timeout:95000})
  await page.waitForSelector('body[data-ready=campus]',{timeout:95000})
  await page.waitForFunction(()=>{const s=window.__metrics();return !s.fast&&!s.loading&&!s.flight&&s.scale===1})
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
  if(options==='hiddenUi')await page.addStyleTag({content:'body > :not(#map) {display:none !important}'})
  const records=[]
  for(let i=0;i<2;i++){
    const a=await page.evaluate(()=>window.__metrics())
    await page.keyboard.down(key)
    await page.waitForTimeout(+sample*1000)
    await page.keyboard.up(key)
    const b=await page.evaluate(()=>window.__metrics())
    await page.waitForFunction(()=>!window.__metrics().fast)
    const data=await page.evaluate(()=>window.timeline)
    const start=data.findLastIndex(x=>x[2]==='down')
    const test=data.slice(start,data.findLastIndex(x=>x[2]==='up')+1)
    const ds=test.slice(1).map((x,j)=>x[0]-test[j][0])
    console.log(i,b.frames-a.frames,'deltas',ds.slice(0,12),'last',ds.slice(-8),'max gap',Math.max(...ds),'sum time',Math.round(test.slice(1,-1).reduce((s,t)=>s+t[2],0)))
    records.push({a,b,test})
  }
  const sequence=await page.evaluate(()=>window.timeline)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({records,sequence,errors},null,1))
  if(errors.length)console.log(errors)
}finally{await browser.close()}
