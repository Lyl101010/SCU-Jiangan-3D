/** Offline VITE_PROFILE=1 only. Compare the same pose and camera through
 * the ordinary full scene, the cached background, and a deliberately
 * depth-free control. No public site hooks. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL)
const [tag='depth',device='desktop',shot='bridgeWalk',list='original,across']=process.argv.slice(2)
const mobile=device==='mobile'
const avenue=shot==='wingAutumn'
const {page,browser,errors}=await open(mobile?{width:390,height:844,mobile}:avenue?{width:1024,height:731}:{width:960,height:640})
page.setDefaultTimeout(viewTimeout(avenue?280000:90000))
try{
  await page.goto(entry+'?quality=medium&shot='+shot+(avenue?'&season=autumn':''),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>{
    const m=window.__metrics?.()
    return m&&m.peopleActive&&!m.drawing&&!m.fast&&!m.loading
  })
  await page.evaluate(()=>{
    document.body.dataset.ready='probe'
    if(!window.profileScene?.software)throw Error('software diagnostic build only')
  })
  for(const sample of list.split(',')){
    const {images,stats}=await page.evaluate(async sample=>{
      const w=window.profileScene
      const {visitors,camera,canvas,renderer:r,scene}=w
      const {width,height}=canvas,mobile=width<600
      const gl=r.getContext(),shots={}
      const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const read=id=>{
        const pixels=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        shots[id]=canvas.toDataURL().split(',')[1]
        return pixels
      }
      if(sample==='across'){
        // Stand on the other deck. Both inner rails must hide passing feet.
        camera.position.set(-131.45,1.68,182.41)
        camera.lookAt(-128.79,1.07,196.17)
        camera.fov=mobile?37:21
      }
      if(sample==='post'){
        camera.position.set(-126.51,1.31,201.83)
        camera.lookAt(-128.76,.92,196.15)
        camera.fov=mobile?47:29
      }
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      // Hold wind, sky and walk cycles constant across full/composite pairs.
      w.env.clock.value=.36
      visitors.tick(camera,.18,'medium',false)
      visitors.drawShade(r,camera)
      const ref=new w.refinement.constructor(r)
      async function draw(group){
        ref.begin(scene,camera,width,height,group)
        while(!ref.step(scene,camera,()=>{}))await wait()
      }
      await draw()
      const whole=read('whole')
      await draw(visitors.root)
      const cached=read('cached')
      ref.present(scene,camera)
      const again=read('again')
      // Compare the exact same backdrop with only the guard depth removed.
      // The unoccluded control farther below removes all depth as before.
      let withoutGuards=null
      const guards=[]
      if(sample==='avenue'){
        scene.traverseVisible(m=>{
          if(m.layers.isEnabled(4))guards.push(m)
        })
        if(!guards.length||guards.some(m=>m.layers.mask!==16||m.material.colorWrite||
            !m.material.depthWrite||m.castShadow||m.renderOrder>=0))
          throw Error('Expected isolated depth-only railings')
        for(const guard of guards){
          const rail=guard.parent.children.find(m=>m.name==='metal-instances')
          if(guard.count!==96||!rail||guard.geometry!==rail.geometry)
            throw Error('Guard geometry did not match detailed bridge')
          const key=(m,i)=>m.instanceMatrix.array.subarray(16*i,16*i+16).join(',')
          const metal=new Set(Array.from({length:rail.count},(_,i)=>key(rail,i)))
          for(let i=0;i<guard.count;i++)if(!metal.delete(key(guard,i)))
            throw Error('Missing, moved or repeated depth rail')
        }
        try{
          for(const guard of guards)guard.visible=false
          ref.present(scene,camera)
          withoutGuards=read('before')
        }finally{
          for(const guard of guards)guard.visible=true
        }
      }
      // During a periodic refresh, exercise presentation before every pass.
      // Verify that neither the full-screen copy nor a half-finished buffer
      // changes the visible result for this frozen camera and pose.
      const renewing=[]
      ref.begin(scene,camera,width,height,visitors.root,true)
      while(!ref.step(scene,camera,()=>{},()=>{
        ref.present(scene,camera)
        renewing.push(read('intermediate'))
      }))await wait()
      const complete=read('renewed')
      ref.screen.material=ref.plain
      ref.present(scene,camera)
      const flat=read('flat')
      r.render(ref.output,ref.view)
      const bg=read('empty')
      ref.release()
      let renewed=0,intermediate=0,repeat=0,visible=0,miss=0,control=0,covered=0,disagree=0,squared=0
      // Only the C bridge in the fixed 1024 by 731 telephoto view.
      // Exclude trees, the B bridge and the walkers down at ground level.
      const crossing={visible:0,hidden:0,miss:0,before:0,unrelated:0,oldEdges:0,edges:0}
      const d=(a,b,i)=>Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
      for(let i=0;i<whole.length;i+=4){
        const delta=d(cached,whole,i)
        if(sample==='avenue'){
          const x=i/4%width,y=height-1-Math.floor(i/(4*width))
          if(!d(whole,bg,i)&&!d(flat,bg,i)&&d(cached,withoutGuards,i))crossing.unrelated++
          if(x>339&&x<415&&y>235&&y<341){
            if(delta>32)crossing.edges++
            if(d(whole,withoutGuards,i)>32)crossing.oldEdges++
            if(d(whole,bg,i)>16)crossing.visible++
            if(d(flat,bg,i)>32&&d(whole,bg,i)<6){
              crossing.hidden++
              if(d(withoutGuards,bg,i)>32)crossing.before++
              if(d(cached,bg,i)>32)crossing.miss++
            }
          }
        }
        if(d(cached,again,i))repeat++
        if(d(cached,complete,i))renewed++
        if(renewing.some(a=>d(cached,a,i)))intermediate++
        if(d(whole,bg,i)>16)visible++
        if(delta>32)miss++
        if(d(whole,flat,i)>32)control++
        if(d(flat,bg,i)>32&&d(whole,bg,i)<6){
          covered++
          if(d(cached,bg,i)>32)disagree++
        }
        squared+=delta*delta
      }
      delete shots.again
      delete shots.renewed
      return {images:shots,stats:{sample,crossing,width,height,visible,repeat,miss,control,covered,disagree,
        intermediate,renewed,stages:renewing.length,
        rms:Math.sqrt(squared/(width*height)),error:gl.getError()}}
    },sample)
    console.log(JSON.stringify(stats))
    for(const [k,bytes] of Object.entries(images))
      await writeFile('artifacts/'+tag+'-'+sample+'-'+k+'.png',Buffer.from(bytes,'base64'))
    assert.equal(stats.error,0)
    assert.equal(stats.repeat,0)
    assert.equal(stats.intermediate,0)
    assert.equal(stats.renewed,0)
    assert.ok(stats.stages>=4)
    assert.ok(stats.visible>100)
    if(sample==='avenue'){
      assert.ok(avenue&&!mobile)
      assert.deepEqual([stats.width,stats.height],[1024,731])
      assert.ok(stats.crossing.visible>90&&stats.crossing.hidden>20,'no clear silhouette behind rails')
      assert.ok(stats.crossing.miss<=2,'a shoe or sleeve leaked through a bridge guard')
      assert.ok(stats.crossing.miss<stats.crossing.before,'no improvement in rail occlusion')
      assert.ok(stats.crossing.edges<stats.crossing.oldEdges,'no improvement in edge colour')
      assert.equal(stats.crossing.unrelated,0,'railing pass changed areas away from actors')
    }
    if(sample==='across'||sample==='post'){
      assert.ok(stats.covered>400,'control did not place enough people behind rails')
      assert.ok(stats.disagree<stats.covered*.01,'rail failed to cover an actor')
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
