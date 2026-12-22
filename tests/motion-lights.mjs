/** Examine the first software movement pass without starting a second
 * scene. Only the shader routing changes between the two readbacks. */
import {open,entry} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'

const [tag='motionLights',mode='desktop',root='dist']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL,'Use a local VITE_PROFILE=1 build')
const mobile=mode==='mobile'
const viewport=mobile?{width:390,height:844,mobile}:{width:1280,height:800}
const {browser,page,errors}=await open({...viewport,root})
try{
  await page.addInitScript(()=>{
    const watcher=new MutationObserver(()=>{
      if(document.body?.dataset.ready!=='campus')return
      watcher.disconnect()
      document.body.dataset.ready='probe'
    })
    watcher.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
  })
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]',{timeout:110000})
  const rows=await page.evaluate(()=>{
    const w=window.profileScene,nav=window.profileNav
    if(!w?.software||!w.fast||w.frames!==1)throw Error('Need the first software movement pass')
    const {camera,scene,renderer,env,motion}=w
    const gl=renderer.getContext(),steps=[]
    const programs=()=>renderer.info.programs.length
    const draw=()=>{
      const {drawingBufferWidth:width,drawingBufferHeight:height}=gl
      renderer.info.reset()
      w.target.draw(renderer,scene,camera)
      const raw=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw)
      if(gl.getError()!==gl.NO_ERROR||!raw.some((v,i)=>i%4!==3&&v>0))throw Error('Empty frame')
      const {calls,triangles}=renderer.info.render
      return {width,height,raw,calls,triangles,programs:programs()}
    }
    const check=sky=>{
      const {raw,...stats}=draw()
      // A positive night uniform selects all local programs. Restore its
      // value before any draw, so the actual light is unchanged.
      env.night.value=1
      motion.lighting()
      env.night.value=0
      const other=draw()
      motion.lighting()
      const after=draw()
      const diffs=b=>{
        let count=0
        if(b.calls!==stats.calls||b.triangles!==stats.triangles)throw Error('Geometry changed')
        for(let i=0;i<raw.length;i+=4)
          if(raw[i]!==b.raw[i]||raw[i+1]!==b.raw[i+1]||raw[i+2]!==b.raw[i+2])count++
        return count
      }
      steps.push({sky,...stats,withLamps:other.programs,changed:diffs(other),restored:diffs(after)})
    }
    const original=programs()
    check('sunny')
    const t=performance.now()*.001+1
    const counts=[]
    for(const [i,sky] of ['dusk','night','dawn','rain','afternoon','sunny'].entries()){
      w.setWeather(sky)
      if(!w.fast)throw Error('Left the fast path')
      const enabled=sky==='dusk'||sky==='night'||sky==='dawn'
      if(!motion.lamps.size)throw Error('No candidate surfaces')
      for(const [mat,source] of motion.lamps){
        if((mat.fragmentShader===source)!==enabled)throw Error('Incorrect lamp selection at '+sky)
      }
      camera.position.x+=.014
      if(!w.render(t+i*.06,nav.focus,true))throw Error('Missed '+sky)
      counts.push([sky,renderer.info.render.calls,programs()])
      if(!enabled)check(sky)
    }
    return {original,steps,counts}
  })
  console.log(JSON.stringify(rows))
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(rows,null,2))
  assert.deepEqual(errors,[])
  for(const step of rows.steps){
    assert.equal(step.changed,0,step.sky)
    assert.equal(step.restored,0,step.sky)
  }
  assert.ok(rows.steps[0].withLamps>rows.steps[0].programs,'No dormant program avoided')
}finally{await browser.close()}
