/** A local profile build is required. Measure complete draws including
 * readback, never use these synchronous timings as a visitor frame rate. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='study',root='diagnostic',device='desktop',weather='sunny',key='researchPorch']=process.argv.slice(2)
const mobile=device==='mobile'
const {page,browser,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:822,height:496})})
page.setDefaultTimeout(viewTimeout(125000))
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?shot='+key+'&weather='+weather+'&capture=1&quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(()=>{const m=window.__metrics();return !m.loading&&!m.drawing&&!m.fast&&m.frames>0})
  const info=await page.evaluate(()=>{
    const w=window.profileScene
    const {renderer:r,camera,scene,cameraFrustum,mat}=w
    const m=mat.research.mirror
    const gl=r.getContext()
    const passes=m.passes,size=m.size
    if(!passes||!size||r.getRenderTarget()||w.fast||!m.uniforms.doorGain.value)throw Error('missing stationary reflection')
    if(w.showVisitors)throw Error('moving visitors in fixed comparison')
    const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
    const read=()=>{
      const bytes=new Uint8Array(4*W*H)
      r.render(scene,camera)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      return bytes
    }
    const region=w.grove.region.value,original=region.clone()
    if(!(original.w>0))throw Error('expected active foreground trees')
    const update=(quality='medium',fast=false,c=camera,t)=>{
      m.update(r,scene,c,cameraFrustum,quality,fast,region,w.mirrors,t)
      if(!region.equals(original))throw Error('grove clip changed in the ordinary view')
    }
    const base=read(),initial=r.info.memory.textures
    update('medium',true)
    if(m.uniforms.doorGain.value!==0)throw Error('stale reflection during motion')
    const flat=read()
    update()
    if(m.passes!==passes)throw Error('unchanged eye lost its reflection')
    const again=read()
    const corners=[]
    for(const a of [-.5,.5])for(const b of [-.5,.5]){
      const p=m.center.clone().addScaledVector(m.across,a*m.width)
      p.y+=m.height*b
      p.project(camera)
      corners.push([(p.x+1)*W*.5,(p.y+1)*H*.5])
    }
    const lo=[0,1].map(k=>Math.min(...corners.map(p=>p[k]))-2)
    const hi=[0,1].map(k=>Math.max(...corners.map(p=>p[k]))+2)
    let changed=0,peak=0,outside=0,restored=0
    for(let i=0;i<base.length;i+=4){
      let d=0
      for(let j=i;j<i+3;j++){
        d=Math.max(d,Math.abs(base[j]-flat[j]))
        restored=Math.max(restored,Math.abs(base[j]-again[j]))
      }
      if(d){
        const x=i/4%W,y=Math.floor(i/4/W)
        if(x<lo[0]||x>hi[0]||y<lo[1]||y>hi[1])outside++
        changed++
        peak=Math.max(peak,d)
      }
    }
    const times=[],calls=[]
    for(const force of [false,true,true,false,false,true,true,false]){
      if(force)m.changed()
      const start=performance.now()
      r.info.reset()
      const shadow=r.shadowMap.needsUpdate
      update()
      if(r.getRenderTarget()||shadow!==r.shadowMap.needsUpdate)throw Error('renderer state leaked')
      read()
      times.push(Math.round((performance.now()-start)*10)/10)
      calls.push(r.info.render.calls)
    }
    const count=m.passes-passes
    const far=camera.clone()
    far.position.addScaledVector(m.normal,48)
    update('medium',false,far)
    const released=r.info.memory.textures
    if(m.size||m.uniforms.doorScene.value||m.uniforms.doorGain.value)throw Error('did not release far reflection')
    update()
    const back=read()
    let reentry=0
    for(let i=0;i<base.length;i++)reentry=Math.max(reentry,Math.abs(back[i]-base[i]))
    const returned=r.info.memory.textures
    const walking=camera.clone()
    const track=(distance,t)=>{
      walking.position.copy(camera.position).addScaledVector(m.across,distance)
      const n=m.passes
      update('medium',false,walking,t)
      return m.passes-n
    }
    const cadence=[track(.2,1),track(.36,1.01),track(.38,1.14),track(.89,1.19),track(.91)]
    update('low')
    if(m.size||m.uniforms.doorScene.value)throw Error('reflection on low')
    return {W,H,size,passes,count,changed,peak,outside,restored,reentry,times,calls,initial,released,returned,cadence,gl:gl.getError()}
  })
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(info,null,2))
  console.log(info)
  assert.deepEqual(errors,[])
  assert.equal(info.gl,0)
  assert.ok(info.changed>5000&&info.peak>=12)
  assert.equal(info.count,4)
  assert.deepEqual(info.cadence,[1,0,1,1,1])
  assert.equal(info.outside,0)
  assert.equal(info.restored,0)
  assert.equal(info.reentry,0)
  assert.equal(info.initial-1,info.released)
  assert.equal(info.returned,info.initial)
}finally{await browser.close()}
