/** Count batches that reach the completed motion depth buffer. Diagnostic
 * only: no query is used to hide objects in the production renderer. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'local VITE_PROFILE=1 build only')
const [tag='depth',spots='home,walk,qimingGarden,jingxingLine,library,overview',device='desktop',root='dist']=process.argv.slice(2)
const mobile=device==='phone',arrival=process.argv.includes('--arrival')
const {browser,page,errors}=await open({...(mobile?{width:390,height:844,mobile}:{width:1280,height:800}),root})
const results={}
try{
  if(arrival)await page.addInitScript(()=>{
    // Stop at the last yield before the first draw. Keep the genuine
    // quality and camera selection when classifying each view.
    const sizes=new WeakMap()
    window.linkedSizes=new WeakMap()
    const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
    api.shaderSource=function(shader,code){
      sizes.set(shader,code.length)
      return source.call(this,shader,code)
    }
    api.attachShader=function(program,shader){
      let record=window.linkedSizes.get(program)
      if(!record)window.linkedSizes.set(program,record=[])
      record.push(sizes.get(shader))
      return attach.call(this,program,shader)
    }
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      w.arrivalPrime=w.prime.bind(w)
      w.prime=()=>new Promise(()=>{window.measuring=true})
    }})
  })
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  if(arrival)await page.waitForFunction(()=>window.measuring&&!window.profileScene.outside,null,{timeout:175000})
  else await page.waitForFunction(()=>{
    const m=window.__metrics?.()
    return m?.frames>0&&!m.fast&&!m.flight&&!m.drawing&&!m.loading
  },null,{timeout:125000})
  for(const name of spots.split(',')){
    const record=await page.evaluate(async ({name,arrival})=>{
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software)throw Error('Use the diagnostic build on a software renderer')
      document.body.dataset.ready='probe'
      const {scene,renderer,camera}=w
      const gl=renderer.getContext()
      const time=performance.now()/1000
      nav.mode='aerial'
      nav.start(name==='walk'?'home':name)
      if(name==='walk')nav.walkHere(true)
      else if(nav.preset!==name)throw Error('Unknown view '+name)
      if(arrival){
        await w.arrivalPrime(false)
        if(w.stagedStart!=='aerial'||camera.position.y<48)throw Error('Not a high arrival')
        w.frames=0
      }else camera.position.x+=.014
      w.lastActive=time
      if(!w.render(time,nav.focus,true)||!w.fast)throw Error('No movement frame')
      const questions=[]
      const buffer=w.target.buffer
      const original=renderer.renderBufferDirect,saved=renderer.getRenderTarget()
      const background=scene.background,clear=renderer.autoClear
      const groups=new Map(w.landmarks.map(item=>[item.coarse,item.id]))
      groups.set(w.distant.mesh,'远景合并')
      // Draw into the original target without clearing it, updating the
      // scene, writing colour or changing the depth buffer. A positive
      // result can also be a depth tie or a depth-independent overlay.
      const owners=mesh=>{
        let o=mesh
        while(o.parent&&o.parent!==scene)o=o.parent
        return groups.get(o)||o.name||mesh.name||'other'
      }
      renderer.renderBufferDirect=function(cam,s,g,m,o,group){
        if(cam!==camera)return original.call(this,cam,s,g,m,o,group)
        const query=gl.createQuery(),draw=renderer.info.render
        const start=draw.triangles
        const depth=m.depthWrite,colour=m.colorWrite
        const before=draw.calls
        m.depthWrite=false
        m.colorWrite=false
        gl.beginQuery(gl.ANY_SAMPLES_PASSED,query)
        try{original.call(this,cam,s,g,m,o,group)}finally{
          gl.endQuery(gl.ANY_SAMPLES_PASSED)
          m.depthWrite=depth
          m.colorWrite=colour
        }
        const mat=w.motion.regular.get(o)??m
        const program=renderer.properties.get(m).currentProgram
        const row={owner:owners(o),name:o.name,program:program?.id,
          material:mat.name||mat.type,place:mat.userData.local,defines:Object.keys(m.defines||{}),
          sizes:arrival?window.linkedSizes.get(program.program):undefined,
          calls:draw.calls-before,triangles:draw.triangles-start,instances:o.isInstancedMesh?o.count:0,
          depth:m.depthTest,passed:false}
        questions.push({query,row})
        if(!arrival||!row.calls)return
        // Hold draw order, material cutouts and culling constant. With
        // depth disabled a positive result distinguishes an occluded
        // primitive from one which touches no surviving screen sample.
        const uncovered=gl.createQuery()
        m.depthTest=m.depthWrite=m.colorWrite=false
        gl.beginQuery(gl.ANY_SAMPLES_PASSED,uncovered)
        try{original.call(this,cam,s,g,m,o,group)}finally{
          gl.endQuery(gl.ANY_SAMPLES_PASSED)
          m.depthTest=row.depth
          m.depthWrite=depth
          m.colorWrite=colour
        }
        questions.push({query:uncovered,row,ignoreDepth:true})
      }
      renderer.autoClear=false
      scene.background=null
      try{
        renderer.setRenderTarget(buffer)
        renderer.render(scene,camera)
        gl.flush()
      }finally{
        renderer.renderBufferDirect=original
        renderer.setRenderTarget(saved)
        scene.background=background
        renderer.autoClear=clear
      }
      const start=performance.now()
      while(!questions.every(({query})=>gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))){
        if(performance.now()-start>(arrival?100000:24000))throw Error('No depth answers')
        await new Promise(requestAnimationFrame)
      }
      for(const {query,row,ignoreDepth} of questions){
        row[ignoreDepth?'onScreen':'passed']=!!gl.getQueryParameter(query,gl.QUERY_RESULT)
        gl.deleteQuery(query)
      }
      const rows=questions.filter(q=>!q.ignoreDepth&&q.row.calls).map(q=>q.row)
      if(arrival&&rows.some(r=>r.passed&&!r.onScreen))throw Error('Cannot reproduce a visible primitive')
      const count=list=>[list.length,list.reduce((s,r)=>s+r.triangles,0),new Set(list.map(r=>r.program)).size]
      let bytes=0,partial=0
      for(const {items} of w.clipping?.groups??[])for(const {selection:s} of items){
        if(!s)continue
        partial++
        const arrays=s.tints?[s.tints.source,s.transforms.source,s.bounds]:[s.stream.source,s.runs.bounds]
        for(const a of arrays)bytes+=a.byteLength
      }
      return {eye:camera.position.toArray(),size:[buffer.width,buffer.height],all:count(rows),bytes,partial,
        passing:count(rows.filter(r=>r.passed)),rows}
    },{name,arrival})
    assert.ok(record.passing[1]>100&&record.all[2]>2)
    results[name]=record
    console.log(name,record.size.join('×'),'batches / triangles / programs',record.all.join('/'),'with samples',record.passing.join('/'),'aux bytes',record.bytes)
  }
  assert.deepEqual(errors,[])
  await writeFile('artifacts/'+tag+'-depth.json',JSON.stringify(results))
}finally{await browser.close()}
