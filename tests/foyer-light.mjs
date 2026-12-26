/** Render real entrance meshes in the software movement path. Change
 * only the light computed from the ground map, never the door glazing. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const [tag='foyer']=process.argv.slice(2)
const script=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Motion,MotionTarget} from './src/world/motion'
    import {loadData,loadMap} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Atmosphere} from './src/world/atmosphere'
    import {Batch,release} from './src/model/batch'
    import {residence} from './src/model/residence'
    import {colleges} from './src/model/colleges'
    import {eastResidence} from './src/model/eastResidences'
    import {eightId} from './src/model/eastTowerPlan'
    import {oldEast,newEast} from './src/model/residencePlan'
    import {lawSpec} from './src/model/lawPlan'
    import {lobbyPane,entrances} from './src/model/foyerPlan'
    import {foyerView} from './src/world/foyerView'

    window.testLighting=async()=>{
      const width=432,height=304
      const [data,plants,ground,trees]=await Promise.all([loadData('layout.json'),
        loadData('canopy.json'),loadMap('ground.webp'),loadMap('trees.webp',true)])
      const env=conditions(),renderer=new T.WebGLRenderer({alpha:true})
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const m=new Materials(env,ground,trees,trees,null,null,()=>foyerView(data,plants))
      const motion=new Motion(m,env.sun.value)
      const scene=new T.Scene()
      const air=new Atmosphere(scene,m,renderer)
      air.sky.visible=false
      const camera=new T.PerspectiveCamera(49,width/height,.13,500)
      camera.layers.enable(1)
      const gl=renderer.getContext()
      const read=()=>{
        renderer.render(scene,camera)
        const rgba=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL read failed')
        return rgba
      }
      function difference(a,b){
        let changed=0,brighter=0,darker=0,absolute=0,max=0
        for(let i=0;i<a.length;i+=4){
          if(a[i+3]!==b[i+3])throw Error('Silhouette changed')
          const du=a[i]-b[i],dv=a[i+1]-b[i+1],dw=a[i+2]-b[i+2]
          const d=Math.max(Math.abs(du),Math.abs(dv),Math.abs(dw))
          if(d>0)changed++
          if(du+dv+dw>0)brighter++
          if(du+dv+dw<0)darker++
          absolute+=d
          max=Math.max(max,d)
        }
        return {changed,brighter,darker,absolute,max}
      }
      const trials=[]
      for(const [id,group] of [[eightId,eightId],['w923118807','homes-east'],['w599579627','homes-west'],['w604433535','w604433535']]){
        const building=data.buildings.find(b=>b.id===id)
        const {f,x,width:w,depth:z,sill,height:h}=lobbyPane(building)
        const batch=new Batch(m)
        const law=id===lawSpec.id
        if(law)colleges(batch,building,false)
        else if(id===eightId)eastResidence(batch,building,false)
        else residence(batch,building,false)
        const root=batch.build(group)
        scene.add(root)
        const frames=[]
        root.traverse(t=>{if(t.material?.userData.physicalArea==='foyer-frame')frames.push(t)})
        if(!frames.length)throw Error('No entrance '+group)
        camera.position.fromArray(f.p(x-w*.24,1.69,z+w*1.19))
        const focus=new T.Vector3(...f.p(x,sill+h*.58,z))
        camera.lookAt(focus)
        camera.updateMatrixWorld()
        motion.set(root,true)
        const trim=[...new Set(frames.map(o=>o.material))]
        const programs=()=>trim.map(mat=>mat.fragmentShader)
        const use=src=>trim.forEach((mat,i)=>{mat.fragmentShader=src[i];mat.needsUpdate=true})
        for(const sky of ['sunny','dusk','night','afternoon']){
          air.set(sky)
          scene.background=null
          air.tick(camera,focus,camera.position.distanceTo(focus),'medium',true)
          motion.lighting()
          const regular=read()
          const image=sky==='night'?renderer.domElement.toDataURL().split(',')[1]:null
          const night=env.night.value
          // Request the other program, then restore only the uniform.
          // At zero intensity the two programs must draw identical pixels.
          env.night.value=night?0:1
          motion.lighting()
          const other=programs()
          env.night.value=night
          motion.lighting()
          // Only change the jambs, walls and stair treads. Leave the
          // lamp bulbs and any other materials on their correct program.
          const current=programs()
          use(other)
          const control=read()
          const reference=sky==='night'?renderer.domElement.toDataURL().split(',')[1]:null
          use(current)
          const restored=read()
          trials.push({group,sky,count:frames.length,image,reference,...difference(regular,control),
                       repeated:difference(restored,regular).changed})
        }
        motion.set(root,false)
        release(root)
      }
      // All ten panes keep their normal material during a gesture. The
      // offscreen render must still apply the display curve exactly once.
      // Render just the pane to measure the change away from its metal rim.
      const target=new MotionTarget(),glass=[]
      const screen=()=>{
        target.draw(renderer,scene,camera)
        const pixels=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Failed to read moving foyer')
        return pixels
      }
      camera.fov=36
      camera.updateProjectionMatrix()
      for(const id of entrances){
        const b=data.buildings.find(b=>b.id===id)
        const {f,x,depth,sill,height:h}=lobbyPane(b)
        const batch=new Batch(m)
        if(id===lawSpec.id)colleges(batch,b,false)
        else if(id===eightId)eastResidence(batch,b,false)
        else residence(batch,b,false)
        const root=batch.build(id===lawSpec.id||id===eightId?id:oldEast.includes(id)||id===newEast?'homes-east':'homes-west')
        const pane=root.getObjectByName('foyerGlass')
        if(!pane)throw Error('Missing entrance pane '+id)
        for(const o of root.children)o.visible=o===pane
        scene.add(root)
        const y=sill+Math.min(1.51,h*.5)
        camera.position.fromArray(f.p(x-.69,y,depth+4.5))
        const focus=new T.Vector3(...f.p(x,y,depth))
        camera.lookAt(focus)
        camera.updateMatrixWorld()
        for(const sky of ['overcast','sunny','rain','night']){
          air.set(sky)
          scene.background=null
          air.tick(camera,focus,4.55,'medium',true)
          const first=read()
          motion.set(root,true)
          const active=screen()
          motion.set(root,false)
          const restored=read()
          const differences=[]
          let sum=0
          for(let y=13;y<height-13;y+=2)for(let x=17;x<width-17;x+=2){
            const i=4*(y*width+x)
            if(first[i+3]<252)continue
            sum+=first[i+1]
            let error=0
            for(let k=0;k<3;k++){
              if(first[i+k]!==restored[i+k])throw Error('Pane not restored '+id)
              error=Math.max(error,Math.abs(first[i+k]-active[i+k]))
            }
            differences.push(error)
          }
          differences.sort((a,b)=>a-b)
          const n=differences.length
          glass.push({id,sky,n,mean:Math.round(sum/n),median:differences[n>>1],p95:differences[Math.floor(n*.95)]})
        }
        scene.remove(root)
        release(root)
      }
      renderer.dispose()
      return {trials,glass}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'door.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'door.html')
  await page.addScriptTag({content:script.outputFiles[0].text})
  const {trials:results,glass}=await page.evaluate(()=>window.testLighting())
  console.log('Glazing during motion',glass.length,'cases, smallest area',Math.min(...glass.map(g=>g.n)),
    'worst median / p95',Math.max(...glass.map(g=>g.median)),Math.max(...glass.map(g=>g.p95)))
  assert.equal(glass.length,44)
  for(const g of glass)assert.ok(g.n>11500&&g.mean>8&&g.median<=1&&g.p95<=3,JSON.stringify(g))
  assert.deepEqual(errors,[])
  for(const {group,sky,count,changed,brighter,darker,absolute,max,repeated,image,reference} of results){
    console.log(group,sky,count,changed,brighter,darker,absolute,max,repeated)
    if(image)for(const [name,data] of [['night',image],['control',reference]])
      await writeFile('artifacts/'+tag+'-'+group+'-'+name+'.png',Buffer.from(data,'base64'))
    assert.equal(repeated,0)
    if(sky==='sunny'||sky==='afternoon')assert.equal(changed,0)
    else assert.ok(brighter>50&&max>6&&darker===0)
  }
}finally{await browser.close()}
