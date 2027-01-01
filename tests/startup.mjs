/** A fresh Chromium per run. These are browser-side milestones. In
 * particular a signalled fence does not measure physical display latency.
 * Keep screenshot runs separate from timing-only comparisons.
 * --first ends after the loader and the first fence. There is no final
 * quality or post-input measurement in that run. Use only on a local build. */
import {open,entry,viewTimeout} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {programSummary} from './probePrograms.mjs'
const args=process.argv.slice(2)
const firstOnly=args.at(-1)==='--first'
if(firstOnly)args.pop()
const [tag='boot',mode='desktop',quality='medium',trial='timing',root='dist',extra='']=args
if(firstOnly)assert.ok(!process.env.CAMPUS_URL&&!extra&&['timing','probe'].includes(trial),
  'Use --first for an isolated home timing or GL probe only')
if(trial==='probe'||trial==='unknown'||trial==='paint')assert.ok(!process.env.CAMPUS_URL,'Use the offline build to instrument GL')
const switching=trial==='change',interrupt=switching||trial==='interrupt'
const interaction=interrupt||trial==='input'
const mobile=mode==='mobile'
const viewport=mobile?{width:390,height:844,mobile}:mode==='laptop'?{width:960,height:640}:{width:1280,height:800}
const {page,browser,errors}=await open({...viewport,root})
page.setDefaultTimeout(viewTimeout(100000))
try{
  if(trial==='paint')await page.addInitScript(()=>{
    // Profile-only build. Reading Texture.image here would itself
    // request a first paint, so inspect the raw canvas identity instead.
    const contexts=new WeakMap(),proto=HTMLCanvasElement.prototype,open=proto.getContext
    proto.getContext=function(kind,...args){
      if(kind==='2d'&&!contexts.has(this))contexts.set(this,Math.round(performance.now()))
      return open.call(this,kind,...args)
    }
    window.surfaceTimes=()=>Object.fromEntries([...window.profileScene.mat.maps].map(
      ([name,map])=>[name,contexts.get(map.source.data)??null]))
  })
  if(trial==='unknown')await page.addInitScript(()=>{
    // Privacy settings may leave the renderer name unavailable.
    const api=WebGL2RenderingContext.prototype
    const original=api.getExtension
    api.getExtension=function(name){
      return name==='WEBGL_debug_renderer_info'?null:original.call(this,name)
    }
  })
  if(trial==='probe')await page.addInitScript(()=>{
    // Separate diagnostics from timing. GPU work from earlier commands may
    // turn up at a later synchronous query or an implicit driver flush.
    const probe=window.glCost={totals:{},long:[],programs:[],uploads:[]}
    const api=WebGL2RenderingContext.prototype
    let start=0,last=0,n=0,current
    // Count only our isolated production build. Compare complete shader
    // sources within this page, with no extra synchronous WebGL queries.
    // Optional local build with VITE_PROFILE=1. Tag each linked pair with
    // what the app actually drew. Do not query any GL state or retain meshes.
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      const {renderer}=world
      const before=renderer.renderBufferDirect
      probe.buffers=[]
      const size=renderer.setDrawingBufferSize
      renderer.setDrawingBufferSize=function(w,h,r){
        const start=performance.now()
        const result=size.call(this,w,h,r)
        probe.buffers.push({w,h,r,start,ms:performance.now()-start})
        return result
      }
      renderer.renderBufferDirect=function(camera,scene,geometry,material,obj,group){
        const r=renderer.info.render,was=r.calls,tri=r.triangles
        const out=before.call(this,camera,scene,geometry,material,obj,group)
        if(was!==r.calls&&current){
          const original=world.motion.regular.get(obj)||material
          const kind=original.userData.physicalArea||''
          const name=original.name||obj.name||obj.parent?.name||material.type
          const role=(kind?kind+'/':'')+name
          current.owners??={}
          current.owners[role]=(current.owners[role]||0)+r.triangles-tri
          if(r.triangles===tri&&obj.isMesh){
            const e=current.empty??=[]
            const address=[]
            for(let m=obj;m&&m!==scene;m=m.parent)address.push(m.name||m.type)
            const matched=world.clipping?.groups.flatMap(g=>g.items.filter(it=>it.mesh===obj))??[]
            e.push({role,address,pass:camera===world.camera?'main':'other',
              count:obj.count,indices:geometry.index?.count,positions:geometry.attributes.position?.count,
              drawRange:{...geometry.drawRange},visibility:obj.visible,
              clip:matched.map(p=>[!!p.selection,!!p.patch]),flags:Object.keys(obj.userData)})
          }
          current.flags??=Object.keys(material.defines||{})
        }
        return out
      }
    }})
    const sources=new Map(),shaders=new WeakMap(),links=new WeakMap(),programs=new WeakMap()
    const source=api.shaderSource,attach=api.attachShader
    api.shaderSource=function(shader,code){
      if(!sources.has(code))sources.set(code,sources.size+1)
      const shaderName=code.match(/#define SHADER_NAME (\S+)/)?.[1]
      const label=code.match(/\b(officeWindows|libraryWindows|labLights|treeSpill|teachingPane|poolPane|arenaPane|gateLights|bridgeLights|portalStone|marketWindow|skyNoise|treeTint|lightSky|leafShade|meadow|wallDepth|skyline|catalog|turf|facing|bulb|foliage)\b/)?.[1]
      const tinted=/^#define USE_INSTANCING_COLOR\b/m.test(code)
      const classroom=code.includes('rgb=classroomLight(')
      shaders.set(shader,{id:sources.get(code),bytes:code.length,name:shaderName,label,tinted,classroom})
      return source.call(this,shader,code)
    }
    api.attachShader=function(program,shader){
      if(!links.has(program))links.set(program,[])
      links.get(program).push(shaders.get(shader))
      return attach.call(this,program,shader)
    }
    const next=()=>{
      n++
      start=performance.now()
      requestAnimationFrame(next)
    }
    requestAnimationFrame(next)
    for(const key of ['getProgramInfoLog','getShaderInfoLog','getProgramParameter','getParameter','getActiveUniform',
      'getUniformLocation','getAttribLocation','getExtension','createProgram','compileShader','linkProgram',
      'useProgram','bufferData','texImage2D','texStorage2D','texSubImage2D','generateMipmap','drawArrays',
      'drawElements','drawElementsInstanced','drawArraysInstanced','bindFramebuffer','fenceSync',
      'flush','clientWaitSync','blitFramebuffer','renderbufferStorageMultisample']){
      const original=api[key]
      api[key]=function(...args){
        const t=performance.now()
        const value=original.apply(this,args)
        const cost=performance.now()-t
        const row=probe.totals[key]??=[0,0,0]
        row[0]++
        row[1]+=cost
        row[2]=Math.max(row[2],cost)
        if(cost>=10)probe.long.push([n,Math.round(start),Math.round(t),key,Math.round(cost),last])
        if(key==='texSubImage2D'||key==='texImage2D'){
          // Use JS arguments alone. Reading any GL state here can stall a
          // later frame or change which method appears to be blocking.
          const data=args.at(-1)
          const image=data instanceof HTMLImageElement
          const width=image?data.naturalWidth:data?.width??args[4],height=image?data.naturalHeight:data?.height??args[5]
          const path=image?(data.currentSrc||data.src).split('/').at(-1).split('?')[0].slice(0,40):undefined
          if(width*height>=65536||cost>=8)probe.uploads.push({at:Math.round(t),ms:Math.round(cost),width,height,
            file:path,source:data?.constructor?.name||'none',program:last})
        }
        if(key==='linkProgram'){
          const item={i:++last,at:Math.round(t),shaders:links.get(args[0]),draws:0,total:0}
          probe.programs.push(item)
          programs.set(args[0],item)
        }else if(key==='useProgram')current=programs.get(args[0])
        else if(key.startsWith('draw')&&current){
          current.first??=Math.round(t)
          current.draws++
          const k=key.startsWith('drawArrays')?2:1
          current.total+=args[k]*(key.endsWith('Instanced')?args.at(-1):1)
        }
        if(key==='getExtension'&&args[0]==='KHR_parallel_shader_compile')probe.parallel=!!value
        return value
      }
    }
  })
  await page.addInitScript(observeInput=>{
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
          marks.frames.push({surfaces:window.surfaceTimes?.(),n:m.frames,at:now,fast:m.fast,scale:m.scale,width:m.width,height:m.height,
            mode:m.mode,camera:m.camera,scene:m.scene,season:m.season,weather:m.weather,calls:m.draws,triangles:m.triangles,skyline:m.skyline,heap:performance.memory?.usedJSHeapSize})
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
          marks.settled||=now
          if(!observeInput)return
          if(window.early?.released&&m.frames>window.early.n){
            marks.afterInput=now
            return
          }
        }
      }
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  },interaction)
  await page.goto(entry+'?quality='+quality+(extra?'&'+extra:''),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.boot?.firstDone&&window.boot.hidden)
  if(trial==='capture')await page.screenshot({path:'artifacts/'+tag+'-first.png'})
  if(interrupt){
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.drawing&&m.fast&&!m.loading&&!document.body.hasAttribute('data-moving')
    })
  }
  if(interaction){
    const key=await page.evaluate(change=>{
      const {camera,frames,mode,scene,drawing}=window.__metrics()
      // The gallery reserves arrows for changing photographs. A pan must
      // interrupt the gallery and keep the previous weather and season.
      const key=mode==='walk'?'w':scene&&!change?'d':'ArrowRight'
      window.early={eye:camera,n:frames,begin:performance.now(),drawing,key,change}
      return key
    },switching)
    await page.keyboard.down(key)
    try{
      await page.waitForFunction(()=>{
        const s=window.early,m=window.__metrics()
        if(m.frames<=s.n||m.camera.every((v,i)=>Math.abs(v-s.eye[i])<.05))return false
        s.ms??=Math.round(performance.now()-s.begin)
        return s.change||m.frames>s.n+3
      })
    }finally{await page.keyboard.up(key)}
    await page.evaluate(()=>{window.early.released=true})
    // Keep the observer alive through the first fully restored camera.
    // A separate Playwright poll can run before the observer on that frame.
    await page.waitForFunction(()=>window.boot.afterInput>0)
  }else if(!firstOnly){
    await page.waitForFunction(()=>window.boot.settled>0)
  }
  if(trial==='capture')await page.screenshot({path:'artifacts/'+tag+'-complete.png'})
  const info=await page.evaluate(()=>{
    const mark=k=>Math.round(performance.getEntriesByName('campus-'+k)[0].startTime)
    const m=window.__metrics()
    return {...window.boot,probe:window.glCost,submitted:mark('submitted'),ready:mark('ready'),early:window.early?.ms,key:window.early?.key,interrupted:window.early?.drawing,
      dpr:devicePixelRatio,inner:[innerWidth,innerHeight],
      threads:navigator.hardwareConcurrency,software:m.software,stable:[m.draws,m.triangles,m.width,m.height]}
  })
  assert.deepEqual(errors,[])
  if(info.probe){
    info.programs=programSummary(info)
    console.log(tag,'programs',JSON.stringify(info.programs))
  }
  if(interrupt)assert.ok(info.interrupted&&info.early>=0,'no input observed during enhancement')
  assert.ok(info.frames.length>0&&info.firstDone>0&&info.hidden>0)
  if(firstOnly){
    assert.ok(info.frames[0].mode==='aerial'&&!info.frames[0].scene)
    info.firstOnly=true
    info.settled=null
    info.stable=null
  }else assert.ok(info.settled>0)
  if(interaction)assert.ok(info.afterInput>=info.settled)
  if(trial==='paint'){
    const painted=info.frames.map(f=>Object.entries(f.surfaces).filter(([,at])=>at!=null).map(([k])=>k))
    assert.ok(painted.at(-1).length)
    console.log('Surfaces at first and final draw',painted[0],painted.at(-1))
  }
  if(trial==='unknown')assert.equal(info.software,false)
  const request=new URLSearchParams(extra)
  if(interaction){
    const first=info.frames[0],last=info.frames.at(-1)
    if(switching){
      assert.ok(first.scene&&last.scene&&last.scene!==first.scene,'gallery did not advance')
    }else{
      assert.equal(last.scene,undefined,'input did not release the gallery')
      assert.equal(last.weather,first.weather)
      assert.equal(last.season,first.season)
      if(first.scene)assert.equal(info.key,'d')
    }
  }
  if(request.get('mode')==='walk'){
    const first=info.frames[0]
    assert.equal(first.mode,'walk')
    assert.equal(first.fast,info.software&&quality!=='high'&&first.weather!=='rain')
    const last=info.frames.at(-1)
    assert.ok(last.mode==='walk'&&!last.fast&&last.scale===1)
    if(info.early===undefined)assert.ok(first.camera.every((v,i)=>Math.abs(v-last.camera[i])<.01),'moving before input')
  }
  if(!request.has('place')&&!request.has('mode')){
    const view=request.get('shot')??request.get('scene')
    const expected={lakeSummer:'afternoon',bridgePhoto:'night',library:'sunny',
      artGallery:'sunny',artPassage:'overcast'}
    if(Object.hasOwn(expected,view)&&(view!=='library'||request.has('shot'))){
      const first=info.frames[0],last=info.frames.at(-1)
      assert.equal(first.mode,'aerial')
      const staged=info.software&&quality!=='high'&&request.get('season')!=='autumn'&&first.weather===expected[view]
      assert.equal(first.fast,staged,'wrong opening detail for '+view)
      assert.ok(last.mode==='aerial'&&!last.fast&&last.scale===1,'incomplete recovery')
      const moved=first.camera.some((v,i)=>Math.abs(v-last.camera[i])>.05)
      assert.equal(moved,info.early!==undefined,'unexpected camera displacement')
    }
  }
  if(trial==='unknown'||quality==='high'){
    assert.ok(!info.frames[0].fast&&info.frames[0].scale===1&&info.frames[0].skyline===0)
  }
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({tag,mode,trial,quality,extra,url:entry,
    browser:browser.version(),viewport,...info},null,2))
  console.log(tag,'submitted',info.submitted,'ready',info.ready,'fence',info.firstDone,'loader gone',info.hidden,
    'full',info.settled,'restored',info.afterInput,'first input',info.early,'first frame',info.frames[0].calls,info.frames[0].triangles,'skyline',info.frames[0].skyline)
}finally{await browser.close()}
