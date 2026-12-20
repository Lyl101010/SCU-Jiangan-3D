/** Isolated VITE_PROFILE build. Keep time, pose and weather constant. Mask
 * just the reflection layer of the droplets for the comparison draw. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='spray',shots='fountain,fountain@night,poolside,fountainSide@rain',quality='medium']=process.argv.slice(2)
const {browser,page,errors}=await open({width:960,height:640})
page.setDefaultTimeout(90000)
try{
  for(const place of shots.split(',')){
    const [shot,weather='sunny']=place.split('@')
    await page.goto(entry+'?'+new URLSearchParams({shot,weather,quality}),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.body.dataset.ready==='campus'&&!!window.profileScene)
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames&&!m.fast&&!m.flight&&!m.drawing&&!m.loading&&m.scale===1
    })
    const result=await page.evaluate(()=>{
      document.body.dataset.ready='probe'
      const w=window.profileScene
      const {renderer:r,camera,scene,water,cameraFrustum,fountain,quality}=w
      if(!fountain.root.visible)throw Error('sprinklers not visible')
      const drops=fountain.root.children[1],mask=drops.layers.mask
      const gl=r.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
      r.setRenderTarget(null)
      const measure=(enable,t)=>{
        drops.layers.mask=mask
        if(!enable)drops.layers.set(1)
        r.info.reset()
        water.update(r,scene,camera,t,quality,true,cameraFrustum)
        const px=drops.material.uniforms.mirrorPx.value
        const {calls,points}=r.info.render
        r.info.reset()
        r.render(scene,camera)
        if(drops.material.uniforms.mirrorPx.value!==0)throw Error('wrong screen scale')
        const buffer=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
        const image=r.domElement.toDataURL('image/png').split(',')[1]
        return {buffer,image,cost:[calls,points,r.info.render.calls,r.info.render.points],px}
      }
      const t=performance.now()*.001+30
      const a=measure(false,t),b=measure(true,t+1)
      let count=0,sum=0,peak=0
      const bounds=[width,height,0,0]
      for(let i=0;i<width*height;i++){
        let delta=0
        for(let k=i*4;k<i*4+3;k++)delta+=Math.abs(b.buffer[k]-a.buffer[k])
        sum+=delta
        peak=Math.max(peak,delta)
        if(delta<12)continue
        count++
        const x=i%width,y=height-1-Math.floor(i/width)
        bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y)
        bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y)
      }
      return {size:[width,height],images:[a.image,b.image],meta:[a.px,b.px,water.rt.height],
        added:b.cost.map((v,i)=>v-a.cost[i]),count,sum,peak,bounds}
    })
    const {images,meta,added,count,sum,...info}=result
    for(const [i,png] of images.entries())
      await writeFile('artifacts/'+tag+'-'+place+'-'+i+'.png',Buffer.from(png,'base64'))
    console.log(place,quality,JSON.stringify({meta,added,count,sum,...info}))
    assert.deepEqual(added,quality==='low'?[0,0,0,0]:[1,6738,0,0])
    if(quality==='low')assert.equal(sum,0)
    else{
      assert.equal(meta[0],0)
      assert.equal(meta[1],meta[2])
      assert(count>100,'expected a visible reflection')
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
