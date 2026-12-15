/** Check actual water pixels, reprojection and invalidation on the
 * software path. Requires a local profiling build, never a live site. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

const [tag='water',shots='home,libraryMirror@dusk,bridgePhoto,shore@rain,fountain',quality='medium']=process.argv.slice(2)
assert.ok(!process.env.CAMPUS_URL)
const {browser,page,errors}=await open({width:1024,height:682})
try{
  for(const spot of shots.split(',')){
    const [shot,weather='sunny']=spot.split('@')
    const file='artifacts/'+tag+'-'+spot
    await page.goto(entry+'?'+new URLSearchParams({shot,weather,quality}),{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]',{timeout:88000})
    await page.waitForSelector('#loader',{state:'hidden',timeout:88000})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames&&!m.loading&&!m.fast&&!m.drawing&&!m.flight
    },null,{timeout:92000})
    await page.screenshot({path:file+'-rest.png',timeout:50000})
    const result=await page.evaluate(()=>{
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software)throw Error('Requires the software profiling build')
      document.body.dataset.ready='probe'
      const t=performance.now()*.001+120 // Begin after a long wait at the same view.
      const {renderer,camera,water}=w
      const start=camera.position.clone()
      const samples=[],shots={}
      let passes=0
      const render=renderer.render.bind(renderer)
      renderer.render=(scene,view)=>{
        if(view===water.cam)passes++
        return render(scene,view)
      }
      let image
      const gl=renderer.getContext()
      const draw=(name,record=true)=>{
        if(!w.render(t+.032*Math.min(2,samples.length),nav.focus,true))throw Error('Missed '+name)
        const {reflectAmt,reuseWater}=water.mesh.material.uniforms
        samples.push({name,power:reflectAmt.value,offset:reuseWater.value.toArray(),passes,
          spray:w.fountain.root.visible?w.fountain.root.children[1].geometry.drawRange.count:0,
          size:[w.canvas.width,w.canvas.height]})
        if(!record)return
        shots[name]=w.canvas.toDataURL('image/png').split(',')[1]
        const bytes=new Uint8Array(w.canvas.width*w.canvas.height*4)
        gl.readPixels(0,0,w.canvas.width,w.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        return bytes
      }
      camera.position.x+=.014
      draw('step')
      camera.rotateY(.042)
      draw('turn')
      camera.position.x+=.48
      camera.position.z-=.18
      image=draw('walk')
      // Reproduce the same pose with the previous reflection discarded.
      // Switch the sky twice without submitting an intermediate frame.
      // The previous image must stay invalid even after returning to the
      // original sky. Keep both the world clock and the eye unchanged.
      const previous=w.weather
      w.setWeather(previous==='night'?'sunny':'night')
      w.setWeather(previous)
      const flat=draw('flat')
      let changed=0
      for(let i=0;i<image.length;i+=4){
        const d=Math.abs(flat[i]-image[i])+Math.abs(flat[i+1]-image[i+1])+Math.abs(flat[i+2]-image[i+2])
        if(d>30)changed++
      }
      camera.position.copy(start)
      draw('return',false)
      return {samples,changed,shots}
    })
    for(const [key,bytes] of Object.entries(result.shots))
      await writeFile(file+'-'+key+'.png',Buffer.from(bytes,'base64'))
    const {samples,changed}=result
    console.log(spot,samples[0].size,'spray',samples[0].spray,'power',samples.map(r=>+r.power.toFixed(3)),'pixels with channel delta >30',changed)
    for(const v of samples){
      assert.equal(v.passes,0)
      if(shot==='fountain'||shot==='poolside')assert.equal(v.spray,2246)
    }
    for(const v of samples.slice(0,3)){
      if(quality==='low')assert.equal(v.power,0)
      else assert.ok(v.power>.77,spot+' failed to retain reflection')
    }
    assert.ok(samples.slice(3).every(v=>v.power===0))
    if(quality!=='low')assert.ok(changed>100,spot+' expected visible reflection')
    else assert.equal(changed,0,spot+' low mode must stay unchanged')
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
