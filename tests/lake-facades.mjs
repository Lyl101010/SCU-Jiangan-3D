/** Compare lake-facing buildings under measured or explicitly hypothetical
 * sun directions. The IMAGES omit everything else, including neighbouring
 * shadows. Keep the building geometry, optics and production tone mapping.
 * Add --quay to include the lake wall, rail, planters and close foliage.
 * Add --moving to check the software gesture mesh and screen filter.
 * Add --retained with --moving to prime the shadow map at rest first.
 * The same window profiles as the full scene are loaded by default.
 * Use --no-profiles only to compare with historical isolated captures.
 * --pixel-sweep retains 13 diagonal offsets for the dawn window check.
 * Optional frame size follows tier, e.g. medium 1024x682. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'
const [tag='lake-wall',shots='lakeSummer',lights='default',tier='medium',size='1000x667']=process.argv.slice(2).filter(x=>!x.startsWith('--'))
const moving=process.argv.includes('--moving')
const quay=process.argv.includes('--quay')
const retained=process.argv.includes('--retained')
if(retained)assert(moving,'--retained requires --moving')
const sweep=process.argv.includes('--pixel-sweep')
if(sweep)assert(shots==='hallGlass@dawn'&&lights==='default'&&size==='1000x667'&&moving,'Use the moving 1000 x 667 dawn lens')
const verifyQuay=process.argv.includes('--verify-quay')
if(verifyQuay)assert(quay&&!moving,'--verify-quay requires --quay at rest')
const profiles=!process.argv.includes('--no-profiles')
assert(!process.env.CAMPUS_URL&&['medium','high','low'].includes(tier))
const [width,height]=size.split('x').map(Number)
assert(/^\d+x\d+$/.test(size)&&width>0&&height>0&&width<=4096&&height<=4096)
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadMap,loadData} from './src/core/assets'
    import {shiftLens} from './src/core/lens'
    import {lakeLens} from './tests/lakeLens'
    import {library} from './src/model/library'
    import {qiming} from './src/model/teaching'
    import {Batch} from './src/model/batch'
    import {shoreline,shoreSlopes} from './src/model/shore'
    import {QuaySprays} from './src/world/quayLeaves'
    import {quayLamps,quayRails} from './src/model/quay'
    import {conditions,Materials} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {Atmosphere} from './src/world/atmosphere'
    import {HallView} from './src/world/hallView'
    import {LibraryView} from './src/world/libraryView'
    import {meadowShade} from './src/world/meadowLight'
    import {officeMaps} from './src/world/mingyuanLight'
    import {lakeTrees} from './src/world/libraryLandscape'
    import {arenaTrees} from './src/world/arenaLight'
    import {foyerView} from './src/world/foyerView'
    window.prepareLakeFaces=async({tier,width,height,moving,quay,retained})=>{
      const [data,ground,atlas,plants,special]=await Promise.all([
        loadData('layout.json'),loadMap('ground.webp'),loadMap('trees.webp',true),
        loadData('canopy.json'),loadMap('lake-trees.webp',true)])
      shoreSlopes(data)
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
      renderer.outputColorSpace=T.SRGBColorSpace
      renderer.toneMapping=T.ACESFilmicToneMapping
      renderer.setSize(width,height)
      const scene=new T.Scene(),shootGroup=new T.Group()
      const env=conditions()
      const mat=new Materials(env,ground,()=>officeMaps(data,plants,atlas),atlas,
        ()=>arenaTrees(plants,atlas),(a,b)=>lakeTrees(plants,atlas,a,b),
        ()=>foyerView(data,plants),()=>meadowShade(data),
        new HallView(data,plants),new LibraryView(data,plants),quayLamps(data))
      if(quay)mat.rails.value=quayRails(data)
      mat.sampling(tier==='high'?4:1)
      special.anisotropy=2
      mat.setLakeAtlas(special)
      const air=new Atmosphere(scene,mat,renderer)
      const motion=moving?new Motion(mat,env.sun.value):null
      const target=moving?new MotionTarget():null
      renderer.info.autoReset=false
      air.sky.visible=false
      const radius=tier==='low'?105:tier==='high'?344:211
      const blocks=[['w599647565',library,56,1.71],['w604436540',qiming,100,1]].map(([id,model,size,f])=>{
        const block=data.buildings.find(b=>b.id===id)
        const variants=[false,true].map(detail=>{
          const batch=new Batch(mat)
          model(batch,block,detail)
          const mesh=batch.build(id)
          scene.add(mesh)
          return mesh
        })
        return {block,variants,limit:radius*f+size}
      })
      let shoots
      if(quay){
        const variants=[false,true].map(detail=>{
          const batch=new Batch(mat)
          shoreline(batch,data,detail,'quay')
          const mesh=batch.build('shore-quay')
          scene.add(mesh)
          return mesh
        })
        blocks.push({block:{center:[-196,274]},variants,limit:radius+107})
        if(!moving||retained){
          const texture=await loadMap('sprays.webp',true)
          texture.anisotropy=2
          scene.add(shootGroup)
          shoots=new QuaySprays(shootGroup,data,texture,mat)
        }
      }
      if(tier!=='low')await mat.detail(()=>{})
      const camera=new T.PerspectiveCamera(50,width/height,.13,4700)
      camera.layers.enable(moving?2:1)
      window.drawLakeFaces=async({key,light,profiles,pan=0,verifyQuay})=>{
        const [id,weather='sunny',season='summer']=key.split('@')
        const v=lakeLens(id)
        const focus=new T.Vector3(...v.aim)
        camera.position.fromArray(v.eye)
        const dist=focus.distanceTo(camera.position)
        const [x,y,z]=v.eye
        camera.fov=v.fov||48
        const zoom=T.MathUtils.smoothstep(31-camera.fov,0,19)*T.MathUtils.smoothstep(dist,70,240)
        camera.near=T.MathUtils.clamp(Math.min(y*(.039+1.72*zoom),dist*.037),.13,34)
        camera.far=Math.max(4700,dist+3300)
        camera.lookAt(focus)
        camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
        shiftLens(camera,v.shift)
        if(pan!==0)camera.setViewOffset(width,height,pan,pan,width,height)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        const select=fast=>blocks.map(({block,variants,limit})=>{
          const [a,b]=block.center
          const near=!fast&&Math.hypot(x-a,y*.8,z-b)<limit
          variants[0].visible=!near
          variants[1].visible=near
          return +near
        })
        shoots?.update(camera.position,y<=(tier==='low'?33:tier==='high'?70:49))
        env.autumn.value=+(season==='autumn')
        air.set(weather)
        env.clock.value=.36
        scene.background=null
        air.rain.visible=false
        if(light){
          const [longitude,altitude,energy]=light
          const a=longitude*Math.PI/180,b=altitude*Math.PI/180
          env.sun.value.set(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))
          air.sun.intensity=energy
        }
        if(retained){
          select(false)
          camera.layers.disable(2)
          camera.layers.enable(1)
          air.tick(camera,focus,dist,tier,false)
          renderer.render(scene,camera)
          if(tier!=='low'&&weather!=='rain'&&dist<960&&!air.sun.shadow.map)
            throw Error('Missing first shadow map')
          camera.layers.disable(1)
          camera.layers.enable(2)
          shoots?.update(camera.position,false)
        }
        const details=select(moving)
        air.tick(camera,focus,dist,tier,moving)
        if(profiles){
          const frustum=new T.Frustum().setFromProjectionMatrix(
            camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse))
          mat.hall.detail(camera,frustum,()=>{})
          mat.libraryView.detail(camera,frustum,()=>{},weather==='golden')
          const end=performance.now()+15000
          while(mat.hall.pending||mat.libraryView.pending){
            if(performance.now()>end)throw Error('window profile timeout')
            await new Promise(done=>setTimeout(done,8))
          }
        }
        const refresh=renderer.shadowMap.needsUpdate
        const active=[mat.hall,mat.libraryView].map(v=>!!v.texture.value)
        renderer.info.reset()
        if(moving){
          for(const block of blocks)motion.set(block.variants[0],true)
          try{target.draw(renderer,scene,camera)}
          finally{for(const block of blocks)motion.set(block.variants[0],false)}
        }else renderer.render(scene,camera)
        if(renderer.getContext().getError()!==renderer.getContext().NO_ERROR)throw Error('Failed to draw '+key)
        const {calls,triangles}=renderer.info.render
        const png=renderer.domElement.toDataURL().split(',')[1]
        let extra=0
        if(verifyQuay){
          // Only the near sprays are clipped. Compare the actual image
          // with all eight stretches at this same frozen time and lens.
          const mesh=shootGroup.children[0]
          if(!mesh||!mesh.visible)throw Error('Choose a view beside the quay: '+key)
          const g=mesh.geometry,{start,count}=g.drawRange
          g.setDrawRange(0,g.index.count)
          // The first pass consumes this flag. Include the same shadow work.
          renderer.shadowMap.needsUpdate=refresh
          renderer.info.reset()
          try{
            renderer.render(scene,camera)
            if(renderer.domElement.toDataURL().split(',')[1]!==png)throw Error('Clipped visible leaves in '+key)
            if(renderer.info.render.calls!==calls)throw Error('Draw count changed in '+key)
            extra=renderer.info.render.triangles-triangles
            if(extra!==(g.index.count-count)/3)throw Error('Unexpected draw range in '+key)
          }finally{g.setDrawRange(start,count)}
        }
        return {active,png,calls,triangles,details,extra}
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width,height,root:'public'})
try{
  await page.route(entry+'faces.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'faces.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(t=>window.prepareLakeFaces(t),{tier,width,height,moving,quay,retained})
  const offsets=sweep?Array.from({length:13},(_,i)=>i):[0]
  for(const key of shots.split(','))for(const label of lights.split(','))for(const shift of offsets){
    const light=label==='default'?null:label.split(':').map(Number)
    if(light)assert.equal(light.filter(Number.isFinite).length,3)
    const {png,calls,triangles,details,active,extra}=await page.evaluate(p=>window.drawLakeFaces(p),{key,light,profiles,pan:shift/4,verifyQuay})
    const name=[tag,key,label.replaceAll(':','_')].join('-')+(sweep?'-'+shift:'')
    await writeFile('artifacts/'+name+'.png',Buffer.from(png,'base64'))
    assert(calls>0&&triangles>0)
    if(moving)assert.deepEqual(details,quay?[0,0,0]:[0,0])
    if(profiles&&/^(hall|hallBank|hallGlass|bridgeRail)(@|$)/.test(key))
      assert.equal(active[0],true,key+' lost the auditorium reflection')
    if(verifyQuay)console.log(key,'same image, skipped',extra,'triangles')
    console.log(name,calls,triangles,details,'hall/library profiles',active)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
