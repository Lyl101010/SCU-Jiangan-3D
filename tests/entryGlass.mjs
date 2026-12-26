/** Render the classroom facade, entrances and bridge using their production materials.
 * A shader that fails during compilation must fail even a fast CPU run. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline comparison only')
const tag=process.argv[2]||'entry'
const code=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {HallView} from './src/world/hallView'
    import {views} from './src/core/views'
    import {Batch,release} from './src/model/batch'
    import {wall} from './src/model/wingFrame'
    import {hallEntry} from './src/model/hallEntry'
    import {hallFrame} from './src/model/auditoriumPlan'
    import {qimingReturn} from './src/model/qimingReturn'
    import {hallRoom} from './src/model/hallRoom'
    import {drawArrival,arrival} from './src/model/wingArrival'
    import {linkPlan,wingBridge} from './src/model/wingBridge'
    import {entryCurtain,entryPaving} from './src/model/wingEntry'
    window.measure=async()=>{
      const [campus,trees,ground,plants]=await Promise.all([
        loadData('layout.json'),loadMap('trees.webp',true),loadMap('ground.webp'),loadData('canopy.json')])
      const env=conditions(),hall=new HallView(campus,plants)
      const materials=new Materials(env,ground,trees,trees,null,null,null,null,hall)
      const scene=new T.Scene()
      const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
      const width=492,height=326
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      scene.background=new T.Color(0x93b7cf)
      const hemi=new T.HemisphereLight(0xecf5ff,0xffe1c7,1.75)
      const direct=new T.DirectionalLight(0xffeaca,2.15)
      direct.position.copy(env.sun.value)
      scene.add(hemi,direct)
      const gl=renderer.getContext(),results=[]
      const read=(camera,target)=>{
        if(target)target.draw(renderer,scene,camera)
        else renderer.render(scene,camera)
        const rgb=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Entry material failed to draw')
        return rgb
      }
      const changes=(a,b)=>{
        let delta=0
        for(let i=0;i<a.length;i+=4)
          if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>6)delta++
        return delta
      }
      for(const id of ['w604436543','w604436540','w604436542']){
        const B=id.endsWith('3'),batch=new Batch(materials)
        let bridge,rails
        if(id.endsWith('2')){
          const b=campus.buildings.find(b=>b.id===id)
          const cross=linkPlan(b.plan[0],'C'),s=cross.span
          bridge={eye:cross.p(-5.66,9.93,s-1.16),aim:cross.p(-1.73,9.93,s-.994),fov:41}
          const railBatch=new Batch(materials)
          const normal=batch.beam.bind(batch)
          batch.beam=(a,b,...rest)=>{
            if(a[1]>8.86&&a[1]<9.91&&Math.abs(b[1]-a[1])<.001)
              railBatch.beam(a,b,...rest)
            else normal(a,b,...rest)
          }
          wingBridge(batch,cross,true)
          rails=railBatch.build(id)
        }else if(B){
          const b=campus.buildings.find(b=>b.id===id)
          const r=b.plan[0],face=wall(batch,r[2],r[3])
          entryCurtain(face,b.height,true)
          entryPaving(face,r,true)
        }else{
          hallEntry(batch,true)
          hallRoom(batch,true)
        }
        const group=batch.build(id),shot=bridge??views[B?'wingEntry':'wingFoyer']
        if(rails)group.add(rails)
        scene.add(group)
        const camera=new T.PerspectiveCamera(shot.fov,width/height,.08,250)
        camera.position.fromArray(shot.eye)
        camera.lookAt(...shot.aim)
        camera.rotateZ(T.MathUtils.degToRad(shot.roll??0))
        const panes=group.children.filter(m=>m.material?.name===(bridge?'linkGlass':'atriumGlass'))
        const room=rails?[rails]:group.children.filter(m=>m.material.name==='hall')
        if(!room.length||panes.length!==1)throw Error('Entry meshes not found')
        for(const night of [0,1]){
          env.night.value=night
          hemi.intensity=night?.14:1.75
          direct.intensity=night?0:2.15
          const frame=read(camera)
          // Plain patch behind the middle door. A discontinuity at the
          // floor height used to put 103 alternating pixels in these columns.
          if(B&&!night){
            let steps=0
            for(let x=325;x<349;x++)for(let y=237;y<246;y++){
              const k=((height-1-y)*width+x)*4
              if(Math.abs(frame[k]-frame[k-width*4])>12)steps++
            }
            if(steps>15)throw Error('Noisy B floor '+steps)
          }
          const png=renderer.domElement.toDataURL().split(',')[1]
          for(const m of panes)m.visible=false
          const missingGlass=read(camera)
          for(const m of panes)m.visible=true
          for(const m of room)m.visible=false
          const missingRoom=read(camera)
          for(const m of room)m.visible=true
          const restored=read(camera)
          let through=0
          if(bridge){
            // Only count pixels within the near leaf of blue glass.
            // A fully opaque cover would hide every horizontal rail.
            for(let x=212;x<277;x++)for(let y=74;y<144;y++){
              const k=(y*width+x)*4
              if(Math.max(...[0,1,2].map(j=>Math.abs(frame[k+j]-missingRoom[k+j])))>6)through++
            }
          }
          results.push({id,night,through,glass:changes(frame,missingGlass),hall:changes(frame,missingRoom),
            repeated:changes(frame,restored),png})
        }
        release(group)
      }
      // Isolate one return. No actual trees or grass are in the scene,
      // so the seasonal difference must come through the glazing.
      env.night.value=0
      hemi.intensity=1.75
      direct.intensity=2.15
      const wallBatch=new Batch(materials)
      qimingReturn(wallBatch,true)
      const outer=wallBatch.build('w604436540')
      scene.add(outer)
      const rear=new T.PerspectiveCamera(77,width/height,.08,250)
      rear.position.fromArray(hallFrame.p(63.6,1.76,-30.57))
      rear.lookAt(...hallFrame.p(64.25,4.37,-24.1))
      // Qiming stone shares all the standard map toggles with the rear
      // cladding. The first material compiled must not choose the other's
      // panel shader. Use the same vertices, camera and lights both ways.
      const facing=outer.children.find(o=>o.name==='facingPanel')
      const stone=materials.use('stone','w604436540')
      function warm(first){
        stone.dispose()
        facing.material.dispose()
        outer.visible=false
        const sample=new T.Mesh(facing.geometry,first)
        scene.add(sample)
        read(rear)
        scene.remove(sample)
        outer.visible=true
        return read(rear)
      }
      const stoneFirst=warm(stone),panelFirst=warm(facing.material)
      const order=changes(stoneFirst,panelFirst)
      const summer=read(rear),plain=renderer.domElement.toDataURL().split(',')[1]
      env.autumn.value=1
      const gold=read(rear),autumn=renderer.domElement.toDataURL().split(',')[1]
      env.autumn.value=0
      const repeat=changes(read(rear),summer)
      // The first frame and camera gestures use a separate shader and framebuffer.
      const quick=new Motion(materials,env.sun.value),moving=new MotionTarget()
      quick.set(scene,true)
      const panes=outer.children.filter(n=>n.material?.defines?.TEACHING_GLASS)
      const bound=panes.length>0&&panes.every(n=>{
        const u=n.material.uniforms
        return u.rowRoots?.value.length===80&&u.rowImage?.value===trees&&u.hallView===hall.texture
      })
      const fastGreen=read(rear,moving)
      env.autumn.value=1
      const fastGold=read(rear,moving)
      env.autumn.value=0
      const fast={bound,area:changes(fastGreen,fastGold),repeat:changes(read(rear,moving),fastGreen)}
      quick.set(scene,false)
      for(const part of outer.children)
        if(['glass','lit','darkGlass'].includes(part.name))part.visible=false
      const opaque=read(rear)
      env.autumn.value=1
      const wallDifference=changes(opaque,read(rear))
      quick.set(scene,true)
      const fastWall=read(rear,moving)
      env.autumn.value=0
      fast.wallDifference=changes(fastWall,read(rear,moving))
      quick.set(scene,false)
      // Shift only the mathematical receivers' caster positions. Neither
      // the geometry, light nor texture changes. No glass in this test.
      const sunChecks=[]
      const roots=materials.teachingMaps.rowRoots.value
      const baseline=roots.slice()
      function shadows(id,camera){
        for(const fast of [false,true]){
          for(const clouds of [0,1]){
            env.clouds.value=clouds
            const pass=fast?moving:undefined
            quick.set(scene,fast)
            const original=read(camera,pass)
            let plain
            try{
              for(let i=1;i<roots.length;i+=4)roots[i]-=300
              plain=read(camera,pass)
            }finally{roots.set(baseline)}
            const restored=read(camera,pass)
            sunChecks.push({id,fast,clouds,area:changes(original,plain),repeat:changes(original,restored)})
            quick.set(scene,false)
          }
        }
        env.clouds.value=0
      }
      shadows('returns',rear)
      release(outer)
      const walk=new T.PerspectiveCamera(49,width/height,.08,250)
      walk.position.fromArray(hallFrame.p(63,10,-28))
      walk.up.set(1,0,0)
      walk.lookAt(...hallFrame.p(63,.056,-28))
      const stonework=new T.PlaneGeometry(32,32)
      stonework.rotateX(-Math.PI*.5)
      const colors=new Float32Array(stonework.attributes.position.count*3).fill(.55)
      stonework.setAttribute('color',new T.BufferAttribute(colors,3))
      for(const material of [materials.floor('paving',-2,'avenue'),materials.floor('knowledgePaving',-2)]){
        const pavement=new T.Mesh(stonework,material)
        pavement.position.fromArray(hallFrame.p(63,.056,-28))
        scene.add(pavement)
        shadows(material.name,walk)
        scene.remove(pavement)
      }
      stonework.dispose()
      // Check the short stairs from below. Removing all other materials
      // would expose shafts hidden by a door, hoop, or neighbouring post.
      const fixed=views.wingStepsC,eye=new T.PerspectiveCamera(fixed.fov,width/height,.08,250)
      eye.position.fromArray(fixed.eye)
      eye.lookAt(...fixed.aim)
      const c=campus.buildings.find(o=>o.id==='w604436542')
      const deck=linkPlan(c.plan[0],'C'),arrive=new Batch(materials)
      wingBridge(arrive,deck,true)
      drawArrival(arrive,arrival(deck,'C'),true)
      const approach=arrive.build(c.id)
      scene.add(approach)
      const span=approach.getObjectByName('linkFinish')
      const original=span.material
      const match=read(eye)
      // Label visible pier, sleeve, tile and soffit pixels only. The
      // other surfaces still contribute their usual depth.
      span.material=new T.ShaderMaterial({
        toneMapped:false,side:T.DoubleSide,
        vertexShader:'varying float role;void main(){role=uv.y==0.?(position.y<1.?3.:4.):uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying float role;void main(){gl_FragColor=vec4(1.,role*50./255.,0.,1.);}'
      })
      const mask=read(eye)
      span.material.dispose()
      span.material=original
      quick.set(scene,true)
      if(span.material.uniforms.linkNoise?.value!==materials.noise)throw Error('missing bridge finish')
      const drag=read(eye,moving)
      quick.set(scene,false)
      const bridge={repeat:changes(match,read(eye)),parts:[]}
      for(const [j,part] of ['pier','sleeve','tile','soffit'].entries()){
        const delta=[]
        let dark=0
        for(let i=0;i<match.length;i+=4){
          if(mask[i]<250||mask[i+2]>5||Math.abs(mask[i+1]-50*(j+1))>2)continue
          if(match[i+1]<18)dark++
          delta.push(Math.max(...[0,1,2].map(k=>Math.abs(match[i+k]-drag[i+k]))))
        }
        delta.sort((a,b)=>a-b)
        bridge.parts.push({part,n:delta.length,dark,median:delta[delta.length>>1],p95:delta[delta.length*.95|0]})
      }
      release(approach)
      renderer.dispose()
      return {results,colour:{bridge,plain,autumn,repeat,fast,order,wallDifference,sunChecks,area:changes(summer,gold)}}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'entry.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'entry.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {results:rows,colour}=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  for(const k of ['plain','autumn'])
    await writeFile('artifacts/'+tag+'-window-'+k+'.png',Buffer.from(colour[k],'base64'))
  console.log('Seasonal reflection',colour.area,'restored',colour.repeat,'walls',colour.wallDifference)
  console.log('Cladding changed by material order',colour.order)
  assert.equal(colour.order,0,'earlier stone draw replaced the rear cladding shader')
  assert.equal(colour.sunChecks.length,12)
  for(const {id,fast,clouds,area,repeat} of colour.sunChecks){
    console.log('projected',id,fast,clouds,area,'restored',repeat)
    assert.equal(repeat,0)
    if(clouds)assert.equal(area,0)
    else assert(area>350,id+' lost projected sunlight')
  }
  assert.equal(colour.bridge.repeat,0)
  for(const {part,n,dark,median,p95} of colour.bridge.parts){
    console.log('Bridge finish',part,n,'dark',dark,'pan median/p95',median,p95)
    assert(n>1500&&dark<.01*n&&median<14&&p95<36)
  }
  const {fast}=colour
  console.log('In motion',fast)
  assert.ok(fast.bound&&fast.area>1000&&fast.repeat===0&&fast.wallDifference===0)
  assert.ok(colour.area>1000&&colour.repeat===0&&colour.wallDifference===0)
  for(const {id,night,through,glass,hall,repeated,png} of rows){
    await writeFile('artifacts/'+tag+'-'+id+'-'+night+'.png',Buffer.from(png,'base64'))
    console.log(id,night?'night':'day','glass',glass,id.endsWith('2')?'rails':'hall',hall,'repeat',repeated,'through',through)
    if(id.endsWith('2'))assert.ok(through>130)
    assert.equal(repeated,0)
    assert.ok(glass>500&&hall>500)
  }
}finally{await browser.close()}
