/** Compare East 4 and 5, East 6 with --six, or East 3 with --third. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline material comparison only')
const tag=process.argv[2]||'east'
const six=process.argv.includes('--six'),third=process.argv.includes('--third')
assert.ok(!six||!third)
const code=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadMap,loadData} from './src/core/assets'
    import {Materials,conditions} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {Atmosphere} from './src/world/atmosphere'
    import {Triangles} from './src/core/geometry'
    import {eastGarden} from './src/model/eastGarden'
    import {eastSlabs} from './src/world/eastSlabs'
    import {oldEast} from './src/model/residencePlan'
    import {views} from './src/core/views'
    import {Batch,release} from './src/model/batch'
    import {residence} from './src/model/residence'
    import {foyerView} from './src/world/foyerView'
    import study from './data/east-pair-study.json'
    import newer from './data/east-six-study.json'
    import {sixProbe} from './tests/eastSixLight.js'
    import {thirdProbe} from './tests/thirdLight.js'
    import {thirdView} from './src/world/thirdView'
    import {thirdId} from './src/core/eastThirdPlan'
    import {eastResidence} from './src/model/eastResidences'
    window.compare=async ({six,third})=>{
      const [data,plants,ground,trees]=await Promise.all([loadData('layout.json'),
        loadData('canopy.json'),loadMap('ground.webp'),loadMap('trees.webp',true)])
      const [width,height]=third?[648,432]:(six?newer:study).size
      const env=conditions()
      const m=new Materials(env,ground,trees,trees,null,null,()=>foyerView(data,plants),null,null,null,[],()=>thirdView(data,plants))
      const scene=new T.Scene(),renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const motion=new Motion(m,env.sun.value),moving=new MotionTarget()
      const air=new Atmosphere(scene,m,renderer)
      air.sky.visible=false
      const batch=new Batch(m)
      if(third)eastResidence(batch,data.buildings.find(b=>b.id===thirdId),true)
      else for(const b of data.buildings)if(six?b.id===newer.building:oldEast.includes(b.id))residence(batch,b,true)
      const root=batch.build(third?thirdId:'homes-east')
      scene.add(root)
      const shot=views.eastLane,focus=new T.Vector3(...shot.aim)
      const camera=new T.PerspectiveCamera(shot.fov,width/height,.08,300)
      camera.layers.enable(1)
      camera.position.fromArray(shot.eye)
      camera.lookAt(focus)
      camera.rotateZ(T.MathUtils.degToRad(shot.roll??0))
      camera.updateMatrixWorld()
      const gl=renderer.getContext(),photos=[],metrics=[]
      const snap=name=>photos.push([name,renderer.domElement.toDataURL().split(',')[1]])
      const read=target=>{
        if(target)target.draw(renderer,scene,camera)
        else renderer.render(scene,camera)
        const rgb=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        if(gl.getError()!==gl.NO_ERROR)throw Error('East residence render failed')
        return rgb
      }
      const sky=name=>{
        air.set(name)
        air.tick(camera,focus,camera.position.distanceTo(focus),'medium')
        motion.lighting()
      }
      const percentile=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)]
      const compare=(view,weather,part,ids,first,fast,buffer,restored)=>{
        const diff=p=>ids.map(i=>Math.max(...[0,1,2].map(c=>Math.abs(first[i+c]-p[i+c]))))
        const level=p=>ids.map(i=>Math.round(.21*p[i]+.72*p[i+1]+.07*p[i+2]))
        const stats=p=>[.10,.5,.90,.98].map(t=>percentile(p,t))
        const a=diff(fast),b=diff(buffer)
        metrics.push({view,weather,part,n:ids.length,
          light:stats(level(first)),pan:stats(level(buffer)),raw95:percentile(a,.95),
          median:percentile(b,.5),p95:percentile(b,.95),restored:diff(restored).filter(Boolean).length})
      }
      if(six||third){
        const probe=third?thirdProbe:sixProbe
        const samples=probe({root,camera,focus,sky,read,snap,motion,moving,compare,metrics,percentile,air,renderer,data,m,env})
        release(root)
        renderer.dispose()
        return {photos,metrics,samples}
      }
      const glass=root.getObjectByName('eastGlass'),plate=root.getObjectByName('eastPanel')
      const tile=root.getObjectByName('residenceTile')
      const originals=[glass.material,plate.material,tile.material]
      const masks=['1.,0.,1.','0.,1.,1.','0.,0.,1.'].map(rgb=>new T.ShaderMaterial({
        vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'void main(){gl_FragColor=vec4('+rgb+',1.);}',toneMapped:false
      }))
      for(const view of ['eastLane','eastScreens']){
        const o=views[view]
        camera.position.fromArray(o.eye)
        camera.fov=o.fov
        camera.updateProjectionMatrix()
        focus.fromArray(o.aim)
        camera.lookAt(focus)
        camera.updateMatrixWorld()
        sky('overcast')
        glass.material=masks[0]
        plate.material=masks[1]
        tile.material=masks[2]
        const labels=read(),samples=[[],[],[]]
        glass.material=originals[0]
        plate.material=originals[1]
        tile.material=originals[2]
        for(let i=0;i<labels.length;i+=4){
          if(labels[i+2]!==255)continue
          if(labels[i]===255&&labels[i+1]===0)samples[0].push(i)
          if(labels[i]===0&&labels[i+1]===255)samples[1].push(i)
          if(labels[i]===0&&labels[i+1]===0&&i%28===0)samples[2].push(i)
        }
        for(const weather of ['overcast','sunny','rain','night']){
          sky(weather)
          const first=read()
          // The isolated oblique wall used to show scattered light tile
          // pixels between the long piers and short apron rectangles.
          if(view==='eastScreens'&&weather==='overcast'){
            const value=i=>(first[i]+first[i+1]+first[i+2])/3
            let gaps=0
            for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
              const i=4*(width*y+x),a=value(i)
              if(a>128&&first[i]-first[i+2]<10&&
                a-Math.max(value(i-4),value(i+4),value(i-4*width),value(i+4*width))>30)gaps++
            }
            if(gaps>1)throw Error('Bright vertical seams '+gaps)
          }
          const label=view+'-'+weather
          if(weather!=='rain')snap(label)
          motion.set(scene,true)
          if(!glass.material.defines.ACES_RESPONSE||plate.material.uniforms.grating.value!==originals[1].map||
            tile.material.uniforms.ceramic.value!==originals[2].map)
            throw Error('Missing window program or plate map')
          const fast=read(),buffer=read(moving)
          if(weather==='overcast')snap(label+'-fast')
          motion.set(scene,false)
          const restored=read()
          for(const [j,ids] of samples.entries()){
            compare(view,weather,['glass','plates','tile'][j],ids,first,fast,buffer,restored)
          }
        }
      }
      scene.remove(root)
      // Compare projected joints on the actual exported paving, leaving
      // the building shadow map out so individual edges are measurable.
      const pavement=new Triangles()
      for(const a of data.areas)
        if(a.plan[0][0][0]>=156&&['east-setts','east-lane','east-band','east-border','east-rim'].includes(a.id))
          eastSlabs(pavement,a)
      const stone=m.floor('eastPaving',-5)
      const path=new T.Mesh(pavement.bake(),stone)
      path.layers.set(1)
      scene.add(path)
      const o=views.eastSlabs
      camera.position.fromArray(o.eye)
      camera.fov=o.fov
      camera.updateProjectionMatrix()
      focus.fromArray(o.aim)
      camera.lookAt(focus)
      camera.updateMatrixWorld()
      path.material=masks[0]
      const codes=read(),ids=[]
      for(let i=0;i<codes.length;i+=32)
        if(codes[i]===255&&codes[i+1]===0&&codes[i+2]===255)ids.push(i)
      path.material=stone
      for(const weather of ['overcast','sunny','rain','night']){
        sky(weather)
        const first=read()
        if(weather==='overcast'){
          snap('paving-'+weather)
          // The driveway cuts through this strip. A vertical side on
          // the inside cut used to draw a dotted dark line over the top.
          const L=i=>(first[i]+first[i+1]+first[i+2])/3
          let seam=0
          for(let y=322;y<=395;y++)for(let x=349;x<375;x++){
            if(Math.abs(x-369+(y-320)*.19)>=5)continue
            const i=4*((height-1-y)*width+x)
            if(Math.min(L(i+4),L(i-4))-L(i)>30)seam++
          }
          if(seam>1)throw Error('Vertical face between adjoining stones '+seam)
        }
        motion.set(scene,true)
        if(path.material.uniforms.entryMap.value!==stone.map||path.material.defines.EAST_PAVING!==1)
          throw Error('Paver routing failed')
        const fast=read(),buffer=read(moving)
        if(weather==='overcast')snap('paving-'+weather+'-fast')
        motion.set(scene,false)
        const restored=read()
        compare('eastSlabs',weather,'stone',ids,first,fast,buffer,restored)
      }
      scene.remove(path)
      const field=new Batch(m)
      eastGarden(field,true)
      const garden=field.build('homes-east')
      scene.add(garden)
      const hedge=garden.getObjectByName('foliage')
      const original=hedge.material
      const label=new T.ShaderMaterial({
        vertexColors:true,side:T.DoubleSide,toneMapped:false,
        vertexShader:'varying vec3 shade;void main(){shade=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec3 shade;void main(){gl_FragColor=shade.r>shade.g?vec4(1.,0.,1.,1.):vec4(0.,1.,1.,1.);}'
      })
      for(const view of ['eastBeds','eastNotch']){
        const pose=views[view]
        camera.position.fromArray(pose.eye)
        camera.fov=pose.fov
        camera.updateProjectionMatrix()
        focus.fromArray(pose.aim)
        camera.lookAt(focus)
        camera.updateMatrixWorld()
        sky('overcast')
        hedge.material=label
        const labels=read(),picks=[[],[]]
        for(let i=0;i<labels.length;i+=4){
          if(labels[i+2]!==255)continue
          if(labels[i]===255&&labels[i+1]===0)picks[0].push(i)
          if(labels[i]===0&&labels[i+1]===255)picks[1].push(i)
        }
        hedge.material=original
        for(const weather of ['overcast','sunny','rain','night']){
          sky(weather)
          const first=read()
          if(weather==='overcast'||weather==='night')snap(view+'-'+weather)
          motion.set(scene,true)
          if(hedge.material.uniforms.leafMap.value!==original.map||hedge.material.defines.ACES_RESPONSE!==1)
            throw Error('Lost hedge map or film curve')
          const fast=read(),buffer=read(moving)
          if(weather==='overcast'||weather==='night')snap(view+'-'+weather+'-fast')
          motion.set(scene,false)
          const restored=read()
          for(const [i,pick] of picks.entries()){
            if(!pick.length)continue
            compare(view,weather,i===0?'purple':'green',pick,first,fast,buffer,restored)
            metrics.at(-1).rgb=[0,1,2].map(k=>percentile(pick.map(j=>first[j+k]),.5))
          }
        }
      }
      label.dispose()
      release(garden)
      path.geometry.dispose()
      for(const m of masks)m.dispose()
      release(root)
      renderer.dispose()
      return {photos,metrics}
    }
  `},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {page,browser,errors}=await open({root:'public'})
try{
  await page.route(entry+'east.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(entry+'east.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {photos,metrics,samples}=await page.evaluate(s=>window.compare(s),{six,third})
  assert.deepEqual(errors,[])
  for(const [name,content] of photos)await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(content,'base64'))
  console.log(metrics.map(r=>JSON.stringify(r)).join('\n'))
  if(third){
    console.log(samples)
    assert.equal(metrics.length,12)
    for(const s of Object.values(samples)){
      assert.equal(s.again,0)
      assert.ok(s.missing>0&&s.autumn>0)
    }
    for(const r of metrics){
      assert.equal(r.restored,0)
      assert.ok(r.raw95<=4&&r.median<=2&&r.p95<=24,[r.view,r.weather].join(' '))
    }
  }else if(six){
    console.log(samples)
    assert.equal(metrics.length,60)
    assert.ok(samples.eastSixRooms[2]>3500,'Missing gallery glazing')
    assert.ok(samples.eastSixLobby[0]>180000&&samples.eastSixSill[2]>21000)
    assert.ok(samples.eastSixRooms[3]>100000&&samples.eastSixRooms[4]>12000)
    assert.ok(samples.sunnyDepth>4500,'No sunlight shadow on the moving façade')
    for(const k of ['sunny-dusk','dusk-sunny','sunny-rain'])assert.equal(samples[k],0,k)
    for(const r of metrics){
      assert.equal(r.restored,0)
      if(r.part==='foyerGlass')assert.equal(r.raw95,0)
      const label=[r.view,r.weather,r.part].join(' ')
      assert.ok(r.raw95<=4&&r.median<=2,label)
      assert.ok(r.p95<=(r.part==='foyerGlass'?8:24),label)
    }
  }else checkPair(metrics)
}finally{await browser.close()}

function checkPair(metrics){
  assert.equal(metrics.filter(r=>!r.rgb).length,28)
  assert.equal(metrics.length,44)
  for(const r of metrics){
    assert.ok(r.n>140)
    assert.equal(r.restored,0)
    if(r.rgb){
      assert.ok(r.n>21000&&r.median<=7&&r.p95<=30)
      assert.ok(r.raw95<=(r.weather==='sunny'?25:12))
      if(r.weather==='overcast'){
        const [red,green,blue]=r.rgb
        if(r.part==='purple')assert.ok(red>green&&blue>green&&green>=28&&red<63)
        else assert.ok(green>red&&red>blue&&green>=54&&green<91)
      }
      if(r.weather==='night')assert.ok(r.light[1]>8&&r.light[1]<64)
      continue
    }
    if(r.part==='glass'){
      assert.ok(r.raw95<3&&r.median<9&&r.p95<45)
      if(r.weather==='night')assert.ok(r.light[1]<41&&r.light[3]>90)
      if(r.weather==='overcast')assert.ok(r.light[2]-r.light[0]>20)
    }else if(r.part==='plates'){
      assert.ok(r.raw95<=31&&r.median<8&&r.p95<35)
    }else if(r.part==='stone'){
      assert.ok(r.n>28000&&r.raw95<17&&r.median<=6&&r.p95<17)
    }else{
      assert.ok(r.raw95<=24&&r.median<8&&r.p95<35)
    }
  }
}
