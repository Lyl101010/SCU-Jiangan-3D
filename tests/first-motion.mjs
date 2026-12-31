/** Local VITE_PROFILE build only. Record the first genuine keyboard move
 * after the static campus has completed. No readbacks in the timed path. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='first-motion',root='diagnostic',device='desktop',shot='home',quality='medium',seconds='10',prelink='none']=process.argv.slice(2)
const mobile=device==='mobile',walk=process.argv.includes('--walk')
const observeFinish=process.argv.includes('--observe-finish')
const checkPlaza=process.argv.includes('--check-plaza')
if(checkPlaza)assert(shot==='home'&&quality==='medium'&&!walk&&prelink==='none',
  'Use the medium home view for the plaza prelink check')
const deviceScaleFactor=Number(process.argv.find(arg=>arg.startsWith('--dpr='))?.slice(6)??1)
assert.ok(Number.isFinite(deviceScaleFactor)&&deviceScaleFactor>0)
if(walk)assert.ok(shot==='home'&&['none','skip'].includes(prelink))
const {browser,page,errors}=await open({root,deviceScaleFactor,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
page.setDefaultTimeout(viewTimeout(320000))
try{
  // The normal run observes the integrated startup queue. 'skip' removes
  // just the extra turn batches in the same build, before compilation.
  await page.addInitScript(skip=>{
    window.turnLog=[]
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      const r=w.renderer,compile=r.compile
      r.compile=function(group,eye,scene){
        const start=w.startup
        if(!start||r.getRenderTarget()!==start.linear||eye!==w.camera)
          return compile.call(this,group,eye,scene)
        const before=r.info.programs.length,t=performance.now()
        const materials=skip?new Set():compile.call(this,group,eye,scene)
        window.turnLog.push({at:t,skip,ms:performance.now()-t,links:r.info.programs.length-before,
          jobs:group.children.map(o=>o.name||o.material.type)})
        return materials
      }
    }})
  },prelink==='skip')
  await page.goto(entry+'?quality='+quality+(walk?'':'&shot='+shot),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  const stable=(frame=0)=>page.waitForFunction(n=>{
    const m=window.__metrics()
    return !m.loading&&!m.fast&&!m.flight&&!m.drawing&&m.scale===1&&m.frames>n
  },frame)
  await stable()
  const approach=[]
  if(walk){
    // Match performance.mjs. Include the normal pan and reset before
    // entering the world on foot, so those programs are already linked.
    const mark=()=>page.evaluate(()=>({time:performance.now(),m:window.__metrics(),
      programs:window.profileScene.renderer.info.programs.length}))
    approach.push(await mark())
    await page.keyboard.down('ArrowRight')
    try{await page.waitForTimeout(10000)}finally{await page.keyboard.up('ArrowRight')}
    await page.click('#reset')
    await stable()
    const aerial=await mark()
    approach.push(aerial)
    await page.click('#walk')
    await page.waitForFunction(()=>window.__metrics().mode==='walk')
    await stable(aerial.m.frames)
    const arrival=await mark()
    assert.equal(arrival.m.mode,'walk')
    approach.push(arrival)
  }
  // Experimental pre-linking is confined to the diagnostic page. Report
  // the additional work separately. Do not hide it in the loading time.
  if(['probe','lookup'].includes(prelink)){
    const probe=await page.evaluate(async lookup=>{
      const w=window.profileScene,r=w.renderer,gl=r.getContext()
      const started=performance.now(),jobs=[],first=r.info.programs.length
      const group=w.scene.clone(false),before=r.getRenderTarget()
      if(!w.target||before||w.fast)throw Error('Stationary target required')
      const batch=(o,material)=>{
        const saved=o.material,programs=r.info.programs.length,start=performance.now()
        group.children=[o]
        o.material=material
        try{r.compile(group,w.camera,w.scene)}
        finally{o.material=saved;group.children=[]}
        jobs.push({name:o.name,material:saved.name,programs:r.info.programs.length-programs,
          ms:Math.round(performance.now()-start)})
      }
      r.setRenderTarget(w.target.buffer)
      try{
        batch(w.water.mesh,w.quality==='low'?w.water.light:w.water.moving)
        batch(w.furniture.poles.mesh,w.furniture.poles.mesh.material)
        const seen=new Set()
        w.scene.traverse(o=>{
          if(!o.isMesh||o.isInstancedMesh||!o.material.isMeshStandardMaterial)return
          const m=o.material,role=m.userData.physicalArea
          if(role!=='office-entry'&&role!=='causeway'&&m.name!=='floor-courtPaving-2')return
          if(m.transparent||seen.has(m))return
          seen.add(m)
          batch(o,w.motion.material(m))
        })
      }finally{r.setRenderTarget(before)}
      const submitted=performance.now()-started
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await new Promise(requestAnimationFrame)
      gl.deleteSync(fence)
      const ready=performance.now()-started
      // Three defers active uniform and vertex attribute queries until
      // first use. Check the outstanding cost after the driver fence.
      if(lookup)for(const program of r.info.programs.slice(first))program.getUniforms()
      if(gl.getError()!==gl.NO_ERROR)throw Error('Prelink WebGL error')
      return {jobs,submitted,ready,elapsed:performance.now()-started}
    },prelink==='lookup')
    console.log('probe',probe.jobs.length,Math.round(probe.submitted),Math.round(probe.elapsed),probe.jobs.filter(j=>j.programs))
    await writeFile('artifacts/'+tag+'-probe.json',JSON.stringify(probe,null,2))
  }
  const initial=await page.evaluate(observeFinish=>{
    const w=window.profileScene
    if(!w?.software)throw Error('Software profile required')
    const r=w.renderer,gl=r.getContext()
    const log=window.keyProfile={active:false,frames:[]}
    const start=performance.now()
    let frame
    const wrap=(obj,name,desc,level=0)=>{
      if(!obj||!obj[name])return
      const fn=obj[name]
      obj[name]=function(...args){
        if(!frame)return fn.apply(this,args)
        const programs=level===1?r.info.programs.length:0
        const a=performance.now()
        const result=fn.apply(this,args)
        if(level===1&&r.info.programs.length>programs){
          const m=args[3],o=args[4],original=w.motion.regular.get(o)
          frame.newMaterials.push({mesh:o.name,material:m.name,type:m.type,role:original?.userData.physicalArea,
            parent:o.parent?.name,sky:o===w.atmosphere.sky,skyline:o===w.skyline?.mesh,
            vertices:o.geometry?.attributes?.position?.count,
            source:original?.name,instances:!!o.isInstancedMesh,receiver:o.receiveShadow})
        }
        const elapsed=performance.now()-a
        if(!level||elapsed>=5)frame.spans.push([desc,+(a-frame.at).toFixed(2),+elapsed.toFixed(2),
          level===1?args[3]?.name||args[4]?.name||'':undefined])
        if(level===2)frame.gl[name]=(frame.gl[name]||0)+1
        return result
      }
    }
    for(const name of ['resizeBuffer','motionDetail','checkIdle'])wrap(w,name,name)
    for(const name of ['distant','surfaces','clipping'])wrap(w[name],'select',name)
    for(const name of ['grove','furniture','atmosphere','fountain','lights','visitors'])wrap(w[name],'tick',name)
    wrap(w.water,'update','lake')
    wrap(w.mat.wet,'update','wet')
    wrap(w.details,'cull','plants')
    wrap(w.target,'draw','output')
    wrap(r,'render','render')
    wrap(r,'renderBufferDirect','mesh',1)
    for(const name of ['createProgram','deleteProgram','linkProgram','compileShader','getProgramParameter',
      'getActiveUniform','getUniformLocation','getAttribLocation','getParameter','clientWaitSync',
      'useProgram','texImage2D','texSubImage2D','bufferData','bufferSubData','drawElements','drawElementsInstanced'])
      wrap(gl,name,name,2)
    // Optional upper bound, distinct from JS submission. Observe a driver
    // signal on a later callback. This does not measure the browser's scanout.
    let inputPose
    const observeDriver=()=>{
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(!fence)throw Error('No movement fence')
      gl.flush()
      const check=()=>{
        const status=gl.clientWaitSync(fence,0,0)
        if(status===gl.TIMEOUT_EXPIRED){
          log.pending=performance.now()
          requestAnimationFrame(check)
          return
        }
        gl.deleteSync(fence)
        if(status===gl.WAIT_FAILED)throw Error('First movement check failed')
        log.finished=performance.now()
      }
      requestAnimationFrame(check)
    }
    const original=w.render
    w.render=function(...args){
      if(!log.active)return original.apply(this,args)
      frame={at:performance.now(),time:args[0],spans:[],gl:{},newMaterials:[],fast:w.fast,
        shadow:w.atmosphere.sun.castShadow,programs:r.info.programs.length,number:w.frames}
      const drawn=original.apply(this,args)
      frame.ms=performance.now()-frame.at
      frame.after=r.info.programs.length
      frame.fastAfter=w.fast
      frame.drawn=drawn
      frame.triangles=r.info.render.triangles
      log.frames.push(frame)
      frame=undefined
      if(observeFinish&&drawn&&!log.submitted&&w.fast&&
          window.__metrics().camera.some((value,i)=>Math.abs(value-inputPose[i])>1e-6)){
        log.submitted=performance.now()
        observeDriver()
      }
      return drawn
    }
    addEventListener('keydown',e=>{
      log.input=e.timeStamp
      log.event=performance.now()
      log.active=true
      const initial=window.__metrics()
      inputPose=initial.camera
      function observe(){
        const m=window.__metrics()
        if(m.frames>initial.frames&&m.camera.some((x,i)=>Math.abs(x-initial.camera[i])>1e-6))
          log.changed=performance.now()
        else if(log.active)requestAnimationFrame(observe)
      }
      requestAnimationFrame(observe)
    },{once:true})
    addEventListener('keyup',e=>{log.active=false;log.up=e.timeStamp},{once:true})
    return {start,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],
      programs:r.info.programs.length,metrics:window.__metrics(),turnLog:window.turnLog,
      ready:performance.getEntriesByName('campus-ready')[0]?.startTime}
  },observeFinish)
  if(!walk)await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  const key=walk?'w':'ArrowRight'
  await page.keyboard.down(key)
  try{await page.waitForTimeout(+seconds*1000)}finally{await page.keyboard.up(key)}
  if(observeFinish)await page.waitForFunction(()=>window.keyProfile.finished>0)
  const timeline=await page.evaluate(()=>window.keyProfile)
  const frames=timeline.frames.filter(t=>t.drawn&&t.fastAfter)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({initial,timeline,errors,approach},null,2))
  assert(frames.length>0)
  if(checkPlaza){
    // Test the work list, not absolute times on a shared CPU. Capture the
    // first pan after settling, when no earlier input cancelled the queue.
    const {ready,turnLog}=initial,prepared=turnLog.flatMap(t=>t.jobs)
    assert(turnLog.length<=2&&turnLog.every(t=>t.at>=ready&&t.jobs.length<=8))
    const added=frames.flatMap(f=>f.newMaterials.map(m=>m.role||m.source||m.mesh))
    for(const id of ['plaza-stone','linkFinish','linkGlass','avenue-lawn']){
      assert.equal(prepared.filter(key=>key===id).length,+mobile,'Unexpected representative count for '+id)
      if(mobile)assert(!added.includes(id),'Linked during the first pan: '+id)
    }
    console.log('Verified plaza prelinks',prepared.length,'jobs in',turnLog.length,'batches')
  }
  assert.ok(timeline.changed>=timeline.input,'No first camera displacement observed')
  console.log(key,'first displacement',Math.round(timeline.changed-timeline.input),'ms')
  if(observeFinish){
    assert.ok(timeline.submitted>=timeline.input&&timeline.finished>=timeline.submitted)
    console.log('first moving submission, last pending, driver complete ms',
      [timeline.submitted,timeline.pending,timeline.finished].map(t=>t?Math.round(t-timeline.input):null))
  }
  console.log('turn',initial.turnLog.length,'batches',initial.turnLog.reduce((n,b)=>n+b.links,0),'links',
    'callback starts',frames.slice(0,5).map(t=>Math.round(t.at-timeline.input)))
  console.log(tag,'initial',Math.round(initial.start),'programs',initial.programs,
    'handler',Math.round(timeline.event-timeline.input),'frames',frames.length)
  for(const t of frames.slice(0,5)){
    console.log('start',Math.round(t.at-timeline.input),'ms',Math.round(t.ms),'programs',t.programs,t.after,
      'links',t.gl.linkProgram||0,'slow',t.spans.filter(s=>s[2]>25).map(s=>[s[0],Math.round(s[2]),s[3]||''].join('/')).slice(0,6))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
