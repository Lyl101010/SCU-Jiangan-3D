/** Compare paired surfaces, plain geometry and the restored pair on each
 * frozen software frame. Build once with VITE_PROFILE=1. For example
 * node tests/motion-glass.mjs glassMobile
 * node tests/motion-glass.mjs glassCold dist links mobile  # ordinary build
 * node tests/motion-glass.mjs glassDesktop dist 'home,libraryNorth@rain,librarySashesHigh@night,wingAutumn@overcast,lake@dawn,home@sunny@move' desktop
 */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {independentInput,combinedTeaching} from './motion-guards.mjs'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL,'Local builds only')
const [tag='glass',root='dist',views='home,library,sun@golden,wingFoyer@night,overview,home@sunny@move',mode='mobile']=process.argv.slice(2)
// With --school keep the paired inputs and compare the opaque/glass
// programs against the previous combined fragment program instead.
const school=process.argv.includes('--school')
const mobile=mode==='mobile',viewport=mobile?{width:390,height:844,mobile}:{width:960,height:640}
const {browser,page,errors}=await open({root,...viewport})
page.setDefaultTimeout(viewTimeout(240000))
try{
  if(views==='links')await opening()
  else await compare()
}finally{await browser.close()}

async function load(){
  await page.addInitScript(()=>{
    const watcher=new MutationObserver(()=>{
      if(document.body?.dataset.ready!=='campus')return
      watcher.disconnect()
      document.body.dataset.ready='probe'
    })
    watcher.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
  })
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]')
}

async function compare(){
  const rows=[]
  await page.addInitScript('window.independentInput='+independentInput.toString())
  if(school)await page.addInitScript('window.combinedTeaching='+combinedTeaching.toString())
  await load()
  await page.evaluate(()=>{
    const w=window.profileScene,{renderer:r}=w,gl=r.getContext()
    if(!w?.software||!w.fast||w.frames!==1)throw Error('Need the first software frame')
    window.glassRead=target=>{
      r.setRenderTarget(target)
      const width=target?.width??gl.drawingBufferWidth,height=target?.height??gl.drawingBufferHeight
      const hdr=target&&gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)!==gl.UNSIGNED_BYTE
      const pixels=hdr?new Float32Array(width*height*4):new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,hdr?gl.FLOAT:gl.UNSIGNED_BYTE,pixels)
      r.setRenderTarget(null)
      if(gl.getError()!==gl.NO_ERROR||!pixels.some((v,i)=>i%4!==3&&v))throw Error('Invalid frame')
      return pixels
    }
    window.glassDiff=(a,b)=>{
      const result={}
      for(const key of Object.keys(a)){
        if(a[key].length!==b[key]?.length)throw Error('Different buffers at '+key)
        let count=0,max=0
        for(let i=0;i<a[key].length;i++)if(a[key][i]!==b[key][i]){
          count++;max=Math.max(max,Math.abs(a[key][i]-b[key][i]))
        }
        result[key]=[count,max]
      }
      return result
    }
  })
  for(const [i,place] of views.split(',').entries()){
    const row=await page.evaluate(({place,i})=>{
      const w=window.profileScene,nav=window.profileNav
      const {renderer:r,scene,camera,water,motion,atmosphere:air}=w
      const [shot,sky='sunny',action='open']=place.split('@')
      const t=performance.now()*.001+3
      if(i||place!=='home'){
        w.setWeather(sky)
        nav.start(shot)
        if(nav.preset!==shot)throw Error('Unknown shot '+shot)
        if(action==='move')camera.position.x+=.014
        else w.frames=0
        if(!w.render(t,nav.focus,true)||!w.fast)throw Error('Missing motion view')
      }
      const before=r.info.programs.length
      const surfaces=[],originals=new Map(),teachers=new Map()
      scene.traverse(m=>{
        if(window.combinedTeaching&&m.material?.defines?.TEACHING_GLASS){
          const mat=m.material
          if(!teachers.has(mat))teachers.set(mat,{defines:mat.defines,code:mat.fragmentShader,
            previous:window.combinedTeaching(mat.fragmentShader)})
        }
        const pane=motion.panes.get(m)
        if(!pane||pane.parent!==m)return
        surfaces.push([m,pane,pane.layers.mask])
        originals.set(m.material,m.material.vertexShader)
      })
      if(!surfaces.length)throw Error('No paired glass')
      function toggle(on){
        if(window.combinedTeaching){
          for(const [mat,{defines,code,previous}] of teachers){
            mat.defines=on?defines:{...defines}
            if(!on)delete mat.defines.TEACHING_SOLID
            mat.fragmentShader=on?code:previous
            mat.needsUpdate=true
          }
          return
        }
        for(const [parent,pane,mask] of surfaces){
          parent.layers.mask=on?0:mask
          if(on)parent.add(pane)
          else parent.remove(pane)
        }
        // The unpaired variant uses the original instance transform too.
        for(const [m,code] of originals){
          m.vertexShader=on?code:window.independentInput(code)
          m.needsUpdate=true
        }
      }
      const draw=()=>{
        const pixels={},programs=new Set(),mirrorPrograms=new Set(),direct=r.renderBufferDirect
        const finishes=new Set(),mirrorFinishes=new Set(),inputs=new Set(),wing=new Set()
        r.info.reset()
        r.renderBufferDirect=function(...args){
          const answer=direct.apply(this,args),m=args[3]
          // Count physical glass separately from opaque teaching surfaces.
          const classroom=m.defines?.TEACHING_GLASS
          if(classroom&&window.combinedTeaching){
            if(!teachers.has(m))throw Error('Untracked teaching draw')
            if(args[0]===camera)wing.add(r.properties.get(m).currentProgram.id)
          }
          const glass=classroom&&m.uniforms.surface.value>1.5
          if(m.defines?.READING_ROOM||glass){
            const set=args[0]===camera?programs:mirrorPrograms
            set.add(r.properties.get(m).currentProgram.id)
            if(args[0]===camera){
              const o=args[4],kind=m.defines.READING_ROOM?'library':'qiming'
              const boxes=o.isInstancedMesh&&motion.panes.get(o.parent)!==o
              inputs.add(kind+(boxes?'-boxes':'-pane'))
            }
          }
          if(m.defines?.PAIRED_INPUT||classroom&&!glass){
            const set=args[0]===camera?finishes:mirrorFinishes
            set.add(r.properties.get(m).currentProgram.id)
          }
          return answer
        }
        try{
          if(action==='open'&&camera.position.y<48){
            w.clipping.restore()
            water.discard()
            water.update(r,scene,camera,t,w.quality,true,w.cameraFrustum,true,true)
            if(water.reflectAmt.value>0)pixels.mirror=window.glassRead(water.rt)
            w.clipping.select(w.cameraFrustum)
          }
          const prepare=action==='open'&&air.shadowView(camera.position.distanceTo(nav.focus),w.quality)
          w.target.draw(r,scene,camera,prepare?air.sun:undefined)
          pixels.display=window.glassRead(null)
          pixels.raw=window.glassRead(w.target.buffer)
        }finally{r.renderBufferDirect=direct}
        return {pixels,wing:wing.size,inputs:[...inputs].sort(),programs:programs.size,mirror:mirrorPrograms.size,
          finishes:finishes.size,mirrorFinishes:mirrorFinishes.size,calls:r.info.render.calls,triangles:r.info.render.triangles}
      }
      const advance=water.advanceCrests
      water.advanceCrests=()=>{}
      // Re-evaluate the same program parameters on every pass, including
      // the first one after a different camera or lighting setup.
      for(const m of originals.keys())m.needsUpdate=true
      const a=draw()
      toggle(false)
      const b=draw()
      toggle(true)
      const c=draw()
      water.advanceCrests=advance
      return {place,before,wing:[a.wing,b.wing,c.wing],size:[w.canvas.width,w.canvas.height],programs:[a.programs,b.programs,c.programs],mirror:[a.mirror,b.mirror,c.mirror],
        inputs:[a,b,c].map(v=>v.inputs),finishes:[a,b,c].map(v=>v.finishes),mirrorFinishes:[a,b,c].map(v=>v.mirrorFinishes),
        geometry:[a,b,c].map(v=>[v.calls,v.triangles]),delta:window.glassDiff(a.pixels,b.pixels),repeat:window.glassDiff(a.pixels,c.pixels)}
    },{place,i})
    rows.push(row)
    console.log(JSON.stringify(row))
  }
  await page.evaluate(()=>{
    window.profileScene.setWeather('sunny')
    window.profileNav.start('library')
    document.body.dataset.ready='campus'
  })
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.fast&&!m.drawing&&!m.loading&&!m.flight&&m.scale===1
  })
  const still=await page.evaluate(()=>{
    document.body.dataset.ready='probe'
    const w=window.profileScene,{renderer:r,scene,camera,water}=w
    const saved=[]
    scene.traverse(o=>{if(o.userData.pairedBoxes)saved.push([o,o.material,o.layers.mask,o.geometry,o.children.length])})
    water.advanceCrests=()=>{}
    const draw=()=>{
      const pixels={}
      water.discard()
      water.update(r,scene,camera,performance.now()*.001,w.quality,true,w.cameraFrustum,false,false,w.mirrors)
      if(water.reflectAmt.value>0)pixels.mirror=window.glassRead(water.rt)
      r.render(scene,camera)
      pixels.display=window.glassRead(null)
      return pixels
    }
    const a=draw()
    w.motionDetail(true);w.motionDetail(false)
    for(const [node,mat,mask,geo,n] of saved)
      if(node.material!==mat||node.layers.mask!==mask||node.geometry!==geo||node.children.length!==n)throw Error('Unrestored surface')
    return {checked:saved.length,delta:window.glassDiff(a,draw()),repeat:window.glassDiff(a,draw())}
  })
  console.log('still',JSON.stringify(still))
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({viewport,rows,still},null,2))
  assert.deepEqual(errors,[])
  if(school)assert.ok(rows.some(r=>r.wing[0]>r.wing[1]),'No program split to compare')
  assert.ok(still.checked>0)
  assert.ok(still.delta.mirror,'Missing library reflection')
  for(const row of rows){
    if(school)assert.equal(row.wing[0],row.wing[2])
    assert.deepEqual(row.geometry[0],row.geometry[1])
    assert.deepEqual(row.geometry[0],row.geometry[2])
    assert.ok(row.programs[0]<=row.programs[1])
    assert.equal(row.programs[0],row.programs[2])
    assert.ok(row.mirror[0]<=row.mirror[1])
    assert.equal(row.mirror[0],row.mirror[2])
    for(const counts of [row.finishes,row.mirrorFinishes]){
      assert.ok(counts[0]<=counts[1])
      assert.equal(counts[0],counts[2])
    }
    assert.deepEqual(row.inputs[0],row.inputs[1])
    assert.deepEqual(row.inputs[0],row.inputs[2])
    if(row.place==='home'){
      // The high arrival can drop every subpixel pane of a distant wing.
      // Require a program for each remaining unpaired input and exactly
      // one per landmark on both of the paired passes.
      const visible=row.inputs[1]
      assert.ok(visible.includes('library-boxes')&&visible.includes('library-pane'))
      assert.ok(visible.includes('qiming-boxes')||visible.includes('qiming-pane'))
      assert.deepEqual(row.programs,[2,school?2:visible.length,2])
    }
  }
  for(const row of [...rows,still])for(const key of ['delta','repeat'])
    for(const [count] of Object.values(row[key]))assert.equal(count,0,row.place||'still')
}

// A separate fresh load of the ordinary build. Count calls up to the
// first submission, with no synchronous shader queries or extra draws.
async function opening(){
  await page.addInitScript(()=>{
    const counts=window.glassLinks={compiles:0,links:0,glass:[]}
    const api=WebGL2RenderingContext.prototype
    const {shaderSource,compileShader,attachShader,linkProgram}=api
    const shaders=new WeakMap(),programs=new WeakMap()
    api.shaderSource=function(shader,code){
      const name=code.match(/^#define (READING_ROOM|TEACHING_GLASS) /m)?.[1]
      if(name&&code.includes('gl_Position'))shaders.set(shader,
        name+(/^#define USE_INSTANCING_COLOR/m.test(code)?'-instances':'-plain'))
      return shaderSource.call(this,shader,code)
    }
    api.compileShader=function(shader){
      counts.compiles++
      return compileShader.call(this,shader)
    }
    api.attachShader=function(program,shader){
      if(shaders.has(shader))programs.set(program,shaders.get(shader))
      return attachShader.call(this,program,shader)
    }
    api.linkProgram=function(program){
      counts.links++
      if(programs.has(program))counts.glass.push(programs.get(program))
      return linkProgram.call(this,program)
    }
  })
  await load()
  await page.waitForFunction(()=>{
    const gl=document.querySelector('#map').getContext('webgl2')
    if(!window.glassFence){
      window.glassFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
    }
    const state=gl.clientWaitSync(window.glassFence,0,0)
    if(state===gl.WAIT_FAILED)throw Error('First frame fence failed')
    if(state===gl.TIMEOUT_EXPIRED)return false
    gl.deleteSync(window.glassFence)
    return true
  })
  const result=await page.evaluate(()=>{
    const {frames,fast,software,draws,triangles,width,height}=window.__metrics()
    return {...window.glassLinks,frames,fast,software,draws,triangles,width,height}
  })
  console.log(tag,JSON.stringify(result))
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(result,null,2))
  assert.deepEqual(errors,[])
  assert.ok(result.software&&result.fast&&result.frames===1)
  assert.ok(result.glass.length&&result.links>result.glass.length)
  assert.equal(result.compiles,2*result.links)
}
