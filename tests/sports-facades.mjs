/** Check each building in isolation, with its real surface programs and
 * fixed SCU calibration. No campus imagery is used in the rendered frames. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='sports',shots='summer@overcast,opening@overcast,summer@sunny,gymPhoto@sunny,gymCanal@sunny',tier='medium']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL&&['medium','high','low'].includes(tier))
const script=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {views} from './src/core/views'
    import {conditions,Materials} from './src/world/materials'
    import {Atmosphere} from './src/world/atmosphere'
    import {meadowShade} from './src/world/meadowLight'
    import {arenaTrees} from './src/world/arenaLight'
    import {Batch} from './src/model/batch'
    import {arena} from './src/model/arena'
    import {aquatic} from './src/model/aquatic'
    import {Triangles} from './src/core/geometry'
    import {swimDrive} from './src/model/swimDrive'
    import {swimFrame} from './src/model/swimPlan'
    import {Planting,plantRoots} from './src/world/planting'
    import {outdoorBulbs,TreeLights} from './src/world/treeLight'
    import {Grove} from './src/world/grove'
    import {swimTree} from './src/world/swimRow'
    import {archTree,archDistance} from './src/model/archGardenPlan'
    import {swimLeaves} from './src/world/swimLeaves'
    import pool from './data/aquatic.json'
    import planting from './data/aquatic-plants.json'
    import gym from './data/arena.json'
    import wing from './data/arena-wing.json'

    window.calibrate=async tier=>{
      const [data,ground,atlas,plants]=await Promise.all([
        loadData('layout.json'),loadMap('ground.webp'),
        loadMap('trees.webp',true),loadData('canopy.json')])
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
      renderer.toneMapping=T.ACESFilmicToneMapping
      const env=conditions(),scene=new T.Scene()
      const m=new Materials(env,ground,null,atlas,()=>arenaTrees(plants,atlas),null,null,()=>meadowShade(data))
      m.sampling(tier==='high'?4:1)
      const air=new Atmosphere(scene,m,renderer)
      air.sky.visible=false
      const objects=[['arena',arena],['aquatic',aquatic]].map(([kind,model])=>{
        const block=data.buildings.find(b=>b.kind===kind)
        const batch=new Batch(m)
        model(batch,block,true)
        const mesh=batch.build(block.id)
        scene.add(mesh)
        return mesh
      })
      if(tier!=='low')await m.detail(()=>{})
      const sprays=await loadMap('sprays.webp',true)
      sprays.anisotropy=2
      let garden,street,row
      const addStreet=()=>{
        street=new T.Group()
        const strip=new Triangles(),lane=new Triangles(),lawn=new Triangles()
        swimDrive(data.areas.find(a=>a.id==='swim-apron').plan,strip,lane,lawn)
        for(const [shape,material] of [[strip,m.floor('swimPaving',-2)],
            [lane,m.floor('road',-4)],[lawn,m.floor('grass',-1,'mapped-lawn')]]){
          const mesh=new T.Mesh(shape.bake(),material)
          mesh.layers.set(1)
          mesh.receiveShadow=true
          street.add(mesh)
        }
        scene.add(street)
      }
      window.testSwimWalk=async()=>{
        const roots=plantRoots(data)
        const group=plants.filter(([x,z])=>swimTree(x,z)?.open||archTree(x,z)?.tall)
        if(group.length!==7)throw Error('Expected one corner and six gate trees')
        const close=new Grove(m,group,roots)
        const parent=new T.Group()
        parent.add(close.walking,close.root)
        const eye=new T.PerspectiveCamera()
        eye.position.set(0,1.72,0)
        await new Promise(done=>close.tick(eye,tier,false,done))
        if(close.state!=='ready'||close.vergeFront.length)throw Error('Early pool allocation')
        const [sx,sz]=group.find(([x,z])=>swimTree(x,z)?.open)
        const gate=group.find(([x,z])=>archTree(x,z)?.tall)
        let checks=0,together=0,pool=0
        for(const quality of ['low','medium','high']){
          for(const direction of [1,-1]){
            for(let j=-45;j<=198;j++){
              const t=(direction>0?j:153-j)/153
              eye.position.set(sx+t*(gate[0]-sx),1.72,sz+t*(gate[1]-sz))
              for(const fast of [true,false]){
                close.tick(eye,quality,fast,()=>{})
                const c=close.region.value
                const wanted=group.filter(([x,z,h])=>{
                  const d=(x-c.x)**2+(z-c.z)**2+(roots(x,z)+h*.47-c.y)**2
                  return d*(archTree(x,z)?.tall?archDistance:1)<Math.abs(c.w)
                })
                const open=wanted.some(([x,z])=>swimTree(x,z)?.open)
                const parts=fast?close.vergeFront:close.meshes[12]
                if((parts?.[0].count||0)!==Number(open)||wanted.length!==close.count)
                  throw Error('Corner and gate disagree '+[quality,j,fast,close.count,wanted.length])
                if(open)pool++
                if(open&&wanted.length>1)together++
                checks++
              }
            }
          }
        }
        if(!pool||!together)throw Error('Did not cross both areas')
        return {checks,pool,together}
      }
      window.draw=async shot=>{
        const [name,weather='overcast']=shot.split('@')
        const key=name.replace(/(?:Street|Row|Move)$/,''),apron=name!==key
        const moving=name.endsWith('Move'),withRow=moving||name.endsWith('Row')
        if(apron&&!street)addStreet()
        if(street)street.visible=apron
        const canal=key==='gymCanal',hall=key.startsWith('gym')
        const view=(hall||key.startsWith('swim'))&&views[key]
        const base=key.replace(/Garden$/,'')
        const crop=key===base?null:planting[base]
        const ref=canal?wing.canal:key==='gymPhoto'?gym:view?{viewport:[1068,712]}:pool[base]
        if(!ref)throw Error('No calibration '+key)
        const [width,height]=ref.viewport
        if(crop)renderer.setSize(...crop.output)
        else renderer.setSize(width,height)
        const eye=new T.PerspectiveCamera(50,width/height,.13,4700)
        eye.layers.enable(1)
        const focus=new T.Vector3()
        if(canal){
          const [right,down,forward]=ref.axes.map(row=>new T.Vector3(...row))
          eye.position.fromArray(ref.eye)
          focus.copy(eye.position).addScaledVector(forward,73)
          eye.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,down.negate(),forward.negate()))
          eye.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*ref.focal)))
          eye.updateProjectionMatrix()
        }else if(view){
          const v=view
          eye.position.fromArray(v.eye)
          focus.fromArray(v.aim)
          eye.lookAt(focus)
          eye.fov=v.fov
          eye.updateProjectionMatrix()
        }else{
          const [x,y,z,f,yaw,pitch,roll,cx,cy]=ref.camera
          const q=swimFrame.p,span=45*Math.cos(pitch)
          eye.position.fromArray(q(x,y+.094,z))
          focus.fromArray(q(x+span*Math.sin(yaw),y+.094+45*Math.sin(pitch),z-span*Math.cos(yaw)))
          eye.lookAt(focus)
          eye.rotateZ(roll)
          eye.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*f)))
          eye.updateProjectionMatrix()
          if(crop){
            const sx=width/crop.size[0],sy=height/crop.size[1]
            eye.setViewOffset(width,height,crop.origin[0]*sx-cx,crop.origin[1]*sy-cy,
              crop.output[0]*sx/crop.factor,crop.output[1]*sy/crop.factor)
          }else{
            eye.projectionMatrix.elements[8]=-2*cx/width
            eye.projectionMatrix.elements[9]=2*cy/height
            eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
          }
        }
        eye.updateMatrixWorld()
        if(withRow&&!row){
          // Include both existing rows along the main campus street.
          const base=plantRoots(data),bulbs=new TreeLights(outdoorBulbs(data),data)
          const chosen=plants.filter(([x,z])=>{
            const [u,v]=swimFrame.local([x,z])
            return u> -76&&u< -46.96&&v> -57&&v<51
          })
          const close=new Grove(m,chosen,base,undefined,bulbs)
          const trees=new Planting(m,atlas,await loadMap('crowns.webp',true),close.region,bulbs,base)
          const group=new T.Group()
          group.add(trees.forest(chosen),close.root,close.walking)
          scene.add(group)
          await new Promise(resolve=>close.tick(eye,tier,false,resolve))
          if(close.state!=='ready')throw Error('Missing tree meshes')
          row={group,close,trees}
        }
        if(row){
          row.group.visible=withRow
          if(withRow){
            const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(
              eye.projectionMatrix,eye.matrixWorldInverse))
            row.close.tick(eye,tier,moving,()=>{},frustum)
            row.trees.cull(eye,frustum,height,moving)
          }
        }
        objects[0].visible=hall
        objects[1].visible=!hall
        // Calibrated views retain the original bare shell for comparisons.
        // Web perspectives and both garden crops include the layer from Grove.
        const leaves=!hall&&!!(view||crop||apron)
        if(leaves&&!garden){
          garden=swimLeaves(sprays,m)
          scene.add(garden)
        }
        if(garden)garden.visible=leaves&&eye.position.y<=({low:19,medium:35,high:56}[tier]+14)
        air.set(weather)
        env.clock.value=.35
        scene.background=null
        air.rain.visible=false
        air.tick(eye,focus,eye.position.distanceTo(focus),tier)
        renderer.render(scene,eye)
        const {calls,triangles}=renderer.info.render
        return {png:renderer.domElement.toDataURL().split(',')[1],calls,triangles}
      }
    }
  `},write:false,platform:'browser',bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:1300,height:881,root:'public'})
try{
  await page.route(entry+'sports.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'sports.html')
  await page.addScriptTag({content:script.outputFiles[0].text})
  await page.evaluate(level=>window.calibrate(level),tier)
  for(const shot of shots.split(',')){
    if(shot==='treeRange'){
      const result=await page.evaluate(()=>window.testSwimWalk())
      assert.equal(result.checks,2928)
      console.log('Pool and gate tree ranges',result)
      continue
    }
    const {png,calls,triangles}=await page.evaluate(k=>window.draw(k),shot)
    assert.ok(calls>0&&triangles>0)
    await writeFile('artifacts/'+tag+'-'+shot+'.png',Buffer.from(png,'base64'))
    console.log(shot,calls,triangles)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
