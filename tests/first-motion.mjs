/** Local VITE_PROFILE build only. Record the first genuine keyboard move
 * after the static campus has completed. No readbacks in the timed path. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='first-motion',root='diagnostic',device='desktop',shot='home',quality='medium',seconds='10',prelink='none']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
page.setDefaultTimeout(320000)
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
  await page.goto(entry+'?quality='+quality+'&shot='+shot,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.loading&&!m.fast&&!m.flight&&!m.drawing&&m.scale===1&&m.frames>0
  })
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
  const initial=await page.evaluate(()=>{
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
      'useProgram','texImage2D','texSubImage2D','bufferData','bufferSubData','drawElements','drawElementsInstanced'])
      wrap(gl,name,name,2)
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
      return drawn
    }
    addEventListener('keydown',e=>{log.input=e.timeStamp;log.event=performance.now();log.active=true},{once:true})
    addEventListener('keyup',e=>{log.active=false;log.up=e.timeStamp},{once:true})
    return {start,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],
      programs:r.info.programs.length,metrics:window.__metrics(),turnLog:window.turnLog,
      ready:performance.getEntriesByName('campus-ready')[0]?.startTime}
  })
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(+seconds*1000)
  await page.keyboard.up('ArrowRight')
  const timeline=await page.evaluate(()=>window.keyProfile)
  const frames=timeline.frames.filter(t=>t.drawn&&t.fastAfter)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({initial,timeline,errors},null,2))
  assert(frames.length>0)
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
