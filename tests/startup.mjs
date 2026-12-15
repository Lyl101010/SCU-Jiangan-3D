/** A fresh Chromium per run. These are browser-side milestones. In
 * particular a signalled fence does not measure physical display latency.
 * Keep screenshot runs separate from timing-only comparisons. */
import {open,entry} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
const [tag='boot',mode='desktop',quality='medium',trial='timing',root='dist',extra='']=process.argv.slice(2)
const mobile=mode==='mobile'
const viewport=mobile?{width:390,height:844,mobile}:{width:1280,height:800}
const {page,browser,errors}=await open({...viewport,root})
page.setDefaultTimeout(100000)
try{
  await page.addInitScript(()=>{
    const stamp=()=>Math.round(performance.now())
    const marks=window.boot={stages:[],frames:[],gaps:[],hidden:0,firstDone:0,settled:0}
    let last=0,gl,fence
    function record(){
      const now=stamp(),label=document.querySelector('#percent')?.textContent
      if(label&&label!==marks.stages.at(-1)?.[0])marks.stages.push([label,now])
      if(last&&now-last>120)marks.gaps.push([last,now-last])
      last=now
      const m=window.__metrics?.()
      if(m?.frames){
        if(m.frames!==marks.frames.at(-1)?.n){
          marks.frames.push({n:m.frames,at:now,fast:m.fast,scale:m.scale,width:m.width,height:m.height,
            calls:m.draws,triangles:m.triangles,heap:performance.memory?.usedJSHeapSize})
        }
        if(!marks.firstDone){
          if(!fence){
            gl=document.getElementById('map').getContext('webgl2')
            fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
            gl.flush()
          }
          const state=gl.clientWaitSync(fence,0,0)
          if(state===gl.CONDITION_SATISFIED||state===gl.ALREADY_SIGNALED){
            marks.firstDone=now
            gl.deleteSync(fence)
          }
        }
        if(!marks.hidden&&document.getElementById('loader')?.hidden&&document.body.dataset.ready==='campus'){
          marks.hidden=now
        }
        if(marks.hidden&&marks.firstDone&&!m.drawing&&!m.loading&&!m.fast&&!m.flight&&m.scale===1){
          marks.settled=now
          return
        }
      }
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
  await page.goto(entry+'?quality='+quality+(extra?'&'+extra:''),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.boot?.firstDone&&window.boot.hidden)
  if(trial==='capture')await page.screenshot({path:'artifacts/'+tag+'-first.png'})
  if(trial==='input'){
    await page.evaluate(()=>{
      const {camera,frames}=window.__metrics()
      window.early={eye:camera,n:frames,begin:performance.now()}
    })
    await page.keyboard.down('ArrowRight')
    try{
      await page.waitForFunction(()=>{
        const s=window.early,m=window.__metrics()
        if(m.frames<=s.n||m.camera.every((v,i)=>Math.abs(v-s.eye[i])<.05))return false
        s.ms??=Math.round(performance.now()-s.begin)
        return m.frames>s.n+3
      })
    }finally{await page.keyboard.up('ArrowRight')}
    await page.waitForFunction(()=>{const m=window.__metrics();return !m.fast&&!m.drawing&&!m.loading&&m.scale===1})
  }else{
    await page.waitForFunction(()=>window.boot.settled>0)
  }
  if(trial==='capture')await page.screenshot({path:'artifacts/'+tag+'-complete.png'})
  const info=await page.evaluate(()=>{
    const mark=k=>Math.round(performance.getEntriesByName('campus-'+k)[0].startTime)
    const m=window.__metrics()
    return {...window.boot,submitted:mark('submitted'),ready:mark('ready'),early:window.early?.ms,
      threads:navigator.hardwareConcurrency,software:m.software,stable:[m.draws,m.triangles,m.width,m.height]}
  })
  assert.deepEqual(errors,[])
  assert.ok(info.frames.length>0&&info.firstDone>0)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({tag,mode,trial,quality,extra,url:entry,
    browser:browser.version(),viewport,...info},null,2))
  console.log(tag,'submitted',info.submitted,'ready',info.ready,'fence',info.firstDone,'loader gone',info.hidden,
    'full',info.settled,'first input',info.early,'first frame',info.frames[0].calls,info.frames[0].triangles)
}finally{await browser.close()}
