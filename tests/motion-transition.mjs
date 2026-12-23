/** Compare software motion variants with a populated stationary shadow
 * map. In the reference pass ordinary and instanced meshes use the same
 * material wrapper, as they did before separate caches. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='transition',root='diagnostic',device='desktop',weather='sunny',views='home,walk,library,bridgePhoto,qimingGarden,gymPass,swimPorch,trackTurn,gate,street,southGate']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
page.setDefaultTimeout(340000)
try{
  await page.goto(entry+'?quality=medium&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForFunction(()=>{
    const s=window.__metrics()
    return !s.fast&&!s.drawing&&!s.loading&&!s.flight&&s.frames>0&&s.scale===1
  })
  const report=await page.evaluate(list=>{
    const w=window.profileScene,nav=window.profileNav
    const {camera,target,atmosphere:{sun},renderer:r}=w
    if(!w.software||!target||!sun.castShadow||!sun.shadow.map||r.shadowMap.needsUpdate)
      throw Error('The stationary shadow must exist before moving')
    const gl=r.getContext(),tick=performance.now()*.001,origin=sun.shadow.map.texture
    const draw=target.draw,direct=r.renderBufferDirect
    let reference=false
    const receivers=new Set(),runs=[]
    target.draw=function(r,scene,cam){
      if(!reference)return draw.call(this,r,scene,cam)
      const swapped=[]
      scene.traverseVisible(o=>{
        if(!o.isInstancedMesh)return
        const original=w.motion.regular.get(o)
        if(!original||o.material!==w.motion.instanced.get(original))return
        swapped.push([o,o.material])
        o.material=w.motion.material(original,false)
      })
      if(!swapped.length)throw Error('Missing instance materials')
      try{return draw.call(this,r,scene,cam)}
      finally{for(const [o,m] of swapped)o.material=m}
    }
    r.renderBufferDirect=function(cam,scene,g,m,o,group){
      if(cam===camera&&o.receiveShadow&&r.getRenderTarget()===target.buffer&&
         (m.lights||m.isMeshLambertMaterial||m.isMeshStandardMaterial||m.isMeshPhongMaterial)){
        receivers.add([m.name,o.name,m.type].join('/'))
      }
      return direct.call(this,cam,scene,g,m,o,group)
    }
    const measure=archived=>{
      reference=archived
      w.lastActive=tick
      const before=r.info.programs.length,t0=performance.now()
      if(!w.render(tick,nav.focus,true)||!w.fast)throw Error('Expected a moving camera')
      const submit=performance.now()-t0
      if(!sun.castShadow||r.shadowMap.needsUpdate||sun.shadow.map.texture!==origin)throw Error('Shadow state changed')
      const buf=target.buffer,{width,height}=buf
      const pixels=new Uint8Array(width*height*4)
      r.setRenderTarget(buf)
      try{gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)}
      finally{r.setRenderTarget(null)}
      if(gl.getError()!==gl.NO_ERROR||!pixels.some((p,i)=>i%4!==3&&p))throw Error('Failed readout')
      return {pixels,links:r.info.programs.length-before,ms:Math.round(submit),triangles:r.info.render.triangles}
    }
    const difference=(a,b)=>{
      let changed=0,max=0
      for(let i=0;i<a.pixels.length;i++){
        const d=Math.abs(a.pixels[i]-b.pixels[i])
        if(d){changed++;max=Math.max(max,d)}
      }
      return [changed,max]
    }
    try{
      for(const name of list.split(',')){
        nav.mode='aerial'
        nav.start(name==='walk'?'home':name)
        if(name==='walk')nav.walkHere(true)
        else if(nav.preset!==name)throw Error('Unknown '+name)
        camera.position.x+=.014
        const a=measure(false),b=measure(true),c=measure(false)
        runs.push({name,frames:[a,b,c].map(({links,ms,triangles})=>({links,ms,triangles})),
          delta:difference(a,b),restored:difference(a,c)})
      }
    }finally{r.renderBufferDirect=direct;target.draw=draw}
    return {size:[target.buffer.width,target.buffer.height],runs,receivers:[...receivers]}
  },views)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
  console.log('size',report.size,'shadow receivers',report.receivers.length,report.receivers.slice(0,5))
  for(const s of report.runs)
    console.log(s.name,'delta',s.delta,s.restored,'program changes',s.frames.map(r=>r.links),'ms',s.frames.map(r=>r.ms))
  for(const s of report.runs){
    assert.deepEqual(s.delta,[0,0],s.name)
    assert.deepEqual(s.restored,[0,0],s.name)
    assert.equal(s.frames[0].triangles,s.frames[1].triangles)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
