/** Isolate Hanya in the production cameras. The two full-campus
 * reference views also need tests/views.mjs for occlusion by vegetation,
 * distant buildings and the real roofline of the river wing. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const [tag='art',shots='artCollegePhoto,artCollegeRoof,artMarker,artBridges,artStairPhoto,artSlopePhoto,bridgePhoto,sun',variants='near,far,moving']=process.argv.slice(2)
const format=process.argv.find(p=>p.startsWith('--size='))?.slice(7)
const size=format?.split('x').map(Number)
if(size)assert.ok(size.length===2&&size.every(n=>Number.isInteger(n)&&n>=250&&n<=2304))
const sources=await build({
  stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {views} from './src/core/views'
  import {scenicFrame,sceneById} from './src/navigation/scenic'
  import {groundPlane} from './src/world/riverCut'
  import {shiftLens} from './src/core/lens'
  import {loadData,loadMap} from './src/core/assets'
  import {Batch} from './src/model/batch'
  import {hanya} from './src/model/hanya'
  import {Grove} from './src/world/grove'
  import {Planting,plantRoots} from './src/world/planting'
  import {Materials,conditions} from './src/world/materials'
  import {Atmosphere} from './src/world/atmosphere'
  import {Motion} from './src/world/motion'
  import {HallView} from './src/world/hallView'
  import {meadowShade} from './src/world/meadowLight'
  window.prepare=async()=>{
    const [data,ground,trees,canopy]=await Promise.all([loadData('layout.json'),
      loadMap('ground.webp'),loadMap('trees.webp',true),loadData('canopy.json')])
    const hall=new HallView(data,canopy),env=conditions()
    const m=new Materials(env,ground,trees,trees,null,null,null,()=>meadowShade(data),hall,null,[])
    const scene=new T.Scene()
    const r=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
    r.toneMapping=T.ACESFilmicToneMapping
    const air=new Atmosphere(scene,m,r)
    const motion=new Motion(m,env.sun.value)
    const gl=r.getContext()
    await m.detail(()=>{})
    const art=data.buildings.find(b=>b.id==='w604434193')
    const models=[true,false].map(detail=>{
      const batch=new Batch(m)
      hanya(batch,art,detail)
      const model=batch.build(art.id)
      scene.add(model)
      return model
    })
    if(${process.argv.includes('--plain')}){
      const grass=groundPlane([[[[-650,80],[-480,80],[-480,290],[-650,290]]]])
      const lawn=new T.Mesh(grass.bake(),m.floor('grass'))
      lawn.receiveShadow=true
      scene.add(lawn)
    }
    // Optional local crowns for approach and stair studies. The full
    // campus still needs a production capture, including other buildings.
    let grove
    if(${process.argv.includes('--trees')}){
      const root=plantRoots(data)
      const local=canopy.filter(([x,z])=>x>=-628&&x< -482&&z>60&&z<283)
      grove=new Grove(m,local,root)
      await grove.prepare(()=>{})
      const plants=new Planting(m,trees,trees,grove.region,undefined,root)
      scene.add(grove.root,grove.walking,plants.forest(local))
    }
    air.sky.visible=false
    return (name,variant,weather)=>{
      const moving=variant==='moving',near=variant==='near'
      const requested=${JSON.stringify(size??null)}
      const [w,h]=requested??(name==='artSkyCourt'?[580,809]:name==='artPassage'?[1280,856]:name==='galleryPath'?[580,318]:name==='galleryPane'?[700,467]:
        name==='artSlopePhoto'?[1920,600]:name==='artStairPhoto'?[522,520]:(name==='artCollegePhoto'||name==='artCollegeRoof')?[580,315]:name==='bridgePhoto'?[1024,682]:
        name==='sun'?[1000,667]:[864,576])
      const pick=${process.argv.includes('--scene')}?sceneById(name):undefined
      const v=(pick&&scenicFrame(name,w/h,h))||views[name]
      r.setSize(w,h)
      const c=new T.PerspectiveCamera(v.fov,w/h)
      const aim=new T.Vector3(...v.aim)
      c.position.fromArray(v.eye)
      c.lookAt(aim)
      c.rotateZ(T.MathUtils.degToRad(v.roll||0))
      shiftLens(c,v.shift)
      const dist=c.position.distanceTo(aim)
      c.near=T.MathUtils.clamp(Math.min(c.position.y*.039,dist*.037),.13,34)
      c.far=Math.max(4700,dist+3300)
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
      models[0].visible=near
      models[1].visible=!near
      const reference=name==='sun'?'golden':
        ['artStairPhoto','galleryPath','artPassage','artSkyCourt','artSkyWalk'].includes(name)?'overcast':'sunny'
      air.set(${process.argv.includes('--night')}?'night':weather??pick?.weather??reference)
      air.tick(c,aim,dist,'medium',moving)
      r.setClearColor(0xbcd9ee)
      motion.set(models[1],moving)
      if(grove){
        c.layers.enable(1)
        grove.tick(c,${JSON.stringify(process.argv.includes('--high')?'high':'medium')},moving,()=>{})
      }
      r.render(scene,c)
      if(gl.getError())throw Error('WebGL error')
      return [r.info.render.calls,r.info.render.triangles,r.domElement.toDataURL().split(',')[1]]
    }
  }
`},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
page.setDefaultTimeout(viewTimeout(120000))
try{
  const url=entry+'hanya-view.html'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url)
  await page.addScriptTag({content:sources.outputFiles[0].text})
  await page.evaluate(async()=>{window.capture=await window.prepare()})
  for(const variant of variants.split(',')){
    assert(['near','far','moving'].includes(variant))
    for(const shot of shots.split(',')){
      const [name,weather]=shot.split('@')
      if(weather)assert.ok(['sunny','overcast','rain','night','dawn','afternoon','golden','dusk'].includes(weather))
      const [draws,triangles,png]=await page.evaluate(a=>window.capture(...a),[name,variant,weather])
      assert.ok(draws>1&&triangles>1000)
      const filename=tag+'-'+shot+'-'+variant
      console.log(filename,draws,triangles)
      await writeFile('artifacts/'+filename+'.png',Buffer.from(png,'base64'))
      assert.deepEqual(errors,[])
    }
  }
}finally{await browser.close()}
