/** Check the depth buffer of an actual opening draw, including the
 * menu's portrait lenses. Diagnostics only. Use a VITE_PROFILE=1 build
 * with the chosen views in stagedPhoto. Never run on the public site. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {entry,open,viewTimeout} from './browser.mjs'
const [tag='first-water',device='desktop',shots='artPassage,artGallery,lakeSummer,bridgePhoto',root='dist']=process.argv.slice(2)
assert.ok(!process.env.CAMPUS_URL)
assert.ok(['desktop','mobile'].includes(device))
const mobile=device==='mobile'
const {page,browser,errors}=await open({root,mobile,width:mobile?390:1280,height:mobile?844:800})
page.setDefaultTimeout(viewTimeout(200000))
const report={}
try{
  await page.addInitScript(()=>{
    // The profile build exposes the scene just before the first frame.
    // Observe the real renderer and camera. The diagnostic reads the
    // motion buffer before its depth is lost, not the filtered screen.
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      const {water,scene,renderer:r,camera}=w
      const info=window.previewWater={ready:false}
      const update=water.update.bind(water)
      water.update=(...args)=>{
        const {render}=r.info
        const calls=render.calls,triangles=render.triangles
        update(...args)
        info.arrival=args[7]&&args[8]
        info.mirror=[render.calls-calls,render.triangles-triangles]
        info.amount=water.reflectAmt.value
      }
      const draw=w.render.bind(w)
      w.render=(...args)=>info.width?false:draw(...args)
      const render=r.render.bind(r)
      r.render=(object,eye)=>{
        const result=render(object,eye)
        if(object!==scene||eye!==camera||info.width||!info.arrival)return result
        const target=r.getRenderTarget()
        if(target!==w.target.buffer||target.samples!==0)throw Error('Expected single-sample arrival buffer')
        const gl=r.getContext(),q=gl.createQuery(),{width,height}=target
        const read=()=>{
          const raw=new Uint8Array(width*height*4)
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw)
          if(gl.getError()!==gl.NO_ERROR||!raw.some((v,i)=>v>0&&i%4!==3))throw Error('Empty colour')
          return raw
        }
        const diff=(a,b)=>{
          let n=0,peak=0
          for(let i=0;i<a.length;i++)if(a[i]!==b[i]){n++;peak=Math.max(peak,Math.abs(a[i]-b[i]))}
          return [n,peak]
        }
        const isolated=new scene.constructor(),surface=water.mesh.clone()
        isolated.fog=scene.fog
        isolated.add(surface)
        const clear=r.autoClear,write=surface.material.depthWrite
        const amount=water.reflectAmt.value
        Object.assign(info,{width,height,eye:camera.position.toArray()})
        try{
          // Replay only water against final depth. A surviving pixel
          // under a transparent surface also keeps the mirror eligible.
          r.autoClear=surface.material.depthWrite=false
          gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
          render(isolated,camera)
          gl.endQuery(gl.ANY_SAMPLES_PASSED)
          const reference=read()
          water.reflectAmt.value=0
          render(isolated,camera)
          info.off=diff(reference,read())
          water.reflectAmt.value=amount
          render(isolated,camera)
          info.again=diff(reference,read())
        }finally{
          r.autoClear=clear
          surface.material.depthWrite=write
          water.reflectAmt.value=amount
        }
        let left=180
        const answer=()=>{
          if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
            if(--left<0)throw Error('No opening depth query')
            return requestAnimationFrame(answer)
          }
          info.pass=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
          gl.deleteQuery(q)
          if(gl.getError()!==gl.NO_ERROR)throw Error('Opening depth query')
          info.ready=true
        }
        requestAnimationFrame(answer)
        return result
      }
    }})
  })
  for(const view of shots.split(',')){
    await page.goto(entry+'?'+new URLSearchParams({scene:view,quality:'medium'}),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.previewWater?.ready||window.__metrics?.().frames>0&&!window.__metrics().fast)
    const row=await page.evaluate(()=>window.previewWater)
    console.log(view,JSON.stringify(row))
    report[view]=row
    await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
    assert.deepEqual(errors,[])
    assert.ok(row.ready&&row.arrival==='photo',view+' did not draw a staged photo')
    if(view==='artPassage'||view==='artGallery'){
      assert.equal(row.pass,false,view+' visible water')
      assert.deepEqual(row.mirror,[0,0])
      assert.equal(row.amount,0)
    }
    assert.deepEqual(row.again,[0,0])
    if(!row.pass)assert.deepEqual(row.off,[0,0])
    if(view==='bridgePhoto'||view==='lakeSummer')assert.ok(row.pass&&row.amount&&row.off[0]>0,view)
  }
}finally{await browser.close()}
