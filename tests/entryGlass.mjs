/** Render the two entrances and one bridge with their production materials.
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
    import {HallView} from './src/world/hallView'
    import {views} from './src/core/views'
    import {Batch,release} from './src/model/batch'
    import {wall} from './src/model/wingFrame'
    import {hallEntry} from './src/model/hallEntry'
    import {hallRoom} from './src/model/hallRoom'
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
      const read=camera=>{
        renderer.render(scene,camera)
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
      renderer.dispose()
      return results
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'entry.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'entry.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const rows=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  for(const {id,night,through,glass,hall,repeated,png} of rows){
    await writeFile('artifacts/'+tag+'-'+id+'-'+night+'.png',Buffer.from(png,'base64'))
    console.log(id,night?'night':'day','glass',glass,id.endsWith('2')?'rails':'hall',hall,'repeat',repeated,'through',through)
    if(id.endsWith('2'))assert.ok(through>130)
    assert.equal(repeated,0)
    assert.ok(glass>500&&hall>500)
  }
}finally{await browser.close()}
