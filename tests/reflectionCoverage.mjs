/** Compare one full stationary scene with the same scene and its lake
 * reflection suppressed. Use a software VITE_PROFILE build locally. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
const [tag='mirror-test',root='dist',shots='westSeats,westWalk,westLamps@night,westLane@overcast,gate,bridgePhoto',size='896x672',mode='measure']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
assert(!process.env.CAMPUS_URL&&['measure','test'].includes(mode))
const {page,browser,errors}=await open({root,width,height,mobile:width<600})
page.setDefaultTimeout(260000)
const report={}
try{
  for(const shot of shots.split(',')){
    const [name,weather='sunny']=shot.split('@')
    await page.goto(entry+'?'+new URLSearchParams({shot:name,weather,quality:'medium'}),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.body.dataset.ready==='campus'&&!!window.profileScene&&!!window.profileNav)
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames>0&&!m.fast&&!m.flight&&!m.loading&&!m.drawing&&m.scale===1
    })
    const row=await page.evaluate(async ({name,mode})=>{
      document.body.dataset.ready='probe'
      const w=window.profileScene,{renderer:r,camera,scene,water,mirrors,quality,cameraFrustum}=w
      if(!w.software||!mirrors||window.profileNav.preset!==name)throw Error('Camera or renderer')
      const gl=r.getContext(),{width,height}=r.domElement
      water.advanceCrests=()=>{}
      const expected=water.reflectAmt.value
      const current=water.inReach.bind(water)
      const old=(cam,quality,f,limit=880)=>quality!=='low'&&cam.position.y<=560&&cam.position.y> -2.1&&
        water.boundaries.some(b=>f.intersectsBox(b)&&b.distanceToPoint(cam.position)<limit)
      let stamp=performance.now()*.001+30
      const measure=use=>{
        water.inReach=use?current:old
        water.discard()
        r.info.reset()
        const now=performance.now()
        water.update(r,scene,camera,stamp+=2,quality,true,cameraFrustum,false,false,mirrors)
        const active=water.reflectAmt.value>0
        if(active){
          r.setRenderTarget(water.rt)
          const hdr=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)!==gl.UNSIGNED_BYTE
          gl.readPixels(0,0,1,1,gl.RGBA,hdr?gl.FLOAT:gl.UNSIGNED_BYTE,hdr?new Float32Array(4):new Uint8Array(4))
          r.setRenderTarget(null)
        }
        const elapsed=Math.round(performance.now()-now)
        if(gl.getError()!==0||mirrors.enabled.value)throw Error('Failed to finish mirror')
        return [active,r.info.render.calls,r.info.render.triangles,elapsed]
      }
      const read=()=>{
        const raw=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw)
        if(gl.getError()!==0||!raw.some((v,i)=>v>0&&i%4!==3))throw Error('No colour')
        return raw
      }
      const diff=(a,b)=>{
        let n=0,peak=0,sum=0
        for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
          const delta=Math.abs(a[i]-b[i]);n++;sum+=delta;peak=Math.max(peak,delta)
        }
        return [n,peak,sum]
      }
      const oldCost=measure(false)
      const next=mode==='test'?measure(true):null
      // Generate one reflection texture, one colour buffer and one final
      // depth buffer. Keep other materials out of the three comparisons.
      const repeat=measure(false),amount=water.reflectAmt.value
      r.setRenderTarget(null)
      r.info.reset()
      r.render(scene,camera)
      const cost=[r.info.render.calls,r.info.render.triangles]
      // Replay just the water with the original depth test. This also
      // lets the query detect one surviving sample under a transparent
      // surface. The rest of the campus cannot drift between readbacks.
      const q=gl.createQuery()
      const isolated=new scene.constructor(),surface=water.mesh.clone()
      isolated.fog=scene.fog
      isolated.add(surface)
      const display=()=>{r.render(isolated,camera);return read()}
      surface.material.depthWrite=r.autoClear=false
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
      r.render(isolated,camera)
      gl.endQuery(gl.ANY_SAMPLES_PASSED)
      const reference=read()
      water.reflectAmt.value=0
      const off=display()
      water.reflectAmt.value=amount
      const again=display()
      surface.material.depthWrite=r.autoClear=true
      for(let i=0;i<180&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);i++)await new Promise(r=>requestAnimationFrame(r))
      if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('No depth query')
      const pass=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
      gl.deleteQuery(q)
      if(gl.getError())throw Error('WebGL query')
      return {width,height,expected,pass,cost,oldCost,next,off:diff(reference,off),repeat,drift:diff(reference,again)}
    },{name,mode})
    console.log(shot,JSON.stringify(row))
    report[shot]=row
    await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
    assert.deepEqual(errors,[])
  }
  for(const [shot,row] of Object.entries(report)){
    assert.equal(row.drift[0],0,'reference changed '+shot)
    if(mode==='test'){
      if(!row.next[0])assert.equal(row.off[0],0,'visible change '+shot)
      if(row.next[0])assert.deepEqual(row.next.slice(0,3),row.oldCost.slice(0,3),'mirror changed '+shot)
      assert.equal(row.next[0],row.expected>0,'unexpected production result')
      if(row.oldCost[0]&&!row.next[0])assert.equal(row.pass,false,'water reached screen '+shot)
      if(shot==='bridgePhoto'||shot==='gate')assert(row.next[0]&&row.pass&&row.off[0]>0,shot)
      if(width===896&&height===672&&['westWalk','westLamps@night','westSeats'].includes(shot)){
        assert(row.oldCost[0]&&!row.next[0],shot)
        assert.deepEqual(row.next.slice(1,3),[0,0])
      }
    }
  }
}finally{await browser.close()}
