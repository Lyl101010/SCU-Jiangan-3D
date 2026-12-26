/** Render the two facing pairs of West 6 and West 7 without other scenery. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline material comparison only')
const tag=process.argv[2]||'west'
const code=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadMap,loadData} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {Atmosphere} from './src/world/atmosphere'
    import {views} from './src/core/views'
    import {Batch,release} from './src/model/batch'
    import {residence} from './src/model/residence'
    import {foyerView} from './src/world/foyerView'
    import study from './data/west-lane-study.json'
    window.compare=async()=>{
      const [data,plants,ground,trees]=await Promise.all([loadData('layout.json'),
        loadData('canopy.json'),loadMap('ground.webp'),loadMap('trees.webp',true)])
      const [width,height]=study.size
      const env=conditions()
      const m=new Materials(env,ground,trees,trees,null,null,()=>foyerView(data,plants))
      const scene=new T.Scene(),renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const motion=new Motion(m,env.sun.value),moving=new MotionTarget()
      const air=new Atmosphere(scene,m,renderer)
      air.sky.visible=false
      const batch=new Batch(m)
      for(const b of data.buildings)if(study.buildings.includes(b.id))residence(batch,b,true)
      const root=batch.build('homes-west')
      scene.add(root)
      const shot=views.westLane,focus=new T.Vector3(...shot.aim)
      const camera=new T.PerspectiveCamera(shot.fov,width/height,.08,300)
      camera.layers.enable(1)
      camera.position.fromArray(shot.eye)
      camera.lookAt(focus)
      camera.rotateZ(T.MathUtils.degToRad(shot.roll??0))
      camera.updateMatrixWorld()
      const gl=renderer.getContext(),photos=[],results=[]
      const snap=name=>photos.push([name,renderer.domElement.toDataURL().split(',')[1]])
      const read=target=>{
        if(target)target.draw(renderer,scene,camera)
        else renderer.render(scene,camera)
        const rgb=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        if(gl.getError()!==gl.NO_ERROR)throw Error('West residence render failed')
        return rgb
      }
      const sky=name=>{
        air.set(name)
        air.tick(camera,focus,camera.position.distanceTo(focus),'medium')
        motion.lighting()
      }
      const percentile=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)]
      function wall(label,pixels,x,y,u,v){
        const channels=[[],[],[]]
        for(let j=y;j<v;j++)for(let i=x;i<u;i++){
          const a=4*(i+width*(height-1-j))
          for(let k=0;k<3;k++)channels[k].push(pixels[a+k])
        }
        return {label,rgb:channels.map(s=>percentile(s,.5)),
          span:percentile(channels[1],.90)-percentile(channels[1],.10)}
      }
      for(const weather of ['overcast','sunny','night']){
        sky(weather)
        const pixels=read()
        snap(weather)
        if(weather==='overcast')results.push(
          wall('West 6',pixels,329,124,350,336),wall('West 7',pixels,889,125,914,315),
          wall('West 7 low',pixels,839,376,855,439),wall('West 7 base',pixels,838,474,855,520))
      }
      release(root)
      renderer.dispose()
      return {results,photos}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'west.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'west.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {results,photos}=await page.evaluate(()=>window.compare())
  assert.deepEqual(errors,[])
  for(const [name,content] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(content,'base64'))
  const reference=[[122,133,129],[117,129,126],[113,126,122],[62,75,69]]
  assert.equal(results.length,reference.length)
  for(const [i,{label,rgb,span}] of results.entries()){
    console.log(label,rgb,span)
    assert.ok(rgb.every((v,k)=>Math.abs(v-reference[i][k])<15))
    assert.ok(span<18,'coarse checks on the tiled wall')
  }
}finally{await browser.close()}
