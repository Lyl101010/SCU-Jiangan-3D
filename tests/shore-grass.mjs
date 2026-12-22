/** Isolate the west bank in daylight. Use the actual lawn and sprigs, but
 * leave out buildings, reflection, people and trees. Compare identical
 * poses and clocks with the contact texture disabled, then restored. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'

const [tag='shore',mode='compare']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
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
  import {Triangles} from './src/core/geometry'
  window.bend=async()=>{
    const [data,ground,atlas]=await Promise.all([loadData('layout.json'),loadMap('ground.webp'),loadMap('sprays.webp',true)])
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.setSize(700,248)
    const env=conditions()
    const unused=()=>{throw Error('Unrelated model requested')}
    const m=new Materials(env,ground,null,null,unused,unused,unused,()=>meadowShade(data))
    m.sampling(1)
    await m.detail(()=>{})
    const scene=new T.Scene(),air=new Atmosphere(scene,m,renderer)
    const grass=m.floor('grass')
    const surface=continuousBanks(shoreSlopes(data))
    const side=surface.find(strip=>strip.profile.seed===22)
    scene.add(new T.Mesh(bankGeometry(side,data.areas),grass))
    const woods=data.areas.find(a=>a.id==='w681334507')
    const land=new Triangles()
    land.face(woods.plan,.014,turfBase.wood)
    scene.add(new T.Mesh(land.bake(),m.floor('grass',-1)))
    atlas.anisotropy=2
    const leaves=new BankLeaves(data,atlas,m)
    scene.add(leaves.root)
    const camera=new T.PerspectiveCamera(48,700/248,.13,4700)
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
  await page.evaluate(()=>window.bend())
  for(const [weather,autumn] of [['afternoon',false],['sunny',false],['overcast',true]]){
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
