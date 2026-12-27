/** Where does the first walk presentation spend its time?
 * Use only a local VITE_PROFILE=1 build. The first sample observes a real
 * arrival without readback. Subsequent measurements reuse that completed
 * view with the scene paused and force completion with one pixel.
 * --mesh compares figure geometry, material and shadow reception. Only the
 * untimed warm-up reads full images to check a fixed pose. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const [tag='present',root='diagnostic',device='desktop',rounds='5']=process.argv.slice(2)
const mobile=device==='mobile',meshStudy=process.argv.includes('--mesh')
assert.ok(Number.isSafeInteger(+rounds)&&+rounds>=1)
const {page,errors,browser}=await open({root,...(mobile?{mobile,width:390,height:844,deviceScaleFactor:2}:
  {width:1280,height:800})})
page.setDefaultTimeout(viewTimeout(300000))
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      const r=w.renderer,gl=r.getContext(),draw=r.render
      let pending=null
      // A stationary frame consists of a cached background followed by a
      // depth-tested live layer. Observe the first such pair on the canvas.
      r.render=function(scene,camera){
        const first=scene===w.refinement?.output&&!r.getRenderTarget()&&!window.arrival
        const overlay=camera===w.camera&&camera.layers.isEnabled(3)&&window.arrival&&!window.arrival.submitted
        if(first)window.arrival={start:performance.now(),before:r.info.programs.length,extra:0}
        else if(pending&&camera===w.camera&&camera.layers.isEnabled(3)){
          // The driver may already have finished even though our callback
          // has not run yet. Check the fence itself without blocking.
          const status=gl.clientWaitSync(pending,0,0)
          if(status===gl.WAIT_FAILED)throw Error('Cannot observe the first pose')
          if(status===gl.TIMEOUT_EXPIRED)window.arrival.extra++
        }
        const result=draw.apply(this,arguments)
        if(first)Object.assign(window.arrival,{background:performance.now(),mid:r.info.programs.length})
        if(overlay){
          const a=window.arrival
          a.submitted=performance.now()
          a.after=r.info.programs.length
          const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
          if(!fence)throw Error('Missing first pose fence')
          pending=fence
          gl.flush()
          const next=()=>{
            a.next??=performance.now()
            const status=gl.clientWaitSync(fence,0,0)
            if(status===gl.TIMEOUT_EXPIRED){requestAnimationFrame(next);return}
            a.status=status
            a.finished=performance.now()
            pending=null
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
  const sample=await page.evaluate(async ({rounds,study})=>{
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
    const {figures:{mesh:body},tyres,movingMaterial:unlit}=w.visitors
    const g=body.geometry,idx=g.index,start=g.drawRange.start,count=g.drawRange.count
    const textile=body.material
    const submitted=idx.array,points=g.attributes.position.array
    const front=study?idx.clone():null
    // Experimental upper bound only. This ignores subpixel rounding at
    // grazing incidence. Compare the actual displayed pixels below.
    const select=()=>{
      const p=camera.position
      let k=0
      const out=front.array
      for(let j=start;j<start+count;j+=3){
        const i=3*submitted[j],u=3*submitted[j+1],v=3*submitted[j+2]
        const x=points[i],y=points[i+1],z=points[i+2]
        const a=points[u]-x,b=points[u+1]-y,c=points[u+2]-z
        const d=points[v]-x,e=points[v+1]-y,f=points[v+2]-z
        if((b*f-c*e)*(p.x-x)+(c*d-a*f)*(p.y-y)+(a*e-b*d)*(p.z-z)<0)continue
        out[k++]=submitted[j]
        out[k++]=submitted[j+1]
        out[k++]=submitted[j+2]
      }
      return k
    }
    const pixels=()=>{
      const {width,height}=r.domElement
      const image=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,image)
      return image
    }
    const diff=(image,ref)=>{
      let changed=0,strong=0,peak=0
      for(let i=0;i<image.length;i+=4){
        const d=Math.max(Math.abs(image[i]-ref[i]),Math.abs(image[i+1]-ref[i+1]),Math.abs(image[i+2]-ref[i+2]))
        if(d)changed++
        if(d>8)strong++
        peak=Math.max(peak,d)
      }
      return {changed,strong,peak}
    }
    let reference=null
    const delta={}
    const frame=()=>new Promise(requestAnimationFrame)
    const one=async (key,n)=>{
      await frame()
      part=key
      const material=q.screen.material,visible=q.people.visible
      const bodyVisible=body.visible,shade=body.receiveShadow,wheel=tyres.receiveShadow
      let selection=0
      try{
        if(part==='colour')q.screen.material=q.plain
        if(part==='guards')q.people.visible=false
        if(part==='omit')body.visible=false
        if(part==='unlit')body.material=unlit
        if(part==='noReceiver')body.receiveShadow=tyres.receiveShadow=false
        if(part==='front'){
          const t=performance.now()
          const size=select()
          selection=performance.now()-t
          g.setIndex(front)
          g.setDrawRange(0,size)
          front.clearUpdateRanges()
          front.addUpdateRange(0,size)
          front.needsUpdate=true
        }
        r.info.reset()
        collect=n===-1&&key==='all'
        const start=performance.now()
        q.present(scene,camera)
        const submitted=performance.now()
        read()
        const done=performance.now()
        if(study&&n===-1){
          if(key==='all')reference=pixels()
          if(key==='front'||key==='repeat')delta[key]=diff(pixels(),reference)
        }
        if(n>=0)rows.push({key,selection,call:submitted-start,ms:done-start,draws:r.info.render.calls,
          triangles:r.info.render.triangles})
      }finally{
        g.setIndex(idx)
        g.setDrawRange(start,count)
        body.visible=bodyVisible
        body.material=textile
        body.receiveShadow=shade
        tyres.receiveShadow=wheel
        q.people.visible=visible
        q.screen.material=material
      }
    }
    try{
      read()
      const keys=study?['all','omit','unlit','noReceiver','front','repeat']:['all','depth','guards','people','colour']
      for(let n=-1;n<rounds;n++){
        for(const k of keys)await one(k,n)
        keys.reverse()
      }
    }finally{r.render=original;r.renderBufferDirect=mesh}
    return {metrics:window.__metrics(),arrival:a,poses,rows,delta,error:gl.getError()}
  },{rounds:+rounds,study:meshStudy})
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(sample,null,2))
  const a=sample.arrival
  console.log('first backdrop, submit, next callback, ready ms',
    [a.background,a.submitted,a.next,a.finished].map(k=>Math.round(k-a.start)),
    'programs',a.before,a.mid,a.after,'extra actor draws before completion',a.extra)
  if(meshStudy)console.log('fixed pose pixel differences',sample.delta)
  for(const key of new Set(sample.rows.map(r=>r.key))){
    const rows=sample.rows.filter(r=>r.key===key),first=rows[0]
    const values=rows.map(r=>r.ms).sort((a,b)=>a-b)
    console.log(key,first.draws,first.triangles,'ms',values.map(Math.round).join(','))
  }
  assert.equal(a.extra,0,'second actor pose in flight before the first one completed')
  assert.equal(sample.error,0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
