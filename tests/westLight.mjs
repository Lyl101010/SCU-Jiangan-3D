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
    import {frame} from './src/model/api'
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
      const pane=root.getObjectByName('westGlass'),paint=pane.material
      const mask=new T.ShaderMaterial({
        vertexShader:'varying float low;void main(){low=step(7.5,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying float low;void main(){gl_FragColor=vec4(1.-low,low,1.,1.);}',
        toneMapped:false
      })
      const metrics=[]
      const luma=(pixels,i)=>.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2]
      for(const view of ['lane','near']){
        if(view==='near'){
          const r=data.buildings.find(b=>b.id===study.buildings[0]).plan[0],a=r[5],b=r[6]
          const edge=frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
          camera.fov=42
          camera.updateProjectionMatrix()
          camera.position.fromArray(edge.p(3.43,1.69,6.84))
          focus.fromArray(edge.p(5.65,5.045,.12))
          camera.lookAt(focus)
          camera.updateMatrixWorld()
        }
        sky('overcast')
        pane.material=mask
        const labels=read()
        pane.material=paint
        const sample=view==='lane'?[[],[],[],[],[]]:[[]]
        for(let i=0;i<labels.length;i+=4){
          if(labels[i+2]!==255)continue
          const x=i/4%width
          if(labels[i]===0&&labels[i+1]===255&&view==='lane')sample[x<650?3:4].push(i)
          if(labels[i]!==255||labels[i+1]!==0)continue
          sample[view==='near'||x<470?0:x<760?1:2].push(i)
        }
        for(const weather of ['overcast','sunny','rain','night']){
          sky(weather)
          const pixels=read()
          if(weather!=='rain')snap(view==='lane'?weather:view+'-'+weather)
          if(view==='lane'&&weather==='overcast')results.push(
            wall('West 6',pixels,329,124,350,336),wall('West 7',pixels,889,125,914,315),
            wall('West 7 low',pixels,839,376,855,439),wall('West 7 base',pixels,838,474,855,520),
            wall('West 6 south',pixels,12,483,44,563),wall('West 6 recess',pixels,166,501,198,538),
            wall('West 6 east',pixels,270,447,302,465),wall('West 6 door',pixels,252,508,261,535),
            wall('West 7 rim',pixels,862,342,955,354))
          motion.set(scene,true)
          if(!pane.material.defines.ACES_RESPONSE)throw Error('moving passage shader')
          const raw=read(),buffered=read(moving)
          motion.set(scene,false)
          const repeat=read()
          for(const [zone,ids] of sample.entries()){
            const delta=other=>ids.map(i=>Math.max(...[0,1,2].map(c=>Math.abs(pixels[i+c]-other[i+c]))))
            const a=delta(raw),b=delta(buffered),c=delta(repeat)
            const light=ids.map(i=>Math.round(luma(pixels,i)))
            metrics.push({view,zone,weather,n:ids.length,light:[.1,.5,.9,.98].map(x=>percentile(light,x)),
              raw95:percentile(a,.95),moving:percentile(b,.5),p95:percentile(b,.95),repeat:c.filter(Boolean).length})
          }
        }
      }
      mask.dispose()
      release(root)
      renderer.dispose()
      return {results,photos,metrics}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'west.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'west.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {results,photos,metrics}=await page.evaluate(()=>window.compare())
  assert.deepEqual(errors,[])
  for(const [name,content] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(content,'base64'))
  const reference=[[122,133,129],[117,129,126],[113,126,122],[62,75,69],
    [62,75,71],[84,98,91],[98,113,110],[79,102,122],[152,158,167]]
  assert.equal(results.length,reference.length)
  for(const [i,{label,rgb,span}] of results.entries()){
    console.log(label,rgb,span)
    assert.ok(rgb.every((v,k)=>Math.abs(v-reference[i][k])<15))
    assert.ok(span<18,'coarse checks on the tiled wall')
  }
  assert.equal(metrics.length,24)
  for(const r of metrics){
    console.log(JSON.stringify(r))
    assert.ok(r.n>600)
    assert.equal(r.repeat,0)
    assert.ok(r.raw95<=2&&r.moving<9&&r.p95<45)
    if(r.zone>=3){
      if(r.weather==='night')assert.ok(r.light[3]<36)
      if(r.weather==='overcast')assert.ok(r.light[1]>24&&r.light[1]<83)
      continue
    }
    if(r.weather==='night')assert.ok(r.light[1]<30&&r.light[3]>80)
    if(r.weather==='overcast')assert.ok(r.light[1]>25&&r.light[1]<128&&r.light[2]-r.light[0]>23)
  }
}finally{await browser.close()}
