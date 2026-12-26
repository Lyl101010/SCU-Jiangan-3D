/** Fixed-clock colour comparison of the lakeside trees and Qiming avenue.
 * Uses the production tree meshes, impostors, lens, atmospheric fog
 * and tone mapping, without buildings, ground or other occluders. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='stand',shots='lakeSummer,libraryNorth,libraryBroad,libraryGrove',group='grove',weather='sunny']=process.argv.slice(2)
assert(['dawn','afternoon','golden','sunny','overcast','rain','dusk','night'].includes(weather))
assert(!process.env.CAMPUS_URL&&['grove','others','banks','avenue','all'].includes(group))
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Planting,plantRoots} from './src/world/planting'
    import {avenueTree} from './src/model/qimingWalkPlan'
    import {Grove} from './src/world/grove'
    import {MotionTarget} from './src/world/motion'
    import {lakeWidth,broadWidth} from './src/world/libraryGrove'
    import {conditions,noiseTexture} from './src/world/materials'
    import {Atmosphere} from './src/world/atmosphere'
    import {lakeLens} from './tests/lakeLens'
    import {loadData,loadMap} from './src/core/assets'
    window.createStand=async(group)=>{
      const [layout,plants,atlas,top]=await Promise.all([
        loadData('layout.json'),loadData('canopy.json'),loadMap('trees.webp',true),loadMap('crowns.webp',true)])
      const special=([x,z])=>!!(lakeWidth(x,z)||broadWidth(x,z))
      if(plants.filter(special).length!==47)throw Error('Unexpected stand size')
      // Isolate the peninsula and the island on the near side of the
      // Qiming facade. Ignore unrelated trees behind its walls.
      const banks=([x,z])=>x>=-303&&x< -140&&z>=31&&z<=202
      const selected=plants.filter(p=>group==='avenue'?!!avenueTree(p[0],p[1]):
        group==='banks'?banks(p):group==='all'||special(p)===(group==='grove'))
      if(group==='avenue'&&selected.length!==20)throw Error('Unexpected number of ginkgos')
      if(group==='banks'&&selected.length!==60)throw Error('Unexpected number of trees along the lake')
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
      const width=group==='avenue'?1024:1000,height=group==='avenue'?731:667
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const env=conditions()
      const mat={env,noise:noiseTexture(),setLakeAtlas(){}}
      const air=new Atmosphere(new T.Scene(),mat,renderer)
      const scene=new T.Scene()
      scene.fog=air.fog
      const base=plantRoots(layout)
      const close=new Grove(mat,selected,base)
      const trees=new Planting(mat,atlas,top,close.region,undefined,base)
      scene.add(trees.forest(selected),close.root)
      const camera=new T.PerspectiveCamera(50,width/height,.1,5000)
      camera.layers.enable(1)
      const frustum=new T.Frustum()
      function setLens(id){
        const v=lakeLens(id)
        const focus=new T.Vector3(...v.aim)
        camera.position.fromArray(v.eye)
        camera.fov=v.fov||48
        camera.lookAt(focus)
        camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(clip)
        return focus
      }
      setLens('lakeSummer')
      // Warm the high-resolution silhouettes even for a control shot.
      await Promise.all([
        new Promise(r=>trees.detail(camera,frustum,667,r)),
        new Promise(r=>close.tick(camera,'medium',false,r))
      ])
      if(trees.lakeState!=='ready'||close.state!=='ready')throw Error('Missing tree meshes')
      const readings=document.createElement('canvas')
      readings.width=1000
      readings.height=Math.ceil(667*.53)
      const meter=readings.getContext('2d',{willReadFrequently:true})
      function measure(){
        meter.clearRect(0,0,1000,readings.height)
        meter.drawImage(renderer.domElement,0,0)
        const rgba=meter.getImageData(0,0,1000,readings.height).data
        let n=0,light=0,green=0
        for(let i=0;i<rgba.length;i+=4){
          if(rgba[i+3]<=200)continue
          light+=rgba[i]*.213+rgba[i+1]*.715+rgba[i+2]*.072
          green+=+(rgba[i+1]-rgba[i+2]>20)
          n++
        }
        return {n,green:green/Math.max(n,1),light:light/Math.max(n,1)}
      }
      const motion=new MotionTarget()
      window.drawStand=({id,autumn,fast,weather})=>{
        const focus=setLens(id)
        env.autumn.value=+autumn
        air.set(weather)
        env.clock.value=.36
        air.tick(camera,focus,camera.position.distanceTo(focus),'medium',fast)
        close.tick(camera,'medium',fast,()=>{})
        trees.cull(camera,frustum,height,fast)
        renderer.render(scene,camera)
        const stats=renderer.info.render
        const png=renderer.domElement.toDataURL().split(',')[1],calls=stats.calls,triangles=stats.triangles
        let screen
        if(group==='avenue'&&fast){
          motion.draw(renderer,scene,camera)
          screen=renderer.domElement.toDataURL().split(',')[1]
        }
        return {png,screen,
          meter:group==='grove'&&weather==='sunny'&&!autumn&&['libraryBroad','libraryGrove'].includes(id)?measure():null,
          count:selected.length,close:close.count,calls,triangles}
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:1000,height:667,root:'public'})
try{
  await page.route(entry+'stand.html',route=>route.fulfill({body:'<!doctype html><body></body>',contentType:'text/html'}))
  await page.goto(entry+'stand.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(g=>window.createStand(g),group)
  const still=new Map()
  for(const id of shots.split(','))for(const fast of [false,true])for(const autumn of [false,true]){
    const {png,screen,...info}=await page.evaluate(p=>window.drawStand(p),{id,fast,autumn,weather})
    const bytes=Buffer.from(png,'base64')
    const name=[tag,id,fast?'fast':'full',autumn?'autumn':'summer'].join('-')
    await writeFile('artifacts/'+name+'.png',bytes)
    if(screen){
      const output=name.replace('-fast-','-screen-')
      await writeFile('artifacts/'+output+'.png',Buffer.from(screen,'base64'))
    }
    assert(info.calls>0&&info.triangles>0)
    if(info.meter){
      const {n,green,light}=info.meter
      console.log('view',name,n,green.toFixed(3),light.toFixed(2))
      assert(n>75000&&green>.68,'Summer leaves have lost their green tint or silhouette')
      if(!fast)still.set(id,light)
      else assert(Math.abs(still.get(id)-light)<7,'Summer leaves pop when moving')
    }
    console.log(name,info.count,info.close,info.calls,info.triangles,createHash('sha256').update(bytes).digest('hex'))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
