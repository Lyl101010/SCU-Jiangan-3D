/** Measure updates during an actual pause on a walk. A full scene draw and
 * an animation over the same background are separate observations. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='still',device='desktop',shot='bridgeWalk',seconds='12',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const {page,browser,errors}=await open(mobile?{width:390,height:844,mobile:true}:{width:1024,height:668})
page.setDefaultTimeout(viewTimeout(90000))
const ready=()=>page.waitForFunction(()=>{
  const m=window.__metrics?.()
  return m&&m.frames>0&&!m.loading&&!m.drawing&&!m.flight&&!m.fast&&m.scale===1
})
const snap=key=>page.screenshot({path:'artifacts/'+tag+'-'+key+'.png'})
try{
  await page.goto(entry+'?shot='+shot+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await ready()
  await snap('start')
  const sample=await page.evaluate(ms=>new Promise(resolve=>{
    const get=()=>{
      const m=window.__metrics()
      return {at:performance.now(),whole:m.frames,people:m.peopleFrames||0,position:m.camera,
        ready:!m.loading&&!m.drawing&&!m.fast,patches:m.sunPatches,actors:m.visitors,
        size:[m.width,m.height],tex:m.textures,geometry:m.geometry,heap:performance.memory?.usedJSHeapSize}
    }
    const begin=get(),marks=[begin]
    let last=begin
    function poll(){
      const m=get()
      if(m.whole!==last.whole||m.people!==last.people)marks.push(m)
      last=m
      if(m.at-begin.at>=ms)resolve({begin,end:m,marks})
      else requestAnimationFrame(poll)
    }
    requestAnimationFrame(poll)
  }),+seconds*1000)
  const {begin,end,marks}=sample
  const whole=end.whole-begin.whole,people=end.people-begin.people,elapsed=end.at-begin.at
  assert.ok(begin.actors&&elapsed>=+seconds*1000)
  for(const m of marks){
    assert.deepEqual(m.position,begin.position)
    assert.deepEqual(m.size,begin.size)
  }
  const gaps=marks.slice(1).map((m,i)=>m.at-marks[i].at)
  gaps.push(end.at-marks.at(-1).at)
  const stats={elapsed:Math.round(elapsed),whole,people,updatesPerSecond:+((whole+people)*1000/elapsed).toFixed(2),
    longestMs:Math.round(Math.max(...gaps)),heapMB:end.heap&&+(end.heap/1e6).toFixed(1),textures:end.tex}
  console.log(tag,shot,stats)
  assert.ok(whole+people>0)
  await snap('end')
  assert.deepEqual(errors,[])
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({entry,shot,device,quality,stats,...sample,errors}))
}finally{await browser.close()}
