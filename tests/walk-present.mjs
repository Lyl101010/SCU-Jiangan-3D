/** Where does the first walk presentation spend its time?
 * Use only a local VITE_PROFILE=1 build. The first sample observes a real
 * arrival without readback. Subsequent measurements reuse that completed
 * view with the scene paused and force completion with one pixel. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const [tag='present',root='diagnostic',device='desktop',rounds='5']=process.argv.slice(2)
const mobile=device==='mobile'
assert.ok(Number.isSafeInteger(+rounds)&&+rounds>=1)
const {page,errors,browser}=await open({root,...(mobile?{mobile,width:390,height:844,deviceScaleFactor:2}:
  {width:1280,height:800})})
page.setDefaultTimeout(viewTimeout(300000))
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      const r=w.renderer,gl=r.getContext(),draw=r.render
      // A stationary frame consists of a cached background followed by a
      // depth-tested live layer. Observe the first such pair on the canvas.
      r.render=function(scene,camera){
        const first=scene===w.refinement?.output&&!r.getRenderTarget()&&!window.arrival
        const overlay=camera===w.camera&&camera.layers.isEnabled(3)&&window.arrival&&!window.arrival.submitted
        if(first)window.arrival={start:performance.now(),before:r.info.programs.length}
        const result=draw.apply(this,arguments)
        if(first)Object.assign(window.arrival,{background:performance.now(),mid:r.info.programs.length})
        if(overlay){
          const a=window.arrival
          a.submitted=performance.now()
          a.after=r.info.programs.length
          const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
          gl.flush()
          const next=()=>{
            a.next??=performance.now()
            const status=gl.clientWaitSync(fence,0,0)
            if(status===gl.TIMEOUT_EXPIRED){requestAnimationFrame(next);return}
            a.status=status
            a.finished=performance.now()
            gl.deleteSync(fence)
          }
          requestAnimationFrame(next)
        }
        return result
      }
    }})
  })
  await page.goto(entry+'?quality=medium&mode=walk',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>{
    const m=window.__metrics?.()
    return m&&m.mode==='walk'&&m.peopleActive&&!m.drawing&&!m.fast&&!m.loading&&window.arrival?.finished
  })
  const sample=await page.evaluate(async rounds=>{
    document.body.dataset.ready='probe'
    const w=window.profileScene
    if(!w?.software)throw Error('Software profile required')
    const {camera,renderer:r,scene,refinement:q}=w,gl=r.getContext(),a=window.arrival
    if(!q.reusable||q.active||q.people!==w.visitors.root||a.status===gl.WAIT_FAILED)
      throw Error('Need completed walk with nearby people')
    const poses=[],rows=[],pixel=new Uint8Array(4)
    const read=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const original=r.render,mesh=r.renderBufferDirect
    let part='',collect=false
    r.render=function(s,c){
      if(c!==camera||!c.layers.isEnabled(3))return original.apply(this,arguments)
      if(part==='colour'||part==='depth')return
      const mask=c.layers.mask
      try{
        if(part==='people')c.layers.disable(4)
        return original.apply(this,arguments)
      }finally{c.layers.mask=mask}
    }
    r.renderBufferDirect=function(c,scene,g,m,o){
      const prior=r.info.render.triangles
      const result=mesh.apply(this,arguments)
      if(collect)poses.push([o.name||m.name||m.type,r.info.render.triangles-prior])
      return result
    }
    const frame=()=>new Promise(requestAnimationFrame)
    const one=async (key,n)=>{
      await frame()
      part=key
      const material=q.screen.material,visible=q.people.visible
      try{
        if(part==='colour')q.screen.material=q.plain
        if(part==='guards')q.people.visible=false
        r.info.reset()
        collect=n===-1&&key==='all'
        const start=performance.now()
        q.present(scene,camera)
        const submitted=performance.now()
        read()
        const done=performance.now()
        if(n>=0)rows.push({key,call:submitted-start,ms:done-start,draws:r.info.render.calls,
          triangles:r.info.render.triangles})
      }finally{
        q.people.visible=visible
        q.screen.material=material
      }
    }
    try{
      read()
      const keys=['all','depth','guards','people','colour']
      for(let n=-1;n<rounds;n++){
        for(const k of keys)await one(k,n)
        keys.reverse()
      }
    }finally{r.render=original;r.renderBufferDirect=mesh}
    return {metrics:window.__metrics(),arrival:a,poses,rows,error:gl.getError()}
  },+rounds)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(sample,null,2))
  const a=sample.arrival
  console.log('first backdrop, submit, next callback, ready ms',
    [a.background,a.submitted,a.next,a.finished].map(k=>Math.round(k-a.start)),
    'programs',a.before,a.mid,a.after)
  for(const key of new Set(sample.rows.map(r=>r.key))){
    const rows=sample.rows.filter(r=>r.key===key),first=rows[0]
    const values=rows.map(r=>r.ms).sort((a,b)=>a-b)
    console.log(key,first.draws,first.triangles,'ms',values.map(Math.round).join(','))
  }
  assert.equal(sample.error,0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
