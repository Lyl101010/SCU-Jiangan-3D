/** Isolate the west bank in daylight, or the opposite slope in library mode. Use the actual lawn and sprigs, but
 * leave out buildings, reflection, people and trees. Compare identical
 * poses and clocks with the contact texture disabled, then restored. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'

const [tag='shore',mode='compare']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
const library=mode==='library'
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {conditions,Materials} from './src/world/materials'
  import {loadData,loadMap} from './src/core/assets'
  import {Atmosphere} from './src/world/atmosphere'
  import {BankLeaves} from './src/world/bankLeaves'
  import {shoreSlopes} from './src/model/shore'
  import {bankGeometry,continuousBanks} from './src/model/bankSurface'
  import {meadowShade} from './src/world/meadowLight'
  import {turfBase} from './src/core/groundCover'
  import {views} from './src/core/views'
  import {shiftLens} from './src/core/lens'
  import {Motion,MotionTarget} from './src/world/motion'
  import {Triangles} from './src/core/geometry'
  window.bend=async(library)=>{
    const [data,ground,atlas]=await Promise.all([loadData('layout.json'),loadMap('ground.webp'),loadMap('sprays.webp',true)])
    const renderer=new T.WebGLRenderer({antialias:true,alpha:library})
    renderer.toneMapping=T.ACESFilmicToneMapping
    const [width,height]=library?[1000,667]:[700,248]
    renderer.setSize(width,height)
    const env=conditions()
    const unused=()=>{throw Error('Unrelated model requested')}
    const m=new Materials(env,ground,null,null,unused,unused,unused,()=>meadowShade(data))
    m.sampling(1)
    await m.detail(()=>{})
    const scene=new T.Scene(),air=new Atmosphere(scene,m,renderer)
    const grass=m.floor('grass',0,library?'library-bank':'')
    const surface=continuousBanks(shoreSlopes(data))
    const side=surface.find(strip=>strip.profile.seed===(library?1:22))
    const slope=new T.Mesh(bankGeometry(side,data.areas),grass)
    scene.add(slope)
    const woods=data.areas.find(a=>a.id==='w681334507')
    const land=new Triangles()
    land.face(woods.plan,.014,turfBase.wood)
    if(!library)scene.add(new T.Mesh(land.bake(),m.floor('grass',-1)))
    atlas.anisotropy=2
    const leaves=new BankLeaves(data,atlas,m)
    scene.add(leaves.root)
    const camera=new T.PerspectiveCamera(48,width/height,.13,4700)
    if(library){
      renderer.info.autoReset=false
      const motion=new Motion(m,env.sun.value),target=new MotionTarget()
      const ray=new T.Raycaster(),point=new T.Vector2()
      window.verge=({key,path})=>{
        const [id,weather='afternoon',season='summer']=key.split('@')
        const v=views[id],focus=new T.Vector3(...v.aim)
        camera.position.fromArray(v.eye)
        camera.lookAt(focus)
        camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
        camera.fov=v.fov||48
        const dist=focus.distanceTo(camera.position)
        const zoom=T.MathUtils.smoothstep(31-camera.fov,0,19)*T.MathUtils.smoothstep(dist,70,240)
        camera.near=T.MathUtils.clamp(Math.min(v.eye[1]*(.039+1.72*zoom),dist*.037),.13,34)
        camera.far=Math.max(4700,dist+3300)
        shiftLens(camera,v.shift)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        const fast=path==='move'
        env.autumn.value=+(season==='autumn')
        env.clock.value=.36
        air.set(weather)
        air.tick(camera,focus,dist,'medium',fast)
        air.sky.visible=air.rain.visible=false
        scene.background=null
        leaves.update(camera.position,!fast&&path!=='land',camera.projectionMatrix.elements[5])
        for(const mesh of leaves.root.children)if(mesh.name!=='明远湖 · 岸草 1')mesh.visible=false
        renderer.info.reset()
        if(fast){
          motion.set(slope,true)
          try{target.draw(renderer,scene,camera)}finally{motion.set(slope,false)}
        }else renderer.render(scene,camera)
        if(renderer.getContext().getError())throw Error('WebGL error')
        const hits=[]
        if(path==='land'&&id==='lakeSummer'){
          const idx=slope.geometry.index
          for(let y=480;y<=494;y+=2)for(let x=260;x<=390;x+=5){
            ray.setFromCamera(point.set((x+.5)/width*2-1,1-(y+.5)/height*2),camera)
            const hit=ray.intersectObject(slope)[0]
            if(!hit)continue
            const items=[0,1,2].map(n=>idx.getX(hit.faceIndex*3+n))
            const facing=hit.normal.dot(env.sun.value)-hit.normal.y*env.sun.value.y
            hits.push({x,y,point:hit.point.toArray(),facing,section:Math.floor(Math.min(...items)/13),layer:Math.min(...items.map(i=>i%13))})
          }
        }
        const {calls,triangles}=renderer.info.render
        return {png:renderer.domElement.toDataURL().split(',')[1],calls,triangles,hits}
      }
      return
    }
    const shade=m.meadow,pixels=shade.image.data,original=pixels.slice()
    const crop=views.lakeBend
    window.tufts=({weather,close,autumn,mask})=>{
      const lens=close?{eye:[-367.375,1.662,49.77],aim:[-364.89,.112,50.37],fov:25}:crop
      camera.position.fromArray(lens.eye)
      const target=new T.Vector3(...lens.aim)
      camera.lookAt(target)
      camera.fov=lens.fov
      if(!close)camera.setViewOffset(1000,667,236,418,700,248)
      else{camera.clearViewOffset();camera.aspect=700/248}
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      env.clock.value=.36
      env.autumn.value=+autumn
      air.set(weather)
      air.tick(camera,target,camera.position.distanceTo(target),'medium',false)
      air.sky.visible=false
      scene.background.setHex(0x596c7c)
      leaves.update(camera.position,true,camera.projectionMatrix.elements[5])
      leaves.root.visible=mask!=='land'
      if(mask==='bare')pixels.fill(0)
      else pixels.set(original)
      shade.needsUpdate=true
      renderer.render(scene,camera)
      if(renderer.getContext().getError())throw Error('WebGL error')
      return {png:renderer.domElement.toDataURL().split(',')[1],
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
    }
  }
`},bundle:true,write:false,platform:'browser',define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({width:700,height:248,root:'public'})
try{
  await page.route(entry+'bend.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'bend.html')
  await page.addScriptTag({content:script.outputFiles[0].text})
  await page.evaluate(library=>window.bend(library),library)
  if(library){
    const cases=(process.argv[4]||'lakeSummer@afternoon').split(',')
    for(const key of cases)for(const path of ['land','full','move']){
      const {png,calls,triangles,hits}=await page.evaluate(o=>window.verge(o),{key,path})
      assert(calls>0&&triangles>0)
      const base='artifacts/'+tag+'-'+key+'-'+path
      console.log(key,path,calls,triangles,hits.length)
      if(key.startsWith('lakeSummer@')&&path==='land')assert.equal(hits.length,216)
      if(path==='move')assert(triangles>1,'missing moving slope')
      if(hits.length)await writeFile(base+'.json',JSON.stringify(hits))
      await writeFile(base+'.png',Buffer.from(png,'base64'))
    }
  }else for(const [weather,autumn] of [['afternoon',false],['sunny',false],['overcast',true]]){
    for(const close of [false,true]){
      const masks=mode==='full'?['full']:['full','bare','again','land']
      const key=tag+'-'+weather+'-'+(close?'close':'walk')
      let base
      for(const mask of masks){
        const {png,calls,triangles}=await page.evaluate(opts=>window.tufts(opts),{weather,autumn,close,mask})
        assert(calls>0&&triangles>0)
        if(mask==='full'){
          console.log(key,calls,triangles)
          base={png,calls,triangles}
        }
        if(mask==='again'||mask==='bare'){
          assert.equal(calls,base.calls)
          assert.equal(triangles,base.triangles)
          assert((png===base.png)===(mask==='again'),'contact comparison '+key+' '+mask)
        }
        if(mask!=='again')await writeFile('artifacts/'+key+'-'+mask+'.png',Buffer.from(png,'base64'))
      }
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
