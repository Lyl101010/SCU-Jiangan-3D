/** Local VITE_PROFILE build only. Record the first genuine keyboard move
 * after the static campus has completed. No readbacks in the timed path. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='first-motion',root='diagnostic',device='desktop',shot='home',quality='medium',seconds='10']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
page.setDefaultTimeout(320000)
try{
  await page.goto(entry+'?quality='+quality+'&shot='+shot,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.loading&&!m.fast&&!m.flight&&!m.drawing&&m.scale===1&&m.frames>0
  })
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
    return {start,programs:r.info.programs.length,metrics:window.__metrics()}
  })
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(+seconds*1000)
  await page.keyboard.up('ArrowRight')
  const timeline=await page.evaluate(()=>window.keyProfile)
  const frames=timeline.frames.filter(t=>t.drawn&&t.fastAfter)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({initial,timeline,errors},null,2))
  assert(frames.length>0)
  console.log(tag,'initial',Math.round(initial.start),'programs',initial.programs,
    'handler',Math.round(timeline.event-timeline.input),'frames',frames.length)
  for(const t of frames.slice(0,5)){
    console.log('start',Math.round(t.at-timeline.input),'ms',Math.round(t.ms),'programs',t.programs,t.after,
      'links',t.gl.linkProgram||0,'slow',t.spans.filter(s=>s[2]>25).map(s=>[s[0],Math.round(s[2]),s[3]||''].join('/')).slice(0,6))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
